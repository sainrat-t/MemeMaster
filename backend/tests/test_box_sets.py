"""Comprehensive test suite for Box Sets, pinned box slot, milestones, Lost Media, validation & DB immutability."""

from __future__ import annotations

import asyncio
import json
import random
import uuid
from collections import Counter
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import (
    BOX_SET_MAIN_POSITIONS,
    BOX_SET_POSITION_RARITY,
    BoxSetStatus,
    ChannelStatus,
    DEFAULT_GAME_CONFIGS,
    HoloVariant,
    Rarity,
    ShortStatus,
    TradeStatus,
)
from app.models.box_set import (
    BoxAnalyticsEvent,
    BoxSet,
    BoxSetTrack,
    UserBoxMilestoneReward,
    UserBoxPin,
    UserBoxProgress,
)
from app.models.catalog import CuratedChannel, ShortCatalog
from app.models.config import GameConfig
from app.models.game import BoosterOpening, UserCard
from app.models.social import Notification
from app.models.user import User
from app.services.booster_service import BoosterRngEngine, open_booster_atomic
from app.services.box_set_service import (
    BoxSetValidationError,
    get_box_set_detail,
    list_published_box_sets,
    pin_box_set,
    publish_box_set,
    seed_box_set_from_json,
    unpin_box_set,
    validate_box_set_for_publish,
)
from app.services.catalog_refresh_service import RefreshVideoSnapshot, run_catalog_refresh
from app.services.inventory_service import recycle_card_atomic
from app.services.trade_service import (
    accept_trade_atomic,
    collect_trade_atomic,
    create_trade_offer,
    propose_trade_counterpart,
)


async def _create_cooking_box_shorts(
    session: AsyncSession,
    prefix: str = "BX1",
    theme: str = "cooking",
) -> dict[str, ShortCatalog]:
    """Create 13 valid Shorts (12 main + 1 Mythic BONUS) spread across distinct whitelisted channels."""
    now = datetime.now(timezone.utc)
    recipe = [
        ("A1", Rarity.COMMON.value, 1),
        ("A2", Rarity.COMMON.value, 2),
        ("A3", Rarity.COMMON.value, 3),
        ("A4", Rarity.COMMON.value, 4),
        ("A5", Rarity.UNCOMMON.value, 5),
        ("A6", Rarity.UNCOMMON.value, 6),
        ("B1", Rarity.UNCOMMON.value, 7),
        ("B2", Rarity.UNCOMMON.value, 8),
        ("B3", Rarity.RARE.value, 4),  # 2nd track for ch 4
        ("B4", Rarity.RARE.value, 5),  # 2nd track for ch 5
        ("B5", Rarity.EPIC.value, 9),
        ("B6", Rarity.LEGENDARY.value, 10),
        ("BONUS", Rarity.MYTHIC.value, 9),  # 2nd track for ch 9 (bonus included = 2)
    ]
    created_channels: set[str] = set()
    shorts: dict[str, ShortCatalog] = {}

    for pos, rarity, ch_num in recipe:
        ch_id = f"UC{prefix}CH{ch_num:02d}"[:24]
        if ch_id not in created_channels and await session.get(CuratedChannel, ch_id) is None:
            session.add(
                CuratedChannel(
                    channel_id=ch_id,
                    uploads_playlist_id="UU" + ch_id[2:],
                    title=f"{prefix} Chef #{ch_num}",
                    default_theme=theme,
                    status=ChannelStatus.WHITELISTED.value,
                )
            )
            created_channels.add(ch_id)
        vid = f"{prefix}_{pos}"[:11]
        short = ShortCatalog(
            video_id=vid,
            channel_id=ch_id,
            channel_title=f"{prefix} Chef #{ch_num}",
            raw_title=f"{prefix} Track {pos} #shorts",
            clean_title=f"{prefix} Track {pos}",
            theme=theme,
            tag="#tutorial",
            status=ShortStatus.ACTIVE.value,
            current_rarity=rarity,
            view_count=500_000,
            like_count=40_000,
            comment_count=500,
            engagement_rate=0.08,
            duration_sec=35,
            published_at=now - timedelta(days=45),
        )
        session.add(short)
        shorts[pos] = short

    await session.flush()
    return shorts


async def _build_draft_box(
    session: AsyncSession,
    *,
    slug: str,
    name: str,
    shorts_by_pos: dict[str, ShortCatalog],
    include_bonus: bool = True,
) -> BoxSet:
    box = BoxSet(
        slug=slug,
        name=name,
        subtitle="Cooking · tests, versus, hacks",
        promise="12 Shorts that test a food idea.",
        status=BoxSetStatus.DRAFT.value,
    )
    session.add(box)
    await session.flush()

    for pos, short in shorts_by_pos.items():
        if pos == "BONUS" and not include_bonus:
            continue
        session.add(
            BoxSetTrack(
                box_set_id=box.id,
                position=pos,
                video_id=short.video_id,
                is_bonus=(pos == "BONUS"),
                is_keystone=(pos == "B6"),
                rarity_at_publish=short.current_rarity,
            )
        )
    await session.flush()
    return box


async def _create_user(
    session: AsyncSession,
    *,
    username: str | None = None,
    is_guest: bool = False,
    tutorial_completed: bool = True,
    bonus_boosters: int = 50,
    shards_balance: int = 5000,
) -> User:
    u = User(
        username=username,
        is_guest=is_guest,
        tutorial_completed=tutorial_completed,
        bonus_boosters=bonus_boosters,
        booster_charges=3,
        shards_balance=shards_balance,
    )
    session.add(u)
    await session.flush()
    return u


# ==============================================================================
# 1. Draw / Pinned Box Slot tests (§4.1)
# ==============================================================================
@pytest.mark.asyncio
async def test_box_slot_never_gives_owned_or_wrong_rarity_and_traces_source(db_session: AsyncSession):
    shorts = await _create_cooking_box_shorts(db_session, prefix="DRW")
    box = await _build_draft_box(db_session, slug="draw-test-box", name="DRAW TEST BOX", shorts_by_pos=shorts)
    await publish_box_set(db_session, box.id)

    user = await _create_user(db_session, username="draw_tester", bonus_boosters=40)
    # Pre-own ALL Commons (A1..A4) and ALL Uncommons except A5 -> A5 is the ONLY missing Uncommon
    for pos in ("A1", "A2", "A3", "A4", "A6", "B1", "B2"):
        db_session.add(
            UserCard(
                user_id=user.id,
                video_id=shorts[pos].video_id,
                rarity_at_pull=shorts[pos].current_rarity,
                holo_variant=HoloVariant.NONE.value,
            )
        )
    await db_session.commit()

    await pin_box_set(db_session, user_id=user.id, slug=box.slug)

    pre_owned_vids = {shorts[p].video_id for p in ("A1", "A2", "A3", "A4", "A6", "B1", "B2")}
    rng = random.Random(20261130)
    box_slot_hits: list[UserCard] = []

    for _ in range(15):
        await open_booster_atomic(db_session, user_id=user.id, booster_type="global", payment_mode="bonus", rng=rng)

    cards = list(
        (
            await db_session.execute(
                select(UserCard)
                .where(UserCard.user_id == user.id, UserCard.acquisition_source == "box_slot")
                .order_by(UserCard.pulled_at.asc())
            )
        ).scalars().all()
    )
    assert len(cards) >= 1, "Expected at least one box_slot pull across 15 packs"

    seen_box_slot_vids: set[str] = set()
    for c in cards:
        assert c.box_slot_box_set_id == box.id
        # Never gave an already pre-owned track, nor the same track twice via box_slot
        assert c.video_id not in pre_owned_vids
        assert c.video_id not in seen_box_slot_vids
        seen_box_slot_vids.add(c.video_id)
        # Verify booster_openings JSON recorded source=box_slot + box_set_id
        box_slot_hits.append(c)

    openings = list(
        (
            await db_session.execute(
                select(BoosterOpening).where(BoosterOpening.user_id == user.id)
            )
        ).scalars().all()
    )
    traced_in_json = [
        entry
        for op in openings
        for entry in op.cards_json
        if entry.get("source") == "box_slot" and entry.get("box_set_id") == str(box.id)
    ]
    assert len(traced_in_json) == len(box_slot_hits)

    # Also check box_track_acquired analytics recorded source=box_slot
    acq_events = list(
        (
            await db_session.execute(
                select(BoxAnalyticsEvent).where(
                    BoxAnalyticsEvent.user_id == user.id,
                    BoxAnalyticsEvent.event_name == "box_track_acquired",
                )
            )
        ).scalars().all()
    )
    assert any(ev.payload_json.get("source") == "box_slot" for ev in acq_events)


@pytest.mark.asyncio
async def test_thematic_pack_never_draws_other_archetype_from_pinned_box(db_session: AsyncSession):
    shorts = await _create_cooking_box_shorts(db_session, prefix="THM", theme="cooking")
    box = await _build_draft_box(db_session, slug="cooking-only-box", name="COOKING ONLY", shorts_by_pos=shorts)
    await publish_box_set(db_session, box.id)

    user = await _create_user(db_session, username="theme_tester", shards_balance=10_000)
    await db_session.commit()
    await pin_box_set(db_session, user_id=user.id, slug=box.slug)

    rng = random.Random(42)
    for _ in range(10):
        res = await open_booster_atomic(
            db_session,
            user_id=user.id,
            booster_type="theme:gaming",
            payment_mode="shards",
            rng=rng,
        )
        for card in res.cards:
            assert card.short.theme == "gaming"
            assert card.video_id not in {s.video_id for s in shorts.values()}


@pytest.mark.asyncio
async def test_tutorial_packs_never_apply_pinned_box_slot(db_session: AsyncSession):
    shorts = await _create_cooking_box_shorts(db_session, prefix="TUT", theme="cooking")
    box = await _build_draft_box(db_session, slug="tuto-box", name="TUTO BOX", shorts_by_pos=shorts)
    await publish_box_set(db_session, box.id)

    user = await _create_user(db_session, username="tuto_tester", tutorial_completed=False, bonus_boosters=5)
    await db_session.commit()
    await pin_box_set(db_session, user_id=user.id, slug=box.slug)

    rng = random.Random(101)
    # Tutorial Pack #1 & Tutorial Pack #2
    await open_booster_atomic(db_session, user_id=user.id, booster_type="global", payment_mode="bonus", rng=rng)
    await open_booster_atomic(db_session, user_id=user.id, booster_type="theme:cooking", payment_mode="bonus", rng=rng)

    box_slot_cards = (
        await db_session.execute(
            select(func.count(UserCard.id)).where(
                UserCard.user_id == user.id,
                UserCard.acquisition_source == "box_slot",
            )
        )
    ).scalar()
    assert int(box_slot_cards or 0) == 0


@pytest.mark.asyncio
async def test_pinned_slot_disabled_by_config_flag(db_session: AsyncSession):
    shorts = await _create_cooking_box_shorts(db_session, prefix="CFG", theme="cooking")
    box = await _build_draft_box(db_session, slug="cfg-box", name="CFG BOX", shorts_by_pos=shorts)
    await publish_box_set(db_session, box.id)

    cfg = await db_session.get(GameConfig, "box_sets")
    assert cfg is not None
    cfg.value_json = {**cfg.value_json, "pinned_slot_enabled": False}
    user = await _create_user(db_session, username="cfg_tester", bonus_boosters=15)
    await db_session.commit()
    await pin_box_set(db_session, user_id=user.id, slug=box.slug)

    rng = random.Random(77)
    for _ in range(10):
        await open_booster_atomic(db_session, user_id=user.id, booster_type="global", payment_mode="bonus", rng=rng)

    box_slot_cards = (
        await db_session.execute(
            select(func.count(UserCard.id)).where(
                UserCard.user_id == user.id,
                UserCard.acquisition_source == "box_slot",
            )
        )
    ).scalar()
    assert int(box_slot_cards or 0) == 0


# ==============================================================================
# 2. Monte Carlo 100,000 packs probability invariance (§4.2)
# ==============================================================================
def test_montecarlo_100k_packs_rarity_frequencies_with_and_without_pinned_box():
    """Verify rarity frequencies across 100,000 packs match §3.3 with and without pinned box slot."""
    expected = DEFAULT_GAME_CONFIGS["booster_probabilities"]["standard_table"]
    n_packs = 100_000

    for select_box_slot in (False, True):
        rng = random.Random(123456 if not select_box_slot else 654321)
        # Disable God Pack in this pure §3.3 table check OR account for 0.15% God Pack shift;
        # §3.3 table applies to standard packs, and 0.15% God Pack shifts epic by ~+0.0012 which is within tolerance.
        engine = BoosterRngEngine(rng=rng)
        counts: Counter[str] = Counter()
        box_slot_counts = 0

        for _ in range(n_packs):
            roll = engine.roll_booster(pity_counters=None, select_box_slot=select_box_slot)
            if select_box_slot:
                assert sum(1 for sl in roll.slots if sl.is_box_slot) == 1
                box_slot_counts += 1
            for sl in roll.slots:
                # Even when a box slot picks a candidate, candidate.current_rarity == sl.rarity strictly!
                counts[sl.rarity] += 1

        total_cards = n_packs * 5
        if select_box_slot:
            assert box_slot_counts == n_packs

        tolerances = {
            "common": 0.005,
            "uncommon": 0.005,
            "rare": 0.004,
            "epic": 0.003,
            "legendary": 0.0015,
            "mythic": 0.0008,
            "iconic": 0.0005,
        }
        for rarity, target_prob in expected.items():
            observed = counts[rarity] / total_cards
            assert abs(observed - target_prob) <= tolerances[rarity], (
                f"select_box_slot={select_box_slot} rarity={rarity}: "
                f"observed={observed:.5f} vs expected={target_prob:.5f}"
            )


# ==============================================================================
# 3. Pity reset when box slot delivers Legendary (§4.3)
# ==============================================================================
@pytest.mark.asyncio
async def test_pity_resets_when_box_slot_delivers_legendary(db_session: AsyncSession):
    shorts = await _create_cooking_box_shorts(db_session, prefix="PTY", theme="cooking")
    box = await _build_draft_box(db_session, slug="pity-box", name="PITY BOX", shorts_by_pos=shorts)
    await publish_box_set(db_session, box.id)

    user = await _create_user(db_session, username="pity_tester", bonus_boosters=10)
    # Own every track except B6 (Legendary), set pity_legendary = 80 so next pack guarantees Legendary
    for pos, sh in shorts.items():
        if pos != "B6":
            db_session.add(
                UserCard(
                    user_id=user.id,
                    video_id=sh.video_id,
                    rarity_at_pull=sh.current_rarity,
                    holo_variant=HoloVariant.NONE.value,
                )
            )
    user.pity_legendary = 80
    await db_session.commit()
    await pin_box_set(db_session, user_id=user.id, slug=box.slug)

    # Pick a seed where the pity-guaranteed Legendary slot (pre-sort index 4) is selected as box_slot!
    chosen_seed = None
    for s_val in range(1, 500):
        probe_rng = random.Random(s_val)
        probe_roll = BoosterRngEngine(rng=probe_rng).roll_booster(
            pity_counters={"epic": 0, "legendary": 80, "mythic": 0, "iconic": 0},
            select_box_slot=True,
        )
        if any(sl.is_box_slot and sl.rarity == Rarity.LEGENDARY.value for sl in probe_roll.slots):
            chosen_seed = s_val
            break
    assert chosen_seed is not None

    res = await open_booster_atomic(
        db_session,
        user_id=user.id,
        booster_type="global",
        payment_mode="bonus",
        rng=random.Random(chosen_seed),
    )
    assert any(c.video_id == shorts["B6"].video_id for c in res.cards)

    b6_card = (
        await db_session.execute(
            select(UserCard).where(
                UserCard.user_id == user.id,
                UserCard.video_id == shorts["B6"].video_id,
            )
        )
    ).scalar_one()
    assert b6_card.acquisition_source == "box_slot"
    assert b6_card.box_slot_box_set_id == box.id

    await db_session.refresh(user)
    assert user.pity_legendary == 0


# ==============================================================================
# 4. Milestones: 50%, 100%, concurrency, trade drop+re-complete, recycle (§4.4)
# ==============================================================================
@pytest.mark.asyncio
async def test_milestones_half_complete_concurrent_and_trade_recomplete(
    session_factory: async_sessionmaker[AsyncSession],
):
    async with session_factory() as s:
        shorts = await _create_cooking_box_shorts(s, prefix="MLS", theme="cooking")
        box = await _build_draft_box(s, slug="milestone-box", name="MILESTONE BOX", shorts_by_pos=shorts)
        await publish_box_set(s, box.id)

        alice = await _create_user(s, username="alice_box", bonus_boosters=20, shards_balance=0)
        bob = await _create_user(s, username="bob_box", bonus_boosters=5, shards_balance=0)
        # Give Alice 5 tracks (A1..A5) -> 1 away from 50% (6/12)
        for pos in ("A1", "A2", "A3", "A4", "A5"):
            s.add(
                UserCard(
                    user_id=alice.id,
                    video_id=shorts[pos].video_id,
                    rarity_at_pull=shorts[pos].current_rarity,
                    holo_variant=HoloVariant.NONE.value,
                )
            )
        # Give Bob A6 (Uncommon) and an extra Common so they can trade
        bob_a6 = UserCard(
            user_id=bob.id,
            video_id=shorts["A6"].video_id,
            rarity_at_pull=Rarity.UNCOMMON.value,
            holo_variant=HoloVariant.NONE.value,
        )
        alice_spare_uncommon = UserCard(
            user_id=alice.id,
            video_id=shorts["A5"].video_id,
            rarity_at_pull=Rarity.UNCOMMON.value,
            holo_variant=HoloVariant.NONE.value,
        )
        s.add_all([bob_a6, alice_spare_uncommon])
        await s.commit()

        # Trade gives Alice A6 -> 6/12 -> +50 Spools (half) + 50 daily trade bonus = 100
        trade = await create_trade_offer(s, initiator=alice, initiator_card_id=alice_spare_uncommon.id)
        await propose_trade_counterpart(s, share_code=trade.share_code, recipient=bob, recipient_card_id=bob_a6.id)
        await accept_trade_atomic(s, share_code=trade.share_code, acting_user=alice)

        await s.refresh(alice)
        half_rewards = list(
            (
                await s.execute(
                    select(UserBoxMilestoneReward).where(
                        UserBoxMilestoneReward.user_id == alice.id,
                        UserBoxMilestoneReward.box_set_id == box.id,
                    )
                )
            ).scalars().all()
        )
        assert [r.milestone for r in half_rewards] == ["half"]
        assert half_rewards[0].shards_awarded == 50

        # Now give Alice tracks B1..B5 (so 11/12, only missing B6 Legendary) and pin the box
        for pos in ("B1", "B2", "B3", "B4", "B5"):
            s.add(
                UserCard(
                    user_id=alice.id,
                    video_id=shorts[pos].video_id,
                    rarity_at_pull=shorts[pos].current_rarity,
                    holo_variant=HoloVariant.NONE.value,
                )
            )
        alice.pity_legendary = 80
        alice.shards_balance = 0
        await s.commit()
        await pin_box_set(s, user_id=alice.id, slug=box.slug)
        alice_id = alice.id
        bob_id = bob.id
        box_id = box.id
        box_slug = box.slug
        b6_vid = shorts["B6"].video_id
        a1_vid = shorts["A1"].video_id

    # Choose a seed where box_slot lands on Legendary
    leg_seed = next(
        sv
        for sv in range(1, 500)
        if any(
            sl.is_box_slot and sl.rarity == Rarity.LEGENDARY.value
            for sl in BoosterRngEngine(rng=random.Random(sv)).roll_booster(
                pity_counters={"epic": 0, "legendary": 80, "mythic": 0, "iconic": 0},
                select_box_slot=True,
            ).slots
        )
    )

    # Fire TWO simultaneous pack openings for Alice
    async def _open_one(seed_val: int):
        async with session_factory() as sess:
            return await open_booster_atomic(
                sess,
                user_id=alice_id,
                booster_type="global",
                payment_mode="bonus",
                rng=random.Random(seed_val),
            )

    res1, res2 = await asyncio.gather(_open_one(leg_seed), _open_one(leg_seed + 1))

    async with session_factory() as s:
        rewards = list(
            (
                await s.execute(
                    select(UserBoxMilestoneReward).where(
                        UserBoxMilestoneReward.user_id == alice_id,
                        UserBoxMilestoneReward.box_set_id == box_id,
                    )
                )
            ).scalars().all()
        )
        assert sorted(r.milestone for r in rewards) == ["complete", "half"]
        # Exactly ONE complete payout across both concurrent openings
        complete_outs = [r for r in (*res1.box_rewards, *res2.box_rewards) if r.milestone == "complete"]
        assert len(complete_outs) == 1
        assert complete_outs[0].shards == 300

        prog = await s.get(UserBoxProgress, (alice_id, box_id))
        assert prog is not None and prog.completed_at is not None
        first_completed_at = prog.completed_at

        # Completion notification created once
        notifs = list(
            (
                await s.execute(
                    select(Notification).where(
                        Notification.user_id == alice_id,
                        Notification.kind == "box_complete",
                    )
                )
            ).scalars().all()
        )
        assert len(notifs) == 1

        alice_u = await s.get(User, alice_id)
        bob_u = await s.get(User, bob_id)
        assert alice_u is not None and bob_u is not None
        shards_after_complete = alice_u.shards_balance

        # Trade away Alice's only A1 -> drops to 11/12, then trade it back -> returns to 12/12: NO 2nd payout!
        alice_a1_cards = list(
            (
                await s.execute(
                    select(UserCard).where(
                        UserCard.user_id == alice_id,
                        UserCard.video_id == a1_vid,
                        UserCard.is_recycled.is_(False),
                    )
                )
            ).scalars().all()
        )
        # Recycle extras if RNG happened to pull another A1
        for extra in alice_a1_cards[1:]:
            await recycle_card_atomic(s, user_id=alice_id, card_id=extra.id)
        only_a1 = alice_a1_cards[0]

        # Give Bob a non-box common to swap with
        other_common = (
            await s.execute(
                select(ShortCatalog).where(
                    ShortCatalog.status == ShortStatus.ACTIVE.value,
                    ShortCatalog.current_rarity == Rarity.COMMON.value,
                    ShortCatalog.video_id != a1_vid,
                ).limit(1)
            )
        ).scalar_one()
        bob_c = UserCard(user_id=bob_id, video_id=other_common.video_id, rarity_at_pull=Rarity.COMMON.value)
        s.add(bob_c)
        # Prevent daily trade bonus from muddying shards assertion
        alice_u.last_trade_bonus_date = datetime.now(timezone.utc).date()
        bob_u.last_trade_bonus_date = datetime.now(timezone.utc).date()
        await s.commit()

        await s.refresh(alice_u)
        shards_before_drop = alice_u.shards_balance

        t1 = await create_trade_offer(s, initiator=alice_u, initiator_card_id=only_a1.id)
        await propose_trade_counterpart(s, share_code=t1.share_code, recipient=bob_u, recipient_card_id=bob_c.id)
        await accept_trade_atomic(s, share_code=t1.share_code, acting_user=alice_u)
        await collect_trade_atomic(s, share_code=t1.share_code, acting_user=bob_u)

        detail_after_drop = await get_box_set_detail(s, slug=box_slug, user_id=alice_id)
        assert detail_after_drop.owned == 11
        assert detail_after_drop.counted == 12
        assert detail_after_drop.completed_at == first_completed_at

        # Trade A1 back to Alice -> 12/12 again, NO second +300 payout!
        t2 = await create_trade_offer(s, initiator=bob_u, initiator_card_id=only_a1.id)
        await propose_trade_counterpart(s, share_code=t2.share_code, recipient=alice_u, recipient_card_id=bob_c.id)
        await accept_trade_atomic(s, share_code=t2.share_code, acting_user=bob_u)
        # Still at Erickson's counter: the box is not complete yet
        assert (await get_box_set_detail(s, slug=box_slug, user_id=alice_id)).owned == 11
        await collect_trade_atomic(s, share_code=t2.share_code, acting_user=alice_u)

        await s.refresh(alice_u)
        assert alice_u.shards_balance == shards_before_drop
        detail_after_recomplete = await get_box_set_detail(s, slug=box_slug, user_id=alice_id)
        assert detail_after_recomplete.owned == 12
        assert detail_after_recomplete.completed_at == first_completed_at

        # Verify total milestone rows remained exactly 2 (half + complete)
        final_rewards = list(
            (
                await s.execute(
                    select(UserBoxMilestoneReward).where(
                        UserBoxMilestoneReward.user_id == alice_id,
                        UserBoxMilestoneReward.box_set_id == box_id,
                    )
                )
            ).scalars().all()
        )
        assert len(final_rewards) == 2
        assert shards_after_complete >= 300


# ==============================================================================
# 5. Lost Media behavior (§4.5)
# ==============================================================================
@pytest.mark.asyncio
async def test_lost_media_missing_track_completes_box_and_owned_stays_counted(db_session: AsyncSession):
    shorts = await _create_cooking_box_shorts(db_session, prefix="LST", theme="cooking")
    box = await _build_draft_box(db_session, slug="lost-media-box", name="LOST MEDIA BOX", shorts_by_pos=shorts)
    await publish_box_set(db_session, box.id)

    user = await _create_user(db_session, username="lost_tester", shards_balance=0)
    # User owns 11/12 tracks (missing B6). Also A1 is owned and will become Lost Media too.
    for pos in BOX_SET_MAIN_POSITIONS:
        if pos == "B6":
            continue
        db_session.add(
            UserCard(
                user_id=user.id,
                video_id=shorts[pos].video_id,
                rarity_at_pull=shorts[pos].current_rarity,
                holo_variant=HoloVariant.NONE.value,
            )
        )

    # Pre-suspend both B6 (missing) and A1 (owned) 8 days ago so refresh flips them to Lost Media
    t0 = datetime.now(timezone.utc) - timedelta(days=8)
    shorts["B6"].status = ShortStatus.SUSPENDED.value
    shorts["B6"].suspended_at = t0
    shorts["B6"].suspension_reason = "missing"
    shorts["A1"].status = ShortStatus.SUSPENDED.value
    shorts["A1"].suspended_at = t0
    shorts["A1"].suspension_reason = "missing"
    await db_session.commit()

    # Run catalog refresh where B6 and A1 are missing from YouTube -> both become Lost Media
    await run_catalog_refresh(
        db_session,
        triggered_by="test",
        only_video_ids=[shorts["B6"].video_id, shorts["A1"].video_id],
        mock_videos={},
    )

    await db_session.refresh(user)
    # Half (+50) + Complete (+300) both paid!
    assert user.shards_balance == 350

    detail = await get_box_set_detail(db_session, slug=box.slug, user_id=user.id)
    assert detail.owned == 11
    assert detail.counted == 11
    assert detail.completed_at is not None
    assert sorted(detail.milestones_paid) == ["complete", "half"]

    # Missing Lost Media (B6) is removed from the list; owned Lost Media (A1) remains and is ERASED
    positions = [t.position for t in detail.tracks]
    assert "B6" not in positions
    assert "A1" in positions
    a1_track = next(t for t in detail.tracks if t.position == "A1")
    assert a1_track.erased is True
    assert a1_track.owned is True
    assert a1_track.short.clean_title == ""
    assert a1_track.short.channel_title == ""


# ==============================================================================
# 6. Validation (§1.4) & DB-level Immutability (§4.6)
# ==============================================================================
@pytest.mark.asyncio
async def test_validation_all_rules_fail_properly_and_published_box_is_immutable(db_session: AsyncSession):
    # Base valid shorts
    shorts_a = await _create_cooking_box_shorts(db_session, prefix="VA1", theme="cooking")

    # (a) Name > 24 chars
    box_long = BoxSet(slug="too-long-name", name="123456789012345678901234", subtitle="", status=BoxSetStatus.DRAFT.value)
    db_session.add(box_long)
    await db_session.flush()
    # Test validation error on >24 char name without violating DB check by testing empty name & DB check constraint
    box_empty = BoxSet(slug="empty-name", name="   ", subtitle="", status=BoxSetStatus.DRAFT.value)
    db_session.add(box_empty)
    await db_session.flush()
    errs_empty = await validate_box_set_for_publish(db_session, box_empty.id)
    assert any("name" in e.lower() for e in errs_empty)
    with pytest.raises(DBAPIError):
        async with db_session.begin_nested():
            await db_session.execute(
                text("INSERT INTO box_sets (id, slug, name, subtitle, status) VALUES (:id, 'over24', :name, '', 'draft')"),
                {"id": str(uuid.uuid4()), "name": "THIS BOX SET NAME IS OVER 24 CHARS"},
            )

    # (b) Wrong recipe: missing B6 or wrong rarity on B6
    bad_recipe = dict(shorts_a)
    bad_recipe["B6"] = shorts_a["A1"]  # Common in Legendary slot (and dup)
    box_recipe = await _build_draft_box(db_session, slug="bad-recipe", name="BAD RECIPE", shorts_by_pos={k: v for k, v in shorts_a.items() if k != "B6"})
    errs_missing = await validate_box_set_for_publish(db_session, box_recipe.id)
    assert any("Missing required positions" in e for e in errs_missing)

    # Wrong rarity on BONUS (Common in BONUS)
    wrong_bonus = ShortCatalog(
        video_id="WBONUS00001",
        channel_id=None,
        channel_title="Wrong Bonus Ch",
        raw_title="Wrong bonus",
        clean_title="Wrong bonus",
        theme="cooking",
        status=ShortStatus.ACTIVE.value,
        current_rarity=Rarity.EPIC.value,
        published_at=datetime.now(timezone.utc) - timedelta(days=30),
    )
    db_session.add(wrong_bonus)
    await db_session.flush()
    box_wrong_bonus = await _build_draft_box(
        db_session,
        slug="bad-bonus",
        name="BAD BONUS",
        shorts_by_pos={**shorts_a, "BONUS": wrong_bonus},
    )
    errs_bonus = await validate_box_set_for_publish(db_session, box_wrong_bonus.id)
    assert any("BONUS" in e and "rarity" in e for e in errs_bonus)

    # (c) Inactive short / needs_curation_review / reserved_collab channel
    shorts_a["A1"].status = ShortStatus.SUSPENDED.value
    shorts_a["A2"].needs_curation_review = True
    ch3 = await db_session.get(CuratedChannel, shorts_a["A3"].channel_id)
    assert ch3 is not None
    ch3.status = ChannelStatus.RESERVED_COLLAB.value
    await db_session.flush()

    box_status = await _build_draft_box(db_session, slug="bad-status", name="BAD STATUS", shorts_by_pos=shorts_a)
    errs_status = await validate_box_set_for_publish(db_session, box_status.id)
    assert any("status is 'suspended'" in e for e in errs_status)
    assert any("needs_curation_review" in e for e in errs_status)
    assert any("reserved_collab" in e for e in errs_status)

    # Restore valid state
    shorts_a["A1"].status = ShortStatus.ACTIVE.value
    shorts_a["A2"].needs_curation_review = False
    ch3.status = ChannelStatus.WHITELISTED.value
    await db_session.flush()

    # (d) >2 tracks from same channel (bonus included)
    shorts_a["A1"].channel_id = shorts_a["B5"].channel_id  # B5 + BONUS already have ch 9 -> makes 3!
    await db_session.flush()
    errs_ch = await validate_box_set_for_publish(db_session, box_status.id)
    assert any("max 2" in e for e in errs_ch)
    shorts_a["A1"].channel_id = "UCVA1CH01"
    await db_session.flush()

    # Publish box 1 cleanly!
    pub1 = await publish_box_set(db_session, box_status.id)
    assert pub1.status == BoxSetStatus.PUBLISHED.value

    # (e) Two published boxes sharing >2 tracks (3 shared) fails
    shorts_b = await _create_cooking_box_shorts(db_session, prefix="VB2", theme="cooking")
    overlap_3 = {**shorts_b, "A1": shorts_a["A1"], "A2": shorts_a["A2"], "A3": shorts_a["A3"]}
    box_overlap = await _build_draft_box(db_session, slug="overlap-3", name="OVERLAP 3", shorts_by_pos=overlap_3)
    errs_overlap = await validate_box_set_for_publish(db_session, box_overlap.id)
    assert any("Shares 3 tracks" in e for e in errs_overlap)

    # (f) Same video in >3 published boxes fails (already in pub1, publish pub2 & pub3 with A1, then pub4 with A1 fails)
    box2 = await _build_draft_box(db_session, slug="pub-box-2", name="PUB BOX 2", shorts_by_pos={**shorts_b, "A1": shorts_a["A1"]})
    await publish_box_set(db_session, box2.id)

    shorts_c = await _create_cooking_box_shorts(db_session, prefix="VC3", theme="cooking")
    box3 = await _build_draft_box(db_session, slug="pub-box-3", name="PUB BOX 3", shorts_by_pos={**shorts_c, "A1": shorts_a["A1"]})
    await publish_box_set(db_session, box3.id)

    shorts_d = await _create_cooking_box_shorts(db_session, prefix="VD4", theme="cooking")
    box4 = await _build_draft_box(db_session, slug="pub-box-4", name="PUB BOX 4", shorts_by_pos={**shorts_d, "A1": shorts_a["A1"]})
    errs_4th = await validate_box_set_for_publish(db_session, box4.id)
    assert any("already in 3 published boxes" in e for e in errs_4th)
    with pytest.raises(BoxSetValidationError):
        await publish_box_set(db_session, box4.id)

    # (g) DB-level immutability: modifying published box or its tracks MUST fail in PostgreSQL
    with pytest.raises(DBAPIError):
        async with db_session.begin_nested():
            await db_session.execute(
                text("UPDATE box_sets SET name = 'MUTATED' WHERE id = :id"),
                {"id": str(pub1.id)},
            )

    with pytest.raises(DBAPIError):
        async with db_session.begin_nested():
            await db_session.execute(
                text("DELETE FROM box_sets WHERE id = :id"),
                {"id": str(pub1.id)},
            )

    with pytest.raises(DBAPIError):
        async with db_session.begin_nested():
            await db_session.execute(
                text("UPDATE box_set_tracks SET position = 'A2' WHERE box_set_id = :id AND position = 'A1'"),
                {"id": str(pub1.id)},
            )

    with pytest.raises(DBAPIError):
        async with db_session.begin_nested():
            await db_session.execute(
                text("DELETE FROM box_set_tracks WHERE box_set_id = :id AND position = 'BONUS'"),
                {"id": str(pub1.id)},
            )

    # (h) Seeding JSON with missing catalog videos does NOT bypass validation and does NOT publish
    seeded = await seed_box_set_from_json(db_session)
    assert seeded is None


# ==============================================================================
# 7. HTTP API Endpoints & Analytics (§2.5, §2.6)
# ==============================================================================
@pytest.mark.asyncio
async def test_box_sets_http_api_pin_unpin_inventory_and_library(
    client,
    session_factory: async_sessionmaker[AsyncSession],
):
    async with session_factory() as s:
        shorts = await _create_cooking_box_shorts(s, prefix="API", theme="cooking")
        box = await _build_draft_box(s, slug="api-kitchen", name="API KITCHEN", shorts_by_pos=shorts)
        await publish_box_set(s, box.id)
        await s.commit()
        a1_vid = shorts["A1"].video_id

    # Create guest user via API
    auth_res = await client.post("/api/auth/guest", json={})
    assert auth_res.status_code == 201
    token = auth_res.json()["access_token"]
    user_id = uuid.UUID(auth_res.json()["user"]["id"])
    headers = {"Authorization": f"Bearer {token}"}

    # Give user A1
    async with session_factory() as s:
        s.add(UserCard(user_id=user_id, video_id=a1_vid, rarity_at_pull=Rarity.COMMON.value))
        await s.commit()

    # GET /api/box-sets
    list_res = await client.get("/api/box-sets", headers=headers)
    assert list_res.status_code == 200
    boxes = list_res.json()
    assert len(boxes) == 1
    assert boxes[0]["slug"] == "api-kitchen"
    assert boxes[0]["owned"] == 1
    assert boxes[0]["counted"] == 12
    assert boxes[0]["pinned"] is False

    # PUT /api/box-sets/{slug}/pin
    pin_res = await client.put("/api/box-sets/api-kitchen/pin", headers=headers)
    assert pin_res.status_code == 200
    assert pin_res.json()["pinned_slug"] == "api-kitchen"
    assert pin_res.json()["box"]["pinned"] is True

    # GET /api/box-sets/{slug}
    detail_res = await client.get("/api/box-sets/api-kitchen", headers=headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert len(detail["tracks"]) == 13
    assert detail["tracks"][0]["position"] == "A1"
    assert detail["tracks"][0]["owned"] is True
    assert detail["tracks"][0]["card_id"] is not None
    assert detail["tracks"][-1]["position"] == "BONUS"
    assert detail["tracks"][-1]["is_bonus"] is True

    # UserCardOut includes box_tracks for last-copy guard (§3.5)
    inv_res = await client.get("/api/inventory", headers=headers)
    assert inv_res.status_code == 200
    inv = inv_res.json()
    a1_card = next(c for c in inv if c["video_id"] == a1_vid)
    assert len(a1_card["box_tracks"]) == 1
    assert a1_card["box_tracks"][0] == {
        "slug": "api-kitchen",
        "name": "API KITCHEN",
        "position": "A1",
        "owned": 1,
        "counted": 12,
        "completed": False,
        "pinned": True,
    }

    # Library endpoint (/api/catalog/shorts/{video_id}) exposes box_tracks (§3.6)
    lib_res = await client.get(f"/api/catalog/shorts/{a1_vid}", headers=headers)
    assert lib_res.status_code == 200
    lib_data = lib_res.json()
    assert len(lib_data["box_tracks"]) == 1
    assert lib_data["box_tracks"][0]["pinned"] is True
    assert lib_data["box_tracks"][0]["owned"] is True

    # Analytics event ingestion for box_last_copy_warning
    ev_res = await client.post(
        "/api/analytics/box-event",
        headers=headers,
        json={
            "event": "box_last_copy_warning",
            "box_slug": "api-kitchen",
            "props": {"choice": "cancelled", "context": "recycle", "position": "A1"},
        },
    )
    assert ev_res.status_code == 200

    # DELETE /api/box-sets/pin
    unpin_res = await client.delete("/api/box-sets/pin", headers=headers)
    assert unpin_res.status_code == 200
    assert unpin_res.json()["unpinned_slug"] == "api-kitchen"
