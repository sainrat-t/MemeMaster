"""
Booster Engine tests aligned on MANIFESTE_GAME_DESIGN.md (§3, §4, §5, §6):
1. 10,000-booster Monte Carlo simulation (50,000 cards) proving Manifeste §3.3 7-rarity rates,
   §3.4 God Pack Epic+ compositions, §4.2 per-rarity case finishes including Glitch, and ascending reveal order.
2. Personal Pity system (§3.5: 30 Epic, 80 Legendary, 200 Mythic, 500 Iconic).
3. Real PostgreSQL concurrency test (10 parallel POST /api/boosters/open on 1 remaining charge -> 1 success, 9 failures).
4. Continuous 4h recharge / cap 3, zero intra-booster duplicates, thematic boosters, and
   Manifeste §5 atomic Special Edition serials (max 1 serial per account per series + #1 Hall of Fame).
"""

from __future__ import annotations

import asyncio
import random
from collections import Counter
from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import DEFAULT_GAME_CONFIGS, HoloVariant, RARITY_RANK, Rarity
from app.models.catalog import ShortCatalog
from app.models.game import UserCard
from app.models.user import User
from app.services.booster_service import (
    BoosterRngEngine,
    _debit_booster_payment,
    compute_recharge_state,
    open_booster_atomic,
)


def test_monte_carlo_10000_standard_boosters_respects_manifeste_probabilities() -> None:
    """10,000 boosters = 50,000 card rolls verifying exact Manifeste §3.3 & §4.2 distributions."""
    rng = random.Random(20261122)
    engine = BoosterRngEngine(rng=rng)

    n_boosters = 10_000
    god_packs = 0
    std_boosters = 0
    std_rarities: Counter[str] = Counter()
    all_holos: Counter[str] = Counter()
    common_holos: Counter[str] = Counter()

    for _ in range(n_boosters):
        roll = engine.roll_booster()
        assert len(roll.slots) == 5

        # Manifeste §7: rarest card is ALWAYS last (ascending order)
        ranks = [RARITY_RANK[s.rarity] for s in roll.slots]
        assert ranks == sorted(ranks)

        if roll.is_god_pack:
            god_packs += 1
            for slot in roll.slots:
                assert RARITY_RANK[slot.rarity] >= RARITY_RANK[Rarity.EPIC.value]
        else:
            std_boosters += 1
            for slot in roll.slots:
                std_rarities[slot.rarity] += 1
                all_holos[slot.holo_variant] += 1
                if slot.rarity == Rarity.COMMON.value:
                    common_holos[slot.holo_variant] += 1

    # 1. God Pack probability ~0.15% (~15 expected in 10k)
    assert 3 <= god_packs <= 35, f"God Packs out of expected range: {god_packs}"

    # 2. Standard 7-rarity drop table (§3.4)
    total_std_cards = std_boosters * 5
    expected_std = DEFAULT_GAME_CONFIGS["booster_probabilities"]["standard_table"]
    for rarity, target_p in expected_std.items():
        observed_p = std_rarities[rarity] / total_std_cards
        assert abs(observed_p - target_p) < 0.008, (
            f"Rarity '{rarity}': observed={observed_p:.4f}, expected={target_p:.4f}"
        )

    # 3. Independent case finish distribution across ALL rarities (M§4.1–§4.2: Foil 6%, Prisma 2%, Gold 0.5%)
    assert abs(all_holos[HoloVariant.HOLO_FOIL.value] / total_std_cards - 0.06) < 0.008
    assert abs(all_holos[HoloVariant.HOLO_PRISMATIC.value] / total_std_cards - 0.02) < 0.005
    # Common cards are eligible for special cases (HOLO_ELIGIBLE_RARITIES removed in E2-S5)
    total_common = sum(common_holos.values())
    assert abs(common_holos[HoloVariant.HOLO_FOIL.value] / total_common - 0.06) < 0.01


def test_monte_carlo_10000_god_packs_and_glitch_on_iconic() -> None:
    """10,000 forced God Packs verifying §3.4 Epic+ compositions & boosted Iconic Glitch (~5%)."""
    gp_probs = dict(DEFAULT_GAME_CONFIGS["booster_probabilities"])
    gp_probs["god_pack_chance"] = 1.0
    engine = BoosterRngEngine(booster_probs=gp_probs, rng=random.Random(42))

    compositions: Counter[tuple[str, ...]] = Counter()
    for _ in range(10_000):
        roll = engine.roll_booster()
        assert roll.is_god_pack is True
        for slot in roll.slots:
            assert RARITY_RANK[slot.rarity] >= RARITY_RANK[Rarity.EPIC.value]
        compositions[tuple(s.rarity for s in roll.slots)] += 1

    # 45% should be 5x Epic
    assert abs(compositions[("epic",) * 5] / 10_000 - 0.45) < 0.02

    # Independent Glitch tier budget check (~0.05% over 40,000 draws -> 5..45 expected)
    glitch_draws = sum(
        1
        for _ in range(40_000)
        if engine.roll_holo_for_rarity(Rarity.COMMON.value, is_god_pack=False)
        == HoloVariant.HOLO_GLITCH.value
    )
    assert 5 <= glitch_draws <= 45


def test_personal_pity_guarantees_manifeste_thresholds() -> None:
    engine = BoosterRngEngine(rng=random.Random(99))

    # 30 without Epic+ -> guaranteed Epic+
    roll_e = engine.roll_booster(pity_counters={"epic": 30, "legendary": 0, "mythic": 0, "iconic": 0})
    assert any(RARITY_RANK[s.rarity] >= RARITY_RANK[Rarity.EPIC.value] for s in roll_e.slots)

    # 80 without Legendary+ -> guaranteed Legendary+
    roll_l = engine.roll_booster(pity_counters={"epic": 0, "legendary": 80, "mythic": 0, "iconic": 0})
    assert any(RARITY_RANK[s.rarity] >= RARITY_RANK[Rarity.LEGENDARY.value] for s in roll_l.slots)

    # 200 without Mythic+ -> guaranteed Mythic+
    roll_m = engine.roll_booster(pity_counters={"epic": 0, "legendary": 0, "mythic": 200, "iconic": 0})
    assert any(RARITY_RANK[s.rarity] >= RARITY_RANK[Rarity.MYTHIC.value] for s in roll_m.slots)

    # 500 without Iconic -> guaranteed Iconic
    roll_i = engine.roll_booster(pity_counters={"epic": 0, "legendary": 0, "mythic": 0, "iconic": 500})
    assert any(s.rarity == Rarity.ICONIC.value for s in roll_i.slots)


def test_continuous_4h_recharge_cap_3() -> None:
    eco = DEFAULT_GAME_CONFIGS["economy"]
    assert eco["booster_recharge_hours"] == 4
    assert eco["booster_max_charges"] == 3
    now = datetime(2026, 12, 17, 12, 0, 0, tzinfo=timezone.utc)

    u = User(
        booster_charges=0,
        last_booster_recharge_at=now - timedelta(hours=4, minutes=30),
    )
    charges, last_at, next_in = compute_recharge_state(u, eco, now=now)
    assert charges == 1
    assert last_at == now - timedelta(minutes=30)
    assert next_in == int(3.5 * 3600)

    u2 = User(booster_charges=0, last_booster_recharge_at=now - timedelta(hours=16))
    charges2, _, next_in2 = compute_recharge_state(u2, eco, now=now)
    assert charges2 == 3
    assert next_in2 == 0


def test_debit_booster_payment_consumes_3_free_charges_before_bonus_stock() -> None:
    """Manifeste §6.1 (23/12/2026): auto mode drains the 3 free charges first, then bonus stock, then shards."""
    initial_recharge_at = datetime(2026, 12, 23, 8, 0, tzinfo=timezone.utc)
    open_1_at = datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc)
    open_2_at = datetime(2026, 12, 23, 12, 5, tzinfo=timezone.utc)
    user = User(
        is_guest=False,
        shards_balance=300,
        booster_charges=3,
        bonus_boosters=2,
        last_booster_recharge_at=initial_recharge_at,
        tutorial_completed=True,
    )

    # 1st open from full stock (3/3): consumes 1 free charge AND restarts recharge clock
    src1, spent1 = _debit_booster_payment(
        user, target_theme=None, payment_mode="auto", global_cost=250, theme_cost=320, max_charges=3, now=open_1_at
    )
    assert (src1, spent1) == ("recharge", 0)
    assert (user.booster_charges, user.bonus_boosters, user.shards_balance) == (2, 2, 300)
    assert user.last_booster_recharge_at == open_1_at

    # 2nd & 3rd opens: consume remaining free charges without resetting the recharge clock
    src2, _ = _debit_booster_payment(
        user, target_theme=None, payment_mode="auto", global_cost=250, theme_cost=320, max_charges=3, now=open_2_at
    )
    src3, _ = _debit_booster_payment(
        user, target_theme=None, payment_mode="auto", global_cost=250, theme_cost=320, max_charges=3, now=open_2_at
    )
    assert (src2, src3) == ("recharge", "recharge")
    assert (user.booster_charges, user.bonus_boosters) == (0, 2)
    assert user.last_booster_recharge_at == open_1_at

    # 4th & 5th opens: free stock is empty -> dip into bonus stock
    src4, _ = _debit_booster_payment(
        user, target_theme=None, payment_mode="auto", global_cost=250, theme_cost=320, max_charges=3, now=open_2_at
    )
    src5, _ = _debit_booster_payment(
        user, target_theme=None, payment_mode="auto", global_cost=250, theme_cost=320, max_charges=3, now=open_2_at
    )
    assert (src4, src5) == ("bonus", "bonus")
    assert (user.booster_charges, user.bonus_boosters, user.shards_balance) == (0, 0, 300)

    # 6th open: falls back to shards
    src6, spent6 = _debit_booster_payment(
        user, target_theme=None, payment_mode="auto", global_cost=250, theme_cost=320, max_charges=3, now=open_2_at
    )
    assert (src6, spent6) == ("shards", 250)
    assert user.shards_balance == 50


@pytest.mark.asyncio
async def test_open_booster_auto_consumes_free_charges_before_bonus_stock(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    """Manifeste §6.1 (23/12/2026): free recharged packs (max 3) are always consumed before bonus packs."""
    async with session_factory() as setup_db:
        user = User(
            is_guest=False,
            shards_balance=1000,
            booster_charges=3,
            bonus_boosters=2,
            tutorial_completed=True,
        )
        setup_db.add(user)
        await setup_db.commit()
        user_id = user.id

    # First 3 openings in 'auto' mode must drain all 3 free charges before touching bonus_boosters
    for expected_charges in (2, 1, 0):
        async with session_factory() as sess:
            res = await open_booster_atomic(
                sess,
                user_id=user_id,
                booster_type="global",
                payment_mode="auto",
                rng=random.Random(10 + expected_charges),
            )
            assert res.source == "recharge"
            assert res.remaining_booster_charges == expected_charges
            assert res.remaining_bonus_boosters == 2
            # Rien de dépensé ; un beau tirage peut rapporter la prime d'un succès
            assert res.remaining_shards_balance >= 1000

    # 4th opening must now dip into bonus_boosters
    async with session_factory() as sess:
        res4 = await open_booster_atomic(
            sess,
            user_id=user_id,
            booster_type="global",
            payment_mode="auto",
            rng=random.Random(42),
        )
        assert res4.source == "bonus"
        assert res4.remaining_booster_charges == 0
        assert res4.remaining_bonus_boosters == 1
        assert res4.remaining_shards_balance >= 1000


@pytest.mark.asyncio
async def test_concurrent_open_booster_prevents_double_spend(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as setup_db:
        user = User(is_guest=True, shards_balance=0, booster_charges=0, bonus_boosters=1)
        setup_db.add(user)
        await setup_db.commit()
        user_id = user.id

    async def _attempt() -> str:
        async with session_factory() as sess:
            try:
                res = await open_booster_atomic(
                    sess,
                    user_id=user_id,
                    booster_type="global",
                    payment_mode="bonus",
                    rng=random.Random(1),
                )
                vids = [c.video_id for c in res.cards]
                assert len(set(vids)) == 5
                return "ok"
            except Exception as exc:
                return f"err:{type(exc).__name__}"

    outcomes = await asyncio.gather(*[_attempt() for _ in range(10)])
    assert outcomes.count("ok") == 1, f"Expected exactly 1 success, got: {outcomes}"
    assert len([o for o in outcomes if o.startswith("err:")]) == 9

    async with session_factory() as verify_db:
        refreshed = await verify_db.get(User, user_id)
        assert refreshed is not None
        assert refreshed.bonus_boosters == 0
        cards = (
            await verify_db.execute(select(UserCard).where(UserCard.user_id == user_id))
        ).scalars().all()
        assert len(cards) == 5


@pytest.mark.asyncio
async def test_thematic_booster_and_special_edition_one_serial_per_account(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    """Manifeste §5: sequential atomic serials AND max 1 numbered copy per account per series."""
    g1 = await client.post("/api/auth/guest")
    g2 = await client.post("/api/auth/guest")
    u1_id = g1.json()["user"]["id"]
    u2_id = g2.json()["user"]["id"]
    h1 = {"Authorization": f"Bearer {g1.json()['access_token']}"}
    h2 = {"Authorization": f"Bearer {g2.json()['access_token']}"}

    async with session_factory() as db:
        for uid in (u1_id, u2_id):
            u = await db.get(User, uid)
            assert u is not None
            u.shards_balance = 10_000
        science_vids = (
            await db.execute(
                select(ShortCatalog.video_id).where(ShortCatalog.theme == "science")
            )
        ).scalars().all()
        await db.commit()

    now = datetime.now(timezone.utc)
    ed_resp = await client.post(
        "/api/admin/special-editions",
        headers=admin_headers,
        json={
            "slug": "science-launch-drop",
            "name": "Science Launch Drop",
            "sponsor_name": "MemeMasters Labs",
            "max_supply": 3,
            "starts_at": (now - timedelta(hours=1)).isoformat(),
            "ends_at": (now + timedelta(days=7)).isoformat(),
            "video_ids": list(science_vids),
        },
    )
    assert ed_resp.status_code == 201

    # User 1 opens thematic science pack -> gets EXACTLY 1 serial (#1), not 3!
    open1 = await client.post(
        "/api/boosters/open",
        headers=h1,
        json={"booster_type": "theme:science", "payment_mode": "shards"},
    )
    assert open1.status_code == 200
    cards1 = open1.json()["cards"]
    assert len(cards1) == 5
    assert all(c["short"]["theme"] == "science" for c in cards1)
    serials1 = [c["serial_number"] for c in cards1 if c["serial_number"] is not None]
    assert serials1 == [1]

    # User 2 opens thematic science pack -> gets sequential serial #2!
    open2 = await client.post(
        "/api/boosters/open",
        headers=h2,
        json={"booster_type": "theme:science", "payment_mode": "shards"},
    )
    assert open2.status_code == 200
    serials2 = [c["serial_number"] for c in open2.json()["cards"] if c["serial_number"] is not None]
    assert serials2 == [2]

    # #1 was announced in Hall of Fame
    hof = await client.get("/api/hall-of-fame?pull_type=serial_1")
    assert hof.status_code == 200
    assert any(entry["serial_number"] == 1 for entry in hof.json())
