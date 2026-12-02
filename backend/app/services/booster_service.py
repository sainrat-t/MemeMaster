"""
Atomic Booster Opening Engine (MANIFESTE_GAME_DESIGN.md §3, §4, §5, §6, §10 + SPEC_V1 §5.5).
- 7 rarities (Common -> Iconic) with §3.3 probabilities
- God Pack (0.15%) with exact §3.4 internal compositions (Epic minimum)
- Personal Pity system (§3.5: 30 Epic, 80 Legendary, 200 Mythic, 500 Iconic)
- 5 case finishes with per-rarity rates including Glitch on Iconic (§4.1–§4.2)
- Zero duplicate Shorts within a single booster
- Fragments (5 = 1 global booster) + continuous 4h recharge / cap 3 + 5 J0 tutorial boosters
- Atomic PostgreSQL SELECT ... FOR UPDATE on user balances AND special_editions serial numbers
- 1 numbered copy max per account per series (§5), #1 announced in Hall of Fame
- Owner rank ("Nth player to own this Short") & First Pull badge (top 10)
"""

from __future__ import annotations

import random
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    BoosterSource,
    DEFAULT_GAME_CONFIGS,
    DEFAULT_THEMES,
    HoloVariant,
    QuestActionType,
    RARITY_ORDER,
    RARITY_RANK,
    Rarity,
    ShortStatus,
)
from app.core.game_config import get_all_game_configs
from app.models.catalog import ShortCatalog, SpecialEdition, SpecialEditionShort
from app.models.game import BoosterOpening, UserCard
from app.models.social import HallOfFameEntry, Notification
from app.models.user import User
from app.schemas import BoosterOpeningOut, BoosterStatusOut, BoxTrackPullOut
from app.services.box_set_service import (
    get_pinned_box_and_candidates,
    get_user_card_box_tracks_map,
    increment_packs_since_pin,
    recompute_user_box_progress,
    record_box_analytics,
)
from app.services.card_presenter import serialize_user_card
from app.services.quest_service import record_quest_progress, unlock_achievement
from app.services.sticker_service import (
    load_sticker_specs,
    roll_stickers_for_card,
    select_god_pack_sticker_indices,
)


@dataclass
class DrawnSlot:
    rarity: str
    holo_variant: str
    is_box_slot: bool = False


@dataclass
class BoosterRollResult:
    is_god_pack: bool
    slots: list[DrawnSlot]


class BoosterRngEngine:
    """Pure, deterministic-seedable draw engine aligned on MANIFESTE_GAME_DESIGN.md §3 & §4."""

    def __init__(
        self,
        booster_probs: dict | None = None,
        holo_probs: dict | None = None,
        pity_thresholds: dict[str, int] | None = None,
        rng: random.Random | None = None,
    ) -> None:
        self.booster_probs = booster_probs or DEFAULT_GAME_CONFIGS["booster_probabilities"]
        self.holo_probs = holo_probs or DEFAULT_GAME_CONFIGS["holo_probabilities"]
        self.pity_thresholds = pity_thresholds or DEFAULT_GAME_CONFIGS["pity_thresholds"]
        self.rng = rng or random.SystemRandom()

    @staticmethod
    def _weighted_choice(table: dict[str, float], roll: float) -> str:
        cumulative = 0.0
        last_key = ""
        for key, prob in table.items():
            if prob <= 0:
                continue
            cumulative += float(prob)
            last_key = key
            if roll < cumulative:
                return key
        return last_key

    def _roll_god_pack_rarities(self) -> list[str]:
        compositions = self.booster_probs.get("god_pack_compositions")
        if compositions:
            roll = self.rng.random()
            cum = 0.0
            chosen = compositions[-1]["slots"]
            for entry in compositions:
                cum += float(entry["weight"])
                if roll < cum:
                    chosen = entry["slots"]
                    break
            return list(chosen)
        # Fallback if legacy dict table is injected
        table = self.booster_probs.get("god_pack_table", {"epic": 1.0})
        return [self._weighted_choice(table, self.rng.random()) for _ in range(5)]

    def roll_holo_for_rarity(self, rarity: str, is_god_pack: bool = False) -> str:
        by_rarity = (
            self.holo_probs.get("god_pack_by_rarity")
            if is_god_pack
            else self.holo_probs.get("standard_by_rarity")
        )
        if by_rarity and rarity in by_rarity:
            return self._weighted_choice(by_rarity[rarity], self.rng.random())
        # Fallback for Common/Uncommon or missing key
        if RARITY_RANK.get(rarity, 0) < RARITY_RANK[Rarity.RARE.value]:
            return HoloVariant.NONE.value
        fallback_table = self.holo_probs.get("standard_by_rarity", {}).get(rarity)
        if fallback_table:
            return self._weighted_choice(fallback_table, self.rng.random())
        return HoloVariant.NONE.value

    def roll_booster(
        self,
        pity_counters: dict[str, int] | None = None,
        *,
        select_box_slot: bool = False,
    ) -> BoosterRollResult:
        cards_count = int(self.booster_probs.get("cards_per_booster", 5))
        god_pack_chance = float(self.booster_probs.get("god_pack_chance", 0.0015))
        is_god_pack = self.rng.random() < god_pack_chance

        if is_god_pack:
            rarities = self._roll_god_pack_rarities()
        else:
            table = self.booster_probs["standard_table"]
            rarities = [self._weighted_choice(table, self.rng.random()) for _ in range(cards_count)]

        # Apply personal pity guarantees (§3.5): check highest threshold first
        if pity_counters:
            guaranteed_rarity: str | None = None
            for tier in ("iconic", "mythic", "legendary", "epic"):
                threshold = int(self.pity_thresholds.get(tier, 999999))
                if int(pity_counters.get(tier, 0)) >= threshold:
                    guaranteed_rarity = tier
                    break
            if guaranteed_rarity is not None:
                min_rank = RARITY_RANK[guaranteed_rarity]
                if not any(RARITY_RANK.get(r, 0) >= min_rank for r in rarities):
                    rarities[-1] = guaranteed_rarity

        # Box Set §1.3: choose 1 slot uniformly at random BEFORE ascending rarity sort
        box_slot_idx: int | None = (
            self.rng.randrange(len(rarities)) if (select_box_slot and rarities) else None
        )

        slots = [
            DrawnSlot(
                rarity=r,
                holo_variant=self.roll_holo_for_rarity(r, is_god_pack=is_god_pack),
                is_box_slot=(idx == box_slot_idx),
            )
            for idx, r in enumerate(rarities)
        ]
        # Manifeste §6.1: sort ascending so rarest card is ALWAYS last
        slots.sort(key=lambda s: RARITY_RANK.get(s.rarity, 0))
        return BoosterRollResult(is_god_pack=is_god_pack, slots=slots)

    def roll_tutorial_pack_1(self) -> BoosterRollResult:
        """Manifeste §16.4: Scripted Tutorial Pack #1 (2 Common + 2 Uncommon + 1 Rare Foil, no God Pack)."""
        slots = [
            DrawnSlot(rarity=Rarity.COMMON.value, holo_variant=HoloVariant.NONE.value),
            DrawnSlot(rarity=Rarity.COMMON.value, holo_variant=HoloVariant.NONE.value),
            DrawnSlot(rarity=Rarity.UNCOMMON.value, holo_variant=HoloVariant.NONE.value),
            DrawnSlot(rarity=Rarity.UNCOMMON.value, holo_variant=HoloVariant.NONE.value),
            DrawnSlot(rarity=Rarity.RARE.value, holo_variant=HoloVariant.HOLO_FOIL.value),
        ]
        return BoosterRollResult(is_god_pack=False, slots=slots)

    def roll_tutorial_pack_2(self) -> BoosterRollResult:
        """Manifeste §16.5: Tutorial Pack #2 (1 guaranteed Epic + 4 standard §3.3 rolls, no God Pack)."""
        cards_count = int(self.booster_probs.get("cards_per_booster", 5))
        table = self.booster_probs["standard_table"]
        rarities = [Rarity.EPIC.value] + [
            self._weighted_choice(table, self.rng.random()) for _ in range(max(0, cards_count - 1))
        ]
        slots = [
            DrawnSlot(rarity=r, holo_variant=self.roll_holo_for_rarity(r, is_god_pack=False))
            for r in rarities
        ]
        slots.sort(
            key=lambda s: (
                RARITY_RANK.get(s.rarity, 0),
                1 if s.holo_variant != HoloVariant.NONE.value else 0,
            )
        )
        return BoosterRollResult(is_god_pack=False, slots=slots)


async def get_tutorial_eligible_themes(session: AsyncSession) -> list[str]:
    """Return theme codes with >=5 active Shorts and >=1 active Epic Short (Manifeste §16.5)."""
    res = await session.execute(
        select(
            ShortCatalog.theme,
            func.count(ShortCatalog.video_id).label("total_active"),
            func.sum(
                case((ShortCatalog.current_rarity == Rarity.EPIC.value, 1), else_=0)
            ).label("epic_count"),
        )
        .where(
            ShortCatalog.status == ShortStatus.ACTIVE.value,
            ShortCatalog.is_dev_simulation.is_(False),
        )
        .group_by(ShortCatalog.theme)
    )
    eligible = {
        row.theme
        for row in res.all()
        if int(row.total_active or 0) >= 5 and int(row.epic_count or 0) >= 1
    }
    ordered = [t["code"] for t in DEFAULT_THEMES if t["code"] in eligible]
    return ordered


def compute_recharge_state(
    user: User,
    economy_cfg: dict,
    now: datetime | None = None,
) -> tuple[int, datetime, int]:
    ref = now or datetime.now(timezone.utc)
    max_charges = int(economy_cfg.get("booster_max_charges", 3))
    interval_hours = int(economy_cfg.get("booster_recharge_hours", 4))
    interval_sec = interval_hours * 3600

    charges = user.booster_charges
    last_at = user.last_booster_recharge_at
    if last_at.tzinfo is None:
        last_at = last_at.replace(tzinfo=timezone.utc)

    if charges >= max_charges:
        return charges, ref, 0

    elapsed_sec = max(0.0, (ref - last_at).total_seconds())
    gained = int(elapsed_sec // interval_sec)
    if gained > 0:
        charges = min(max_charges, charges + gained)
        if charges >= max_charges:
            last_at = ref
        else:
            last_at = last_at + timedelta(seconds=gained * interval_sec)

    if charges >= max_charges:
        next_in = 0
    else:
        rem = interval_sec - (ref - last_at).total_seconds()
        next_in = max(0, int(rem))

    return charges, last_at, next_in


def _adjacent_rarities(target_rarity: str) -> list[str]:
    ordered = [r.value for r in RARITY_ORDER]
    idx = ordered.index(target_rarity) if target_rarity in ordered else 0
    return sorted(ordered, key=lambda r: (abs(ordered.index(r) - idx), ordered.index(r)))


async def _try_mint_special_edition(
    session: AsyncSession,
    user_id: uuid.UUID,
    video_id: str,
    now: datetime,
    already_minted_in_pack: set[uuid.UUID],
) -> tuple[uuid.UUID | None, int | None, SpecialEdition | None]:
    """
    Atomically assigns sequential serial_number if video_id belongs to an active Special Edition.
    Enforces Manifeste §5: max 1 numbered copy per account per series!
    """
    link_res = await session.execute(
        select(SpecialEditionShort, SpecialEdition)
        .join(SpecialEdition, SpecialEdition.id == SpecialEditionShort.edition_id)
        .where(
            SpecialEditionShort.video_id == video_id,
            SpecialEdition.is_active.is_(True),
            SpecialEdition.starts_at <= now,
            SpecialEdition.ends_at >= now,
        )
        .order_by(SpecialEdition.starts_at.asc())
        .with_for_update()
    )
    row = link_res.first()
    if row is None:
        return None, None, None

    edition_short, edition = row

    # Enforce 1 numbered copy max per account per series (Manifeste §5)
    if edition.id in already_minted_in_pack:
        return None, None, None
    already_owned = await session.execute(
        select(func.count(UserCard.id)).where(
            UserCard.user_id == user_id,
            UserCard.edition_id == edition.id,
            UserCard.serial_number.is_not(None),
        )
    )
    if int(already_owned.scalar() or 0) > 0:
        return None, None, None

    if edition_short.max_supply_override is not None:
        if edition_short.minted_count >= edition_short.max_supply_override:
            return None, None, None
        edition_short.minted_count += 1
        edition.minted_count += 1
        already_minted_in_pack.add(edition.id)
        return edition.id, edition_short.minted_count, edition

    if edition.minted_count >= edition.max_supply:
        return None, None, None

    edition.minted_count += 1
    edition_short.minted_count += 1
    already_minted_in_pack.add(edition.id)
    return edition.id, edition.minted_count, edition


def _update_pity_counters(user: User, pulled_rarities: list[str]) -> None:
    """Update personal pity counters after a booster pull (Manifeste §3.5)."""
    max_rank = max((RARITY_RANK.get(r, 0) for r in pulled_rarities), default=0)

    if max_rank >= RARITY_RANK[Rarity.EPIC.value]:
        user.pity_epic = 0
    else:
        user.pity_epic += 1

    if max_rank >= RARITY_RANK[Rarity.LEGENDARY.value]:
        user.pity_legendary = 0
    else:
        user.pity_legendary += 1

    if max_rank >= RARITY_RANK[Rarity.MYTHIC.value]:
        user.pity_mythic = 0
    else:
        user.pity_mythic += 1

    if max_rank >= RARITY_RANK[Rarity.ICONIC.value]:
        user.pity_iconic = 0
    else:
        user.pity_iconic += 1


async def get_booster_status(session: AsyncSession, user: User) -> BoosterStatusOut:
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    pity_cfg = configs.get("pity_thresholds", DEFAULT_GAME_CONFIGS["pity_thresholds"])
    charges, _, next_in = compute_recharge_state(user, eco)

    today = datetime.now(timezone.utc).date()
    claimed_today = user.last_login_date == today
    next_day = (user.login_streak % 7) + 1
    daily_shards = int(eco.get("login_streak_daily_shards", 50))
    day7_bonus = int(eco.get("login_streak_day7_bonus_shards", 200))
    next_reward = daily_shards + (day7_bonus if next_day == 7 else 0)

    return BoosterStatusOut(
        booster_charges=charges,
        max_charges=int(eco.get("booster_max_charges", 3)),
        bonus_boosters=user.bonus_boosters,
        booster_fragments=user.booster_fragments,
        fragments_per_booster=int(eco.get("fragments_per_booster", 5)),
        shards_balance=user.shards_balance,
        recharge_interval_hours=int(eco.get("booster_recharge_hours", 4)),
        next_recharge_in_seconds=next_in,
        global_booster_cost_shards=int(eco.get("global_booster_cost_shards", 250)),
        theme_booster_cost_shards=int(eco.get("theme_booster_cost_shards", 320)),
        tutorial_completed=user.tutorial_completed,
        pity={
            "epic": user.pity_epic,
            "legendary": user.pity_legendary,
            "mythic": user.pity_mythic,
            "iconic": user.pity_iconic,
            "thresholds": pity_cfg,
        },
        login_streak={
            "current_streak": user.login_streak,
            "claimed_today": claimed_today,
            "next_reward_shards": next_reward,
        },
        probabilities={
            "booster": configs["booster_probabilities"],
            "holo": configs["holo_probabilities"],
        },
    )


async def open_booster_atomic(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    booster_type: str = "global",
    payment_mode: str = "auto",
    rng: random.Random | None = None,
) -> BoosterOpeningOut:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    booster_probs = configs["booster_probabilities"]
    holo_probs = configs["holo_probabilities"]
    pity_cfg = configs.get("pity_thresholds", DEFAULT_GAME_CONFIGS["pity_thresholds"])

    target_theme: str | None = None
    if booster_type != "global":
        if not booster_type.startswith("theme:"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="booster_type must be 'global' or 'theme:<theme_code>'.",
            )
        target_theme = booster_type.split(":", 1)[1].strip()
        if target_theme == "arts":
            target_theme = "music"
        elif target_theme == "skills":
            target_theme = "irl"

    # 1. Lock user row atomically
    user_res = await session.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = user_res.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")

    user.last_seen_at = now

    # 2. Recompute continuous 4h recharge gauge
    new_charges, new_last_at, _ = compute_recharge_state(user, eco, now=now)
    user.booster_charges = new_charges
    user.last_booster_recharge_at = new_last_at

    # 2b. Inspect account opening history before debiting / rolling (Manifeste §4.6 & §16.4–16.5)
    owned_count = int(
        (
            await session.execute(
                select(func.count(UserCard.id)).where(UserCard.user_id == user.id)
            )
        ).scalar()
        or 0
    )
    total_openings = int(
        (
            await session.execute(
                select(func.count(BoosterOpening.id)).where(BoosterOpening.user_id == user.id)
            )
        ).scalar()
        or 0
    )
    non_tutorial_openings = int(
        (
            await session.execute(
                select(func.count(BoosterOpening.id)).where(
                    BoosterOpening.user_id == user.id,
                    BoosterOpening.source != BoosterSource.TUTORIAL.value,
                )
            )
        ).scalar()
        or 0
    )

    # 3. Determine payment source & debit atomically
    global_cost = int(eco.get("global_booster_cost_shards", 250))
    theme_cost = int(eco.get("theme_booster_cost_shards", 320))
    frags_cost = int(eco.get("fragments_per_booster", 5))
    source: str

    if target_theme is not None:
        if not user.tutorial_completed and payment_mode in ("auto", "bonus") and user.bonus_boosters > 0:
            user.bonus_boosters -= 1
            source = BoosterSource.TUTORIAL.value
        else:
            if payment_mode not in ("auto", "shards"):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Thematic boosters can only be purchased using Shards.",
                )
            if user.shards_balance < theme_cost:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient Shards ({user.shards_balance} < {theme_cost}).",
                )
            user.shards_balance -= theme_cost
            source = BoosterSource.SHARDS.value
    else:
        if payment_mode == "fragments":
            if user.booster_fragments < frags_cost:
                raise HTTPException(
                    status_code=400,
                    detail=f"Need {frags_cost} fragments (have {user.booster_fragments}).",
                )
            user.booster_fragments -= frags_cost
            source = BoosterSource.FRAGMENTS.value
        elif payment_mode == "bonus":
            if user.bonus_boosters <= 0:
                raise HTTPException(status_code=400, detail="No bonus boosters available.")
            user.bonus_boosters -= 1
            source = BoosterSource.TUTORIAL.value if not user.tutorial_completed else BoosterSource.BONUS.value
        elif payment_mode == "recharge":
            if user.booster_charges <= 0:
                raise HTTPException(status_code=400, detail="No recharged boosters available.")
            was_full = user.booster_charges >= int(eco.get("booster_max_charges", 3))
            user.booster_charges -= 1
            if was_full:
                user.last_booster_recharge_at = now
            source = BoosterSource.RECHARGE.value
        elif payment_mode == "shards":
            if user.shards_balance < global_cost:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient Shards ({user.shards_balance} < {global_cost}).",
                )
            user.shards_balance -= global_cost
            source = BoosterSource.SHARDS.value
        else:
            if user.bonus_boosters > 0:
                user.bonus_boosters -= 1
                source = BoosterSource.TUTORIAL.value if not user.tutorial_completed else BoosterSource.BONUS.value
            elif user.booster_charges > 0:
                was_full = user.booster_charges >= int(eco.get("booster_max_charges", 3))
                user.booster_charges -= 1
                if was_full:
                    user.last_booster_recharge_at = now
                source = BoosterSource.RECHARGE.value
            elif user.shards_balance >= global_cost:
                user.shards_balance -= global_cost
                source = BoosterSource.SHARDS.value
            else:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No booster charges, bonus boosters, or sufficient Shards available.",
                )

    # 4. Execute Manifeste probabilistic draw (or scripted tutorial pack #1 / #2)
    box_sets_cfg = configs.get("box_sets", DEFAULT_GAME_CONFIGS["box_sets"])
    pinned_slot_enabled = bool(box_sets_cfg.get("pinned_slot_enabled", True))

    engine = BoosterRngEngine(
        booster_probs=booster_probs,
        holo_probs=holo_probs,
        pity_thresholds=pity_cfg,
        rng=rng,
    )
    is_tutorial_pack_1 = (not user.tutorial_completed) and (total_openings == 0) and (owned_count == 0)
    is_tutorial_pack_2 = (not user.tutorial_completed) and (total_openings == 1)
    tutorial_pack_number: int | None = 1 if is_tutorial_pack_1 else 2 if is_tutorial_pack_2 else None
    is_tutorial_pack = is_tutorial_pack_1 or is_tutorial_pack_2 or (source == BoosterSource.TUTORIAL.value)

    # Snapshot player's pre-pack owned non-recycled videos (used for box slot eligibility & new-track detection)
    pre_pack_owned_vids = set(
        (
            await session.execute(
                select(func.distinct(UserCard.video_id)).where(
                    UserCard.user_id == user.id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalars().all()
    )

    if not is_tutorial_pack:
        await increment_packs_since_pin(session, user_id=user.id)

    if is_tutorial_pack_1:
        roll = engine.roll_tutorial_pack_1()
    elif is_tutorial_pack_2:
        roll = engine.roll_tutorial_pack_2()
    else:
        roll = engine.roll_booster(
            pity_counters={
                "epic": user.pity_epic,
                "legendary": user.pity_legendary,
                "mythic": user.pity_mythic,
                "iconic": user.pity_iconic,
            },
            select_box_slot=pinned_slot_enabled,
        )

    # 5. Pick distinct active Shorts per slot (zero intra-booster duplicates)
    picker = rng or random.SystemRandom()
    sticker_specs = await load_sticker_specs(session)

    # First Tape conditional: very first booster of the account regardless of source (Manifeste §4.6)
    grant_first_tape = False
    first_tape_spec = next(
        (s for s in sticker_specs if s.code == "first_tape" and s.condition_code == "first_tape" and s.is_active),
        None,
    )
    if first_tape_spec is not None and owned_count == 0:
        grant_first_tape = True

    # Day One Founder conditional: Founder account's FIRST booster opened OUTSIDE tutorial (tutorial_completed=True)
    grant_day_one_founder = False
    day_one_spec = next(
        (s for s in sticker_specs if s.code == "day_one" and s.condition_code == "day_one_founder" and s.is_active),
        None,
    )
    if day_one_spec is not None and user.tutorial_completed and non_tutorial_openings == 0:
        user_created = user.created_at
        if user_created.tzinfo is None:
            user_created = user_created.replace(tzinfo=timezone.utc)
        in_window = (
            (day_one_spec.starts_at is None or user_created >= day_one_spec.starts_at)
            and (day_one_spec.ends_at is None or user_created <= day_one_spec.ends_at)
        )
        if in_window:
            grant_day_one_founder = True

    picked_video_ids: set[str] = set()
    minted_editions_in_pack: set[uuid.UUID] = set()
    created_cards: list[tuple[UserCard, ShortCatalog]] = []

    # Process the pinned-box slot first (if present) so it always gets first pick among eligible
    # unowned tracks of its drawn rarity without being stolen by another slot in the same pack.
    ordered_slots = sorted(roll.slots, key=lambda s: 0 if s.is_box_slot else 1)

    for slot in ordered_slots:
        chosen_short: ShortCatalog | None = None
        card_source = "tutorial" if is_tutorial_pack else "pack"
        card_box_set_id: uuid.UUID | None = None

        if slot.is_box_slot and pinned_slot_enabled and not is_tutorial_pack:
            pinned_box, box_candidates = await get_pinned_box_and_candidates(
                session,
                user_id=user.id,
                target_rarity=slot.rarity,
                owned_video_ids=pre_pack_owned_vids,
                target_theme=target_theme,
                excluded_video_ids=picked_video_ids,
            )
            if pinned_box is not None and box_candidates:
                chosen_short = picker.choice(box_candidates)
                card_source = "box_slot"
                card_box_set_id = pinned_box.id

        if chosen_short is None:
            for candidate_rarity in _adjacent_rarities(slot.rarity):
                stmt = select(ShortCatalog).where(
                    ShortCatalog.status == ShortStatus.ACTIVE.value,
                    ShortCatalog.is_dev_simulation.is_(False),
                    ShortCatalog.current_rarity == candidate_rarity,
                )
                if target_theme is not None:
                    stmt = stmt.where(ShortCatalog.theme == target_theme)
                if picked_video_ids:
                    stmt = stmt.where(ShortCatalog.video_id.notin_(picked_video_ids))

                pool = (await session.execute(stmt)).scalars().all()
                if pool:
                    chosen_short = picker.choice(pool)
                    break

        if chosen_short is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Not enough active Shorts in catalog to assemble a 5-card booster.",
            )

        picked_video_ids.add(chosen_short.video_id)

        # Enforce finish rule strictly against actual chosen card rarity
        if chosen_short.current_rarity == slot.rarity:
            final_holo = slot.holo_variant
        else:
            final_holo = engine.roll_holo_for_rarity(
                chosen_short.current_rarity, is_god_pack=roll.is_god_pack
            )

        # Compute owner_rank ("Nth distinct player to own this Short")
        distinct_owners_res = await session.execute(
            select(func.count(func.distinct(UserCard.user_id))).where(
                UserCard.video_id == chosen_short.video_id,
                UserCard.user_id != user.id,
            )
        )
        owner_rank = int(distinct_owners_res.scalar() or 0) + 1

        # Check active Special Limited Editions atomically (1 serial max per account per series)
        edition_id, serial_number, edition_obj = await _try_mint_special_edition(
            session, user.id, chosen_short.video_id, now, minted_editions_in_pack
        )

        card = UserCard(
            user_id=user.id,
            video_id=chosen_short.video_id,
            rarity_at_pull=chosen_short.current_rarity,
            holo_variant=final_holo,
            stickers_json=[],
            edition_id=edition_id,
            serial_number=serial_number,
            owner_rank=owner_rank,
            pulled_at=now,
            acquisition_source=card_source,
            box_slot_box_set_id=card_box_set_id,
        )
        card.short = chosen_short
        card.edition = edition_obj
        session.add(card)
        created_cards.append((card, chosen_short))

    # Re-sort ascending so rarest actual card is always last (Manifeste §6.1)
    # Tie-break by finish so Standard precedes Foil/holo when two cards share a rarity
    created_cards.sort(
        key=lambda pair: (
            RARITY_RANK.get(pair[1].current_rarity, 0),
            1 if pair[0].holo_variant != HoloVariant.NONE.value else 0,
        )
    )

    # Roll persistent case stickers AFTER final ascending sort so index 0 is ALWAYS the 1st revealed tape!
    # In a God Pack, 1 random case is guaranteed `god_pull` + each of the other 4 rolls against `god_pull.drop_rate` (15%).
    god_pack_sticker_indices = (
        select_god_pack_sticker_indices(len(created_cards), sticker_specs, now=now, rng=picker)
        if roll.is_god_pack
        else set()
    )
    for final_idx, (card, _short) in enumerate(created_cards):
        card_conditions: set[str] = set()
        allow_random = True
        if final_idx == 0:
            if grant_first_tape:
                card_conditions.add("first_tape")
                allow_random = False
            if grant_day_one_founder:
                card_conditions.add("day_one_founder")
        card.stickers_json = roll_stickers_for_card(
            sticker_specs,
            is_god_pack=(final_idx in god_pack_sticker_indices),
            has_serial=card.serial_number is not None,
            has_early_pull=False,
            active_conditions=card_conditions,
            allow_random=allow_random,
            now=now,
            rng=picker,
        )

    await session.flush()

    # Update personal pity counters
    pulled_rarities = [s.current_rarity for _, s in created_cards]
    _update_pity_counters(user, pulled_rarities)

    is_first_iconic = False
    if Rarity.ICONIC.value in pulled_rarities and not user.first_iconic_pulled:
        user.first_iconic_pulled = True
        is_first_iconic = True

    # Log Hall of Fame entries for Iconic, Mythic, God Pack, and Serial #1
    display_name = user.username or f"Guest_{str(user.id)[:6]}"
    if roll.is_god_pack:
        best_c, best_s = created_cards[-1]
        session.add(
            HallOfFameEntry(
                user_id=user.id,
                username=display_name,
                pull_type="god_pack",
                card_title=best_s.clean_title,
                video_id=best_s.video_id,
                rarity=best_s.current_rarity,
                holo_variant=best_c.holo_variant,
                pulled_at=now,
            )
        )
    for c, s in created_cards:
        if s.current_rarity in (Rarity.ICONIC.value, Rarity.MYTHIC.value):
            session.add(
                HallOfFameEntry(
                    user_id=user.id,
                    username=display_name,
                    pull_type=s.current_rarity,
                    card_title=s.clean_title,
                    video_id=s.video_id,
                    rarity=s.current_rarity,
                    holo_variant=c.holo_variant,
                    serial_number=c.serial_number,
                    edition_name=c.edition.name if c.edition else None,
                    pulled_at=now,
                )
            )
        if c.serial_number == 1:
            session.add(
                HallOfFameEntry(
                    user_id=user.id,
                    username=display_name,
                    pull_type="serial_1",
                    card_title=s.clean_title,
                    video_id=s.video_id,
                    rarity=s.current_rarity,
                    holo_variant=c.holo_variant,
                    serial_number=1,
                    edition_name=c.edition.name if c.edition else None,
                    pulled_at=now,
                )
            )
            session.add(
                Notification(
                    user_id=user.id,
                    kind="event",
                    title="You pulled Serial #1!",
                    body=f"You minted #1/{c.edition.max_supply if c.edition else '?'} of {s.clean_title}! Announced in the Hall of Fame.",
                    link_path=f"/tape/{c.id}",
                )
            )

    # 6. Log booster_openings audit record (includes box_slot source + box_set_id for test measurement)
    cards_summary = [
        {
            "card_id": str(c.id),
            "video_id": c.video_id,
            "rarity_at_pull": c.rarity_at_pull,
            "holo_variant": c.holo_variant,
            "stickers": [st["id"] for st in (c.stickers_json or []) if isinstance(st, dict) and "id" in st],
            "edition_id": str(c.edition_id) if c.edition_id else None,
            "serial_number": c.serial_number,
            "theme": s.theme,
            "source": c.acquisition_source or ("tutorial" if is_tutorial_pack else "pack"),
            "box_set_id": str(c.box_slot_box_set_id) if c.box_slot_box_set_id else None,
        }
        for c, s in created_cards
    ]
    opening = BoosterOpening(
        user_id=user.id,
        booster_type=booster_type,
        source=source,
        is_god_pack=roll.is_god_pack,
        cards_json=cards_summary,
        opened_at=now,
    )
    session.add(opening)

    # 7. Update quests & achievements
    await record_quest_progress(
        session, user.id, QuestActionType.OPEN_BOOSTER.value, amount=1, now=now
    )
    themes_pulled: dict[str, int] = {}
    has_legendary = False
    has_mythic = False
    has_iconic = False
    has_holo = False
    for c, s in created_cards:
        themes_pulled[s.theme] = themes_pulled.get(s.theme, 0) + 1
        if c.rarity_at_pull == Rarity.LEGENDARY.value:
            has_legendary = True
        if c.rarity_at_pull == Rarity.MYTHIC.value:
            has_mythic = True
        if c.rarity_at_pull == Rarity.ICONIC.value:
            has_iconic = True
        if c.holo_variant != HoloVariant.NONE.value:
            has_holo = True

    for theme_code, count in themes_pulled.items():
        await record_quest_progress(
            session,
            user.id,
            QuestActionType.PULL_THEME.value,
            amount=count,
            action_param=theme_code,
            now=now,
        )

    await unlock_achievement(session, user, "first_booster")
    if roll.is_god_pack:
        await unlock_achievement(session, user, "first_god_pack")
    if has_legendary:
        await unlock_achievement(session, user, "first_legendary")
    if has_mythic:
        await unlock_achievement(session, user, "first_mythic")
    if has_iconic:
        await unlock_achievement(session, user, "first_iconic")
    if has_holo:
        await unlock_achievement(session, user, "first_holo")

    # 8. Recompute Box Set progression & pay one-time milestones in the SAME transaction (§1.2, §2.4)
    progress_by_box, box_rewards = await recompute_user_box_progress(
        session,
        user=user,
        trigger_source="pack",
        allow_rewards=True,
        now=now,
    )

    # Identify newly acquired box tracks & emit box_track_acquired analytics (§2.5, §2.6)
    new_box_track_by_video: dict[str, BoxTrackPullOut] = {}
    for c, _s in created_cards:
        if c.video_id in pre_pack_owned_vids:
            continue
        matching_entries: list[tuple[bool, uuid.UUID, BoxTrackPullOut]] = []
        for b_id, info in progress_by_box.items():
            box_obj = info["box"]
            for t in info["tracks"]:
                if t.video_id == c.video_id:
                    pull_out = BoxTrackPullOut(
                        slug=box_obj.slug,
                        name=box_obj.name,
                        position=t.position,
                        owned=info["owned"],
                        counted=info["counted"],
                    )
                    matching_entries.append((bool(info["pinned"]), b_id, pull_out))
                    await record_box_analytics(
                        session,
                        user_id=user.id,
                        box_set_id=b_id,
                        event_name="box_track_acquired",
                        payload={
                            "slug": box_obj.slug,
                            "position": t.position,
                            "video_id": c.video_id,
                            "source": c.acquisition_source or "pack",
                            "box_slot_box_set_id": str(c.box_slot_box_set_id) if c.box_slot_box_set_id else None,
                            "owned": info["owned"],
                            "counted": info["counted"],
                        },
                        now=now,
                    )
        if matching_entries:
            # Prefer the pinned box (or the box that drove box_slot) for the card's primary recap pill
            matching_entries.sort(
                key=lambda item: (
                    0 if (c.box_slot_box_set_id and item[1] == c.box_slot_box_set_id) else 1,
                    0 if item[0] else 1,
                )
            )
            new_box_track_by_video[c.video_id] = matching_entries[0][2]

    box_tracks_map = await get_user_card_box_tracks_map(
        session, user_id=user.id, video_ids=[c.video_id for c, _ in created_cards]
    )

    await session.commit()

    return BoosterOpeningOut(
        opening_id=opening.id,
        booster_type=booster_type,
        source=source,
        is_god_pack=roll.is_god_pack,
        opened_at=now,
        cards=[
            serialize_user_card(
                c,
                s,
                eco,
                box_track=new_box_track_by_video.get(c.video_id),
                box_tracks=box_tracks_map.get(c.video_id, []),
            )
            for c, s in created_cards
        ],
        remaining_booster_charges=user.booster_charges,
        remaining_bonus_boosters=user.bonus_boosters,
        remaining_shards_balance=user.shards_balance,
        remaining_fragments=user.booster_fragments,
        is_first_iconic=is_first_iconic,
        tutorial_pack_number=tutorial_pack_number,
        box_rewards=box_rewards,
    )
