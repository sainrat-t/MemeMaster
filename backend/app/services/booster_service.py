"""Atomic 8-Step Cinema Pack Opening Engine (SPEC §3.2, MANIFESTE §3–§7, EPIC-03 E3-S1..S4).

Exact 8-step order (SPEC §3.2):
  1. Pack type: God Pack (0.15%) or standard.
  2. Novelty slot: 1/5 reserved for `EN SALLE MERCREDI PROCHAIN` (`UPCOMING`), with
     silent fallback to `IN_THEATERS` if 0 upcoming film exists (E3-S1 arbitrated 06/12).
  3. Rarity + personal Pity (30 Epic+, 80 Legendary+, 200 Mythic+, 500 Iconic) + strict
     step-down when no film exists in the drawn rarity (or after anti-dup exclusion).
     Pity for absent higher rarities stays armed until actually delivered (E3-S1).
  4. Film selection within rarity weighted by headliner multiplier (`UPCOMING`/`S1` ×3,
     `S2–S3` ×2, `S4+` ×1). Only `UPCOMING` and `IN_THEATERS` are droppable.
  5. Zero duplicate films within a single 5-card pack (strict step-down fallback).
  6. Case finish rolled independently of rarity from `case_tiers`/`case_finishes` (M§4.1–4.3).
  7. Bonus stickers (0–3, independent, 10% total density, no dup on case) + parametric
     actor/director draw from published Top 20 (or rare-first active pool fallback, E3-S1).
  8. Atomic PostgreSQL transaction: `SELECT ... FOR UPDATE`, 3h/cap 2 recharge, Bobines
     ledger (`shard_ledger`), `UserCard`, `CardSticker`, `BoosterOpening`, and reproducible
     `BoosterOpenLog` (exact `rng_seed` + config/pool/pity snapshots).
"""

from __future__ import annotations

import hashlib
import json
import random
import secrets
import uuid
from collections import Counter
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    BoosterSource,
    DEFAULT_GAME_CONFIGS,
    DEFAULT_THEMES,
    DROPPABLE_FILM_STATUSES,
    FilmStatus,
    HoloVariant,
    QuestActionType,
    RARITY_ORDER,
    RARITY_RANK,
    Rarity,
    STICKER_METADATA_BY_CODE,
    ShardLedgerMotif,
    ShortStatus,
)
from app.core.game_config import get_all_game_configs
from app.models.catalog import ShortCatalog, SpecialEdition, SpecialEditionShort
from app.models.film import BoosterOpenLog, CardSticker, Film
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
from app.services.case_service import (
    CaseFinishSpec,
    CaseTierSpec,
    compute_effective_case_distribution,
    default_case_finish_specs,
    default_case_tier_specs,
    evaluate_walkout,
    load_case_finishes,
    load_case_tiers,
    roll_case_finish,
)
from app.services.film_pool_service import sync_film_to_short_catalog
from app.services.ledger_service import record_shard_movement
from app.services.quest_service import record_quest_progress, unlock_achievement
from app.services.release_status import is_before_release, parse_iso_date
from app.services.sticker_service import (
    StickerSpec,
    default_sticker_specs,
    load_parametric_sticker_pools,
    load_sticker_specs,
    roll_stickers_for_card,
    select_god_pack_sticker_indices,
    select_guaranteed_sticker_assignments,
)

PARIS_TZ = ZoneInfo("Europe/Paris")


@dataclass
class DrawnSlot:
    rarity: str
    holo_variant: str
    case_tier: int = 0
    is_box_slot: bool = False
    is_novelty_slot: bool = False


@dataclass
class BoosterRollResult:
    is_god_pack: bool
    slots: list[DrawnSlot]


@dataclass(frozen=True)
class PoolFilmCandidate:
    """Lightweight representation of a droppable film used by both live DB and 10k simulator."""

    id: str
    video_id: str
    rarity: str
    status: str  # UPCOMING | IN_THEATERS
    week_number: int
    effective_release_date: date | None = None
    film_obj: Film | None = None
    short_obj: ShortCatalog | None = None


@dataclass
class SimulatedPackCard:
    candidate: PoolFilmCandidate
    is_novelty_slot: bool
    drawn_rarity: str
    actual_rarity: str
    headliner_weight: float
    case_finish: CaseFinishSpec
    case_tier: int
    stickers: list[dict]
    walkout_triggered: bool
    walkout_reason: str | None
    guaranteed_sticker_codes: list[str] = field(default_factory=list)


@dataclass
class SimulatedPackResult:
    rng_seed: str
    is_god_pack: bool
    cards: list[SimulatedPackCard]
    pity_after: dict[str, int]


def resolve_guaranteed_stickers_per_pack(
    booster_probs: dict[str, Any] | None,
    configs: dict[str, Any] | None = None,
) -> int:
    """Resolve `guaranteed_stickers_per_pack` from `game_configs` (M§5.1 07/12, default 1; 0 = legacy)."""
    if configs and "guaranteed_stickers_per_pack" in configs:
        raw = configs["guaranteed_stickers_per_pack"]
        if isinstance(raw, dict):
            raw = raw.get("value", raw.get("guaranteed_stickers_per_pack", 1))
        return max(0, int(raw))
    if booster_probs and "guaranteed_stickers_per_pack" in booster_probs:
        return max(0, int(booster_probs["guaranteed_stickers_per_pack"]))
    return max(
        0,
        int(DEFAULT_GAME_CONFIGS["booster_probabilities"].get("guaranteed_stickers_per_pack", 1)),
    )


def headliner_weight_for_film(
    film_status: str,
    week_number: int,
    headliner_cfg: dict[str, Any] | None = None,
) -> float:
    """M§6.3 headliner weights: UPCOMING & S1 -> ×3, S2–S3 -> ×2, S4+ -> ×1."""
    cfg = headliner_cfg or DEFAULT_GAME_CONFIGS["booster_probabilities"]["headliner_weights"]
    if film_status == FilmStatus.UPCOMING.value:
        return float(cfg.get("upcoming", 3.0))
    if week_number <= 1:
        return float(cfg.get("s1", 3.0))
    if week_number in (2, 3):
        return float(cfg.get("s2_s3", 2.0))
    return float(cfg.get("other", 1.0))


def step_down_rarity_order(target_rarity: str) -> list[str]:
    """Strict step-down fallback (E3-S1 arbitrated 06/12): target -> lower tiers down to common, then upward only if pool < 5."""
    ordered = [r.value for r in RARITY_ORDER]
    idx = ordered.index(target_rarity) if target_rarity in ordered else 0
    down = [ordered[i] for i in range(idx, -1, -1)]
    up = [ordered[i] for i in range(idx + 1, len(ordered))]
    return down + up


def _weighted_pick_candidate(
    candidates: list[PoolFilmCandidate],
    headliner_cfg: dict[str, Any] | None,
    rng: random.Random,
) -> tuple[PoolFilmCandidate, float]:
    weights = [
        max(0.01, headliner_weight_for_film(c.status, c.week_number, headliner_cfg))
        for c in candidates
    ]
    total = sum(weights)
    roll = rng.random() * total
    acc = 0.0
    for cand, w in zip(candidates, weights):
        acc += w
        if roll < acc:
            return cand, w
    return candidates[-1], weights[-1]


def compute_next_pity_counters(
    pity_before: dict[str, int],
    delivered_rarities: list[str],
    pity_thresholds: dict[str, int] | None = None,
) -> dict[str, int]:
    """Update pity counters (E3-S1 arbitrated 06/12).

    Only levels ACTUALLY delivered reset to 0! If a higher pity (e.g. Mythic 200 or Iconic 500)
    was already armed (`>= threshold`) and could not be delivered because that rarity is absent
    from the reduced pool, it stays armed (incremented/kept >= threshold) instead of resetting.
    """
    max_rank = max((RARITY_RANK.get(r, 0) for r in delivered_rarities), default=0)
    out: dict[str, int] = {}
    for tier in ("epic", "legendary", "mythic", "iconic"):
        cur = int(pity_before.get(tier, 0))
        if max_rank >= RARITY_RANK[tier]:
            out[tier] = 0
        else:
            out[tier] = cur + 1
    return out


class BoosterRngEngine:
    """Pure, deterministic-seedable 8-step draw engine aligned on SPEC §3.2 & MANIFESTE §3–§7."""

    def __init__(
        self,
        booster_probs: dict | None = None,
        holo_probs: dict | None = None,
        pity_thresholds: dict[str, int] | None = None,
        case_tiers: dict[int, CaseTierSpec] | None = None,
        case_finishes: list[CaseFinishSpec] | None = None,
        walkout_cfg: dict | None = None,
        rng: random.Random | None = None,
    ) -> None:
        self.booster_probs = booster_probs or DEFAULT_GAME_CONFIGS["booster_probabilities"]
        self.holo_probs = holo_probs or DEFAULT_GAME_CONFIGS["holo_probabilities"]
        self.pity_thresholds = pity_thresholds or DEFAULT_GAME_CONFIGS["pity_thresholds"]
        self.case_tiers = case_tiers or default_case_tier_specs()
        self.case_finishes = case_finishes or default_case_finish_specs()
        self.walkout_cfg = walkout_cfg or DEFAULT_GAME_CONFIGS["walkout_thresholds"]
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
        table = self.booster_probs.get("god_pack_table", {"epic": 1.0})
        return [self._weighted_choice(table, self.rng.random()) for _ in range(5)]

    def roll_case_finish_independent(self, now: datetime | None = None) -> CaseFinishSpec:
        """Roll a case finish strictly independent of card rarity (M§4.1–§4.3)."""
        return roll_case_finish(self.case_tiers, self.case_finishes, now=now, rng=self.rng)

    def roll_holo_for_rarity(self, rarity: str, is_god_pack: bool = False) -> str:
        """Independent case roll across all rarities (HOLO_ELIGIBLE_RARITIES removed in E2-S5)."""
        return self.roll_case_finish_independent().code

    def roll_booster(
        self,
        pity_counters: dict[str, int] | None = None,
        *,
        select_box_slot: bool = False,
        now: datetime | None = None,
    ) -> BoosterRollResult:
        cards_count = int(self.booster_probs.get("cards_per_booster", 5))
        god_pack_chance = float(self.booster_probs.get("god_pack_chance", 0.0015))
        is_god_pack = self.rng.random() < god_pack_chance

        if is_god_pack:
            rarities = self._roll_god_pack_rarities()
        else:
            table = self.booster_probs["standard_table"]
            rarities = [self._weighted_choice(table, self.rng.random()) for _ in range(cards_count)]

        # Step 3: personal pity guarantees (highest triggered threshold first)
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

        # Step 2: designate novelty slot (1/5) when enabled
        novelty_enabled = bool(self.booster_probs.get("novelty_slot_enabled", True))
        novelty_count = int(self.booster_probs.get("novelty_slot_count", 1)) if novelty_enabled else 0
        novelty_indices: set[int] = set()
        if novelty_count > 0 and rarities:
            # Uniformly pick slot index before ascending sort
            avail = list(range(len(rarities)))
            self.rng.shuffle(avail)
            novelty_indices = set(avail[: min(novelty_count, len(rarities))])

        box_slot_idx: int | None = (
            self.rng.randrange(len(rarities)) if (select_box_slot and rarities) else None
        )

        slots: list[DrawnSlot] = []
        for idx, r in enumerate(rarities):
            finish = self.roll_case_finish_independent(now=now)
            slots.append(
                DrawnSlot(
                    rarity=r,
                    holo_variant=finish.code,
                    case_tier=finish.tier,
                    is_box_slot=(idx == box_slot_idx),
                    is_novelty_slot=(idx in novelty_indices),
                )
            )
        # Manifeste §7: sort ascending so rarest / climax card is ALWAYS last
        slots.sort(key=lambda s: (RARITY_RANK.get(s.rarity, 0), s.case_tier))
        return BoosterRollResult(is_god_pack=is_god_pack, slots=slots)

    def roll_pack_from_pool(
        self,
        pool: list[PoolFilmCandidate],
        *,
        pity_counters: dict[str, int] | None = None,
        sticker_specs: list[StickerSpec] | None = None,
        actor_pool: list[str] | None = None,
        director_pool: list[str] | None = None,
        now: datetime | None = None,
        seed_label: str = "deterministic",
        tutorial_pack_number: int | None = None,
    ) -> SimulatedPackResult:
        """Execute the complete 8-step SPEC §3.2 draw against a film pool (live DB OR 10k simulation)."""
        droppable = [f for f in pool if f.status in DROPPABLE_FILM_STATUSES]
        cards_count = int(self.booster_probs.get("cards_per_booster", 5))
        if len(droppable) < cards_count:
            raise ValueError(
                f"Pool trop petit : {len(droppable)} films droppables (minimum {cards_count} requis)."
            )

        pity_before = dict(pity_counters or {"epic": 0, "legendary": 0, "mythic": 0, "iconic": 0})
        headliner_cfg = self.booster_probs.get("headliner_weights")
        stickers_cfg = sticker_specs if sticker_specs is not None else default_sticker_specs()

        # Step 1: God Pack vs Standard (disabled on scripted tutorial packs 1 & 2)
        god_pack_chance = float(self.booster_probs.get("god_pack_chance", 0.0015))
        is_god_pack = False if tutorial_pack_number in (1, 2) else (self.rng.random() < god_pack_chance)

        # Step 2: Slot novelty (1/5)
        novelty_enabled = bool(self.booster_probs.get("novelty_slot_enabled", True))
        novelty_count = int(self.booster_probs.get("novelty_slot_count", 1)) if novelty_enabled else 0
        has_upcoming = any(f.status == FilmStatus.UPCOMING.value for f in droppable)
        novelty_indices: set[int] = set()
        if novelty_count > 0 and has_upcoming:
            idxs = list(range(cards_count))
            self.rng.shuffle(idxs)
            novelty_indices = set(idxs[: min(novelty_count, cards_count)])

        # Step 3: Rarity + Pity
        if tutorial_pack_number == 1:
            drawn_rarities = [
                Rarity.COMMON.value,
                Rarity.COMMON.value,
                Rarity.UNCOMMON.value,
                Rarity.UNCOMMON.value,
                Rarity.RARE.value,
            ][:cards_count]
        elif tutorial_pack_number == 2:
            table = self.booster_probs["standard_table"]
            drawn_rarities = [Rarity.EPIC.value] + [
                self._weighted_choice(table, self.rng.random()) for _ in range(max(0, cards_count - 1))
            ]
        elif is_god_pack:
            drawn_rarities = self._roll_god_pack_rarities()
        else:
            table = self.booster_probs["standard_table"]
            drawn_rarities = [
                self._weighted_choice(table, self.rng.random()) for _ in range(cards_count)
            ]

        guaranteed_rarity: str | None = None
        if tutorial_pack_number not in (1, 2):
            for tier in ("iconic", "mythic", "legendary", "epic"):
                threshold = int(self.pity_thresholds.get(tier, 999999))
                if int(pity_before.get(tier, 0)) >= threshold:
                    guaranteed_rarity = tier
                    break
        if guaranteed_rarity is not None:
            min_rank = RARITY_RANK[guaranteed_rarity]
            if not any(RARITY_RANK.get(r, 0) >= min_rank for r in drawn_rarities):
                # Prefer applying pity to a non-novelty slot when possible so novelty slot stays free
                non_nov = [i for i in range(cards_count) if i not in novelty_indices]
                target_slot = non_nov[-1] if non_nov else (cards_count - 1)
                drawn_rarities[target_slot] = guaranteed_rarity

        # Steps 4 & 5: Pick distinct films (novelty slot first so it's never starved, then highest rarities first)
        slot_order = sorted(
            range(cards_count),
            key=lambda i: (0 if i in novelty_indices else 1, -RARITY_RANK.get(drawn_rarities[i], 0)),
        )
        picked_ids: set[str] = set()
        picked_entries: list[tuple[int, PoolFilmCandidate, bool, str, float]] = []

        for slot_idx in slot_order:
            is_nov = slot_idx in novelty_indices
            req_rarity = drawn_rarities[slot_idx]
            chosen: PoolFilmCandidate | None = None
            used_weight = 1.0

            # Primary search: novelty slot restricts to UPCOMING first, then falls back to IN_THEATERS
            pools_to_try: list[list[PoolFilmCandidate]] = []
            if is_nov:
                up_pool = [
                    f
                    for f in droppable
                    if f.status == FilmStatus.UPCOMING.value and f.video_id not in picked_ids
                ]
                if up_pool:
                    pools_to_try.append(up_pool)
            pools_to_try.append([f for f in droppable if f.video_id not in picked_ids])

            for sub_pool in pools_to_try:
                if not sub_pool:
                    continue
                for cand_rarity in step_down_rarity_order(req_rarity):
                    matching = [f for f in sub_pool if f.rarity == cand_rarity]
                    if matching:
                        chosen, used_weight = _weighted_pick_candidate(
                            matching, headliner_cfg, self.rng
                        )
                        break
                if chosen is not None:
                    break

            assert chosen is not None
            picked_ids.add(chosen.video_id)
            picked_entries.append((slot_idx, chosen, is_nov, req_rarity, used_weight))

        # Step 6: Independent case finish per card (Tutorial Pack #1 climax slot gets Foil)
        standard_fin = next(
            (f for f in self.case_finishes if f.code == HoloVariant.NONE.value),
            self.case_finishes[0],
        )
        foil_fin = next(
            (f for f in self.case_finishes if f.code == HoloVariant.HOLO_FOIL.value),
            standard_fin,
        )
        assembled: list[SimulatedPackCard] = []
        for slot_idx, cand, is_nov, req_rarity, used_weight in picked_entries:
            if tutorial_pack_number == 1:
                finish = foil_fin if slot_idx == cards_count - 1 else standard_fin
            else:
                finish = self.roll_case_finish_independent(now=now)
            assembled.append(
                SimulatedPackCard(
                    candidate=cand,
                    is_novelty_slot=is_nov,
                    drawn_rarity=req_rarity,
                    actual_rarity=cand.rarity,
                    headliner_weight=used_weight,
                    case_finish=finish,
                    case_tier=finish.tier,
                    stickers=[],
                    walkout_triggered=False,
                    walkout_reason=None,
                )
            )

        # Sort ascending before rolling God Pack stickers & reveal order (rarest/climax ALWAYS last)
        assembled.sort(key=lambda item: (RARITY_RANK.get(item.actual_rarity, 0), item.case_tier))

        # Step 7: Guaranteed sticker(s) per pack (M§5.1 07/12) + independent bonus stickers (10% total, 0..3)
        #         + parametric actor/director + Walkout evaluation
        god_indices = (
            select_god_pack_sticker_indices(len(assembled), stickers_cfg, now=now, rng=self.rng)
            if is_god_pack
            else set()
        )
        guaranteed_count = resolve_guaranteed_stickers_per_pack(self.booster_probs)
        guaranteed_assignments = select_guaranteed_sticker_assignments(
            len(assembled),
            stickers_cfg,
            guaranteed_count=guaranteed_count,
            now=now,
            rng=self.rng,
        )
        for idx, item in enumerate(assembled):
            g_codes = guaranteed_assignments.get(idx, [])
            item.stickers = roll_stickers_for_card(
                stickers_cfg,
                is_god_pack=(idx in god_indices),
                guaranteed_codes=g_codes,
                allow_random=True,
                now=now,
                rng=self.rng,
                actor_pool=actor_pool,
                director_pool=director_pool,
            )
            placed_ids = {st["id"] for st in item.stickers if isinstance(st, dict) and "id" in st}
            item.guaranteed_sticker_codes = [c for c in g_codes if c in placed_ids]
            bonus_codes = [
                st["id"]
                for st in item.stickers
                if isinstance(st, dict)
                and "id" in st
                and STICKER_METADATA_BY_CODE.get(st["id"], {}).get("collection") == "permanent"
            ]
            w_trig, w_reason = evaluate_walkout(
                current_rarity=item.actual_rarity,
                case_tier=item.case_tier,
                bonus_sticker_codes=bonus_codes,
                walkout_cfg=self.walkout_cfg,
            )
            item.walkout_triggered = w_trig
            item.walkout_reason = w_reason

        # Re-sort keeping rarest card strictly last, tie-breaking by case_tier & sticker count
        assembled.sort(
            key=lambda item: (
                RARITY_RANK.get(item.actual_rarity, 0),
                item.case_tier,
                len(item.stickers),
            )
        )

        pity_after = compute_next_pity_counters(
            pity_before,
            [c.actual_rarity for c in assembled],
            self.pity_thresholds,
        )
        return SimulatedPackResult(
            rng_seed=seed_label,
            is_god_pack=is_god_pack,
            cards=assembled,
            pity_after=pity_after,
        )

    def roll_tutorial_pack_1(self) -> BoosterRollResult:
        """Tutorial Pack #1 (2 Common + 2 Uncommon + 1 Rare Foil, no God Pack)."""
        slots = [
            DrawnSlot(rarity=Rarity.COMMON.value, holo_variant=HoloVariant.NONE.value, case_tier=0),
            DrawnSlot(rarity=Rarity.COMMON.value, holo_variant=HoloVariant.NONE.value, case_tier=0),
            DrawnSlot(rarity=Rarity.UNCOMMON.value, holo_variant=HoloVariant.NONE.value, case_tier=0),
            DrawnSlot(rarity=Rarity.UNCOMMON.value, holo_variant=HoloVariant.NONE.value, case_tier=0),
            DrawnSlot(rarity=Rarity.RARE.value, holo_variant=HoloVariant.HOLO_FOIL.value, case_tier=1),
        ]
        return BoosterRollResult(is_god_pack=False, slots=slots)

    def roll_tutorial_pack_2(self) -> BoosterRollResult:
        """Tutorial Pack #2 (1 guaranteed Epic + 4 standard rolls, no God Pack)."""
        cards_count = int(self.booster_probs.get("cards_per_booster", 5))
        table = self.booster_probs["standard_table"]
        rarities = [Rarity.EPIC.value] + [
            self._weighted_choice(table, self.rng.random()) for _ in range(max(0, cards_count - 1))
        ]
        slots: list[DrawnSlot] = []
        for r in rarities:
            fin = self.roll_case_finish_independent()
            slots.append(DrawnSlot(rarity=r, holo_variant=fin.code, case_tier=fin.tier))
        slots.sort(key=lambda s: (RARITY_RANK.get(s.rarity, 0), s.case_tier))
        return BoosterRollResult(is_god_pack=False, slots=slots)


async def get_tutorial_eligible_themes(session: AsyncSession) -> list[str]:
    """Return theme codes with >=5 active entries and >=1 active Epic."""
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
    """Compute free pack recharge gauge (M§6.1: 1 pack / 3h, stock cap 2 — from game_configs)."""
    ref = now or datetime.now(timezone.utc)
    max_charges = int(economy_cfg.get("booster_max_charges", 2))
    interval_hours = int(economy_cfg.get("booster_recharge_hours", 3))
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
    return step_down_rarity_order(target_rarity)


async def _try_mint_special_edition(
    session: AsyncSession,
    user_id: uuid.UUID,
    video_id: str,
    now: datetime,
    already_minted_in_pack: set[uuid.UUID],
) -> tuple[uuid.UUID | None, int | None, SpecialEdition | None]:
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
    """Update personal pity counters — keeps absent higher-tier pities armed (E3-S1)."""
    pity_after = compute_next_pity_counters(
        {
            "epic": user.pity_epic,
            "legendary": user.pity_legendary,
            "mythic": user.pity_mythic,
            "iconic": user.pity_iconic,
        },
        pulled_rarities,
    )
    user.pity_epic = pity_after["epic"]
    user.pity_legendary = pity_after["legendary"]
    user.pity_mythic = pity_after["mythic"]
    user.pity_iconic = pity_after["iconic"]


def _compute_config_version(snapshot: dict[str, Any]) -> str:
    raw = json.dumps(snapshot, sort_keys=True, default=str).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()[:16]


def _extract_sticker_params_map(stickers_json: list[dict]) -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {}
    for st in stickers_json or []:
        if not isinstance(st, dict):
            continue
        sid = st.get("id")
        if sid == "marquee_cameo":
            actor = st.get("actor_name") or st.get("name")
            if actor:
                out[sid] = {"actor_name": str(actor)}
        elif sid == "cyanotype_auteur":
            director = st.get("director_name") or st.get("name")
            if director:
                out[sid] = {"director_name": str(director)}
    return out


async def get_booster_status(session: AsyncSession, user: User) -> BoosterStatusOut:
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    pity_cfg = configs.get("pity_thresholds", DEFAULT_GAME_CONFIGS["pity_thresholds"])
    tiers = await load_case_tiers(session)
    finishes = await load_case_finishes(session)
    case_dist = {
        spec.code: round(prob, 6)
        for spec, prob in compute_effective_case_distribution(tiers, finishes)
    }

    charges, _, next_in = compute_recharge_state(user, eco)

    today = datetime.now(timezone.utc).date()
    claimed_today = user.last_login_date == today
    next_day = (user.login_streak % 7) + 1
    daily_shards = int(eco.get("login_streak_daily_shards", 50))
    day7_bonus = int(eco.get("login_streak_day7_bonus_shards", 200))
    next_reward = daily_shards + (day7_bonus if next_day == 7 else 0)

    return BoosterStatusOut(
        booster_charges=charges,
        max_charges=int(eco.get("booster_max_charges", 2)),
        bonus_boosters=user.bonus_boosters,
        booster_fragments=user.booster_fragments,
        fragments_per_booster=int(eco.get("fragments_per_booster", 5)),
        shards_balance=user.shards_balance,
        recharge_interval_hours=int(eco.get("booster_recharge_hours", 3)),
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
            "booster": {
                **DEFAULT_GAME_CONFIGS["booster_probabilities"],
                **(configs.get("booster_probabilities") or {}),
                "guaranteed_stickers_per_pack": resolve_guaranteed_stickers_per_pack(
                    configs.get("booster_probabilities"),
                    configs,
                ),
            },
            "holo": {"independent_distribution": case_dist},
            "walkout": configs.get("walkout_thresholds", DEFAULT_GAME_CONFIGS["walkout_thresholds"]),
        },
    )


async def open_booster_atomic(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    booster_type: str = "global",
    payment_mode: str = "auto",
    rng: random.Random | None = None,
    rng_seed: int | None = None,
) -> BoosterOpeningOut:
    now = datetime.now(timezone.utc)
    today_paris = now.astimezone(PARIS_TZ).date()
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    guaranteed_stickers_per_pack = resolve_guaranteed_stickers_per_pack(
        configs.get("booster_probabilities"),
        configs,
    )
    booster_probs = {
        **DEFAULT_GAME_CONFIGS["booster_probabilities"],
        **(configs.get("booster_probabilities") or {}),
        "guaranteed_stickers_per_pack": guaranteed_stickers_per_pack,
    }
    holo_probs = configs["holo_probabilities"]
    pity_cfg = configs.get("pity_thresholds", DEFAULT_GAME_CONFIGS["pity_thresholds"])
    walkout_cfg = configs.get("walkout_thresholds", DEFAULT_GAME_CONFIGS["walkout_thresholds"])
    weekly_metric = str(configs.get("weekly_metric", {}).get("metric", "entrees"))

    case_tiers = await load_case_tiers(session)
    case_finishes_list = await load_case_finishes(session)
    case_finishes_map = {f.code: f for f in case_finishes_list}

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
    pity_before = {
        "epic": user.pity_epic,
        "legendary": user.pity_legendary,
        "mythic": user.pity_mythic,
        "iconic": user.pity_iconic,
    }

    # 2. Recompute continuous 3h recharge gauge (max 2 charges, M§6.1)
    new_charges, new_last_at, _ = compute_recharge_state(user, eco, now=now)
    user.booster_charges = new_charges
    user.last_booster_recharge_at = new_last_at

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

    # 3. Determine payment source & debit atomically (NO cap on Shards purchases, M§6.1)
    global_cost = int(eco.get("global_booster_cost_shards", 250))
    theme_cost = int(eco.get("theme_booster_cost_shards", 320))
    frags_cost = int(eco.get("fragments_per_booster", 5))
    max_charges = int(eco.get("booster_max_charges", 2))
    source: str
    shards_spent = 0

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
            shards_spent = theme_cost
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
            was_full = user.booster_charges >= max_charges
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
            shards_spent = global_cost
            source = BoosterSource.SHARDS.value
        else:
            if user.bonus_boosters > 0:
                user.bonus_boosters -= 1
                source = BoosterSource.TUTORIAL.value if not user.tutorial_completed else BoosterSource.BONUS.value
            elif user.booster_charges > 0:
                was_full = user.booster_charges >= max_charges
                user.booster_charges -= 1
                if was_full:
                    user.last_booster_recharge_at = now
                source = BoosterSource.RECHARGE.value
            elif user.shards_balance >= global_cost:
                user.shards_balance -= global_cost
                shards_spent = global_cost
                source = BoosterSource.SHARDS.value
            else:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="No booster charges, bonus boosters, or sufficient Shards available.",
                )

    # Deterministic seed recorded in booster_open_logs (E3-S4)
    actual_seed = rng_seed if rng_seed is not None else secrets.randbits(63)
    draw_rng = rng if rng is not None else random.Random(actual_seed)

    # Pre-pack owned counts (for yellow ×N duplicate counter at Reveal + box set tracking)
    pre_pack_rows = (
        await session.execute(
            select(UserCard.video_id).where(
                UserCard.user_id == user.id,
                UserCard.is_recycled.is_(False),
            )
        )
    ).scalars().all()
    pre_pack_counts = Counter(pre_pack_rows)
    pre_pack_owned_vids = set(pre_pack_counts.keys())

    is_tutorial_pack_1 = (not user.tutorial_completed) and (total_openings == 0) and (owned_count == 0)
    is_tutorial_pack_2 = (not user.tutorial_completed) and (total_openings == 1)
    tutorial_pack_number: int | None = 1 if is_tutorial_pack_1 else 2 if is_tutorial_pack_2 else None
    is_tutorial_pack = is_tutorial_pack_1 or is_tutorial_pack_2 or (source == BoosterSource.TUTORIAL.value)

    if not is_tutorial_pack:
        await increment_packs_since_pin(session, user_id=user.id)

    box_sets_cfg = configs.get("box_sets", DEFAULT_GAME_CONFIGS["box_sets"])
    pinned_slot_enabled = bool(box_sets_cfg.get("pinned_slot_enabled", True))

    engine = BoosterRngEngine(
        booster_probs=booster_probs,
        holo_probs=holo_probs,
        pity_thresholds=pity_cfg,
        case_tiers=case_tiers,
        case_finishes=case_finishes_list,
        walkout_cfg=walkout_cfg,
        rng=draw_rng,
    )

    sticker_specs = await load_sticker_specs(session)
    actor_pool, director_pool, param_pool_source = await load_parametric_sticker_pools(session)

    # Check if canonical `films` table has droppable cinema pool
    droppable_films = (
        await session.execute(
            select(Film).where(Film.status.in_(DROPPABLE_FILM_STATUSES))
        )
    ).scalars().all()
    use_cinema_pool = (
        len(droppable_films) >= int(booster_probs.get("cards_per_booster", 5))
        and target_theme is None
    )

    minted_editions_in_pack: set[uuid.UUID] = set()
    created_cards: list[tuple[UserCard, ShortCatalog]] = []
    open_log_results: list[dict[str, Any]] = []
    is_god_pack = False
    pool_snapshot: dict[str, Any] = {}

    if use_cinema_pool:
        # --- Canonical 8-Step Cinema Pool Draw (SPEC §3.2) ---
        candidates = [
            PoolFilmCandidate(
                id=str(f.id),
                video_id=f.video_id,
                rarity=f.current_rarity,
                status=f.status,
                week_number=int(f.week_number or 0),
                effective_release_date=f.effective_release_date or f.release_date,
                film_obj=f,
            )
            for f in droppable_films
        ]
        pool_snapshot = {
            "source": "films",
            "droppable_count": len(candidates),
            "upcoming_count": sum(1 for c in candidates if c.status == FilmStatus.UPCOMING.value),
            "by_rarity": dict(Counter(c.rarity for c in candidates)),
            "parametric_pool_source": param_pool_source,
        }

        sim = engine.roll_pack_from_pool(
            candidates,
            pity_counters=pity_before,
            sticker_specs=sticker_specs,
            actor_pool=actor_pool,
            director_pool=director_pool,
            now=now,
            seed_label=str(actual_seed),
            tutorial_pack_number=tutorial_pack_number,
        )
        is_god_pack = sim.is_god_pack

        for item in sim.cards:
            film_obj = item.candidate.film_obj
            assert film_obj is not None
            short_obj = await session.get(ShortCatalog, film_obj.video_id)
            if short_obj is None:
                short_obj = await sync_film_to_short_catalog(session, film_obj)
                await session.flush()

            distinct_owners_res = await session.execute(
                select(func.count(func.distinct(UserCard.user_id))).where(
                    UserCard.video_id == film_obj.video_id,
                    UserCard.user_id != user.id,
                )
            )
            owner_rank = int(distinct_owners_res.scalar() or 0) + 1

            edition_id, serial_number, edition_obj = await _try_mint_special_edition(
                session, user.id, film_obj.video_id, now, minted_editions_in_pack
            )

            eff_rel = film_obj.effective_release_date or film_obj.release_date
            pulled_before_rel = is_before_release(film_obj.status, eff_rel, today_paris)
            sticker_params = _extract_sticker_params_map(item.stickers)

            card = UserCard(
                user_id=user.id,
                video_id=film_obj.video_id,
                film_id=film_obj.id,
                rarity_at_pull=film_obj.current_rarity,
                holo_variant=item.case_finish.code,
                case_finish_code=item.case_finish.code,
                pulled_before_release=pulled_before_rel,
                stickers_json=item.stickers,
                sticker_params_json=sticker_params,
                edition_id=edition_id,
                serial_number=serial_number,
                owner_rank=owner_rank,
                pulled_at=now,
                acquisition_source="pack",
            )
            card.short = short_obj
            card.film = film_obj
            card.edition = edition_obj
            session.add(card)
            await session.flush()

            for st_idx, st in enumerate(item.stickers):
                sid = st["id"]
                is_dec = STICKER_METADATA_BY_CODE.get(sid, {}).get("collection") == "conditional"
                session.add(
                    CardSticker(
                        user_card_id=card.id,
                        sticker_code=sid,
                        slot_index=st_idx,
                        zone=st["zone"],
                        x=int(st.get("x", 0)),
                        y=int(st.get("y", 0)),
                        rot=float(st.get("rot", 0.0)),
                        scale=float(st.get("scale", 1.0)),
                        actor_name=st.get("actor_name"),
                        director_name=st.get("director_name"),
                        is_decorative=is_dec,
                    )
                )

            created_cards.append((card, short_obj))
            open_log_results.append(
                {
                    "card_id": str(card.id),
                    "film_id": str(film_obj.id),
                    "video_id": film_obj.video_id,
                    "is_novelty_slot": item.is_novelty_slot,
                    "drawn_rarity": item.drawn_rarity,
                    "actual_rarity": item.actual_rarity,
                    "headliner_weight": item.headliner_weight,
                    "case_finish": item.case_finish.code,
                    "case_tier": item.case_tier,
                    "pulled_before_release": pulled_before_rel,
                    "stickers": [
                        {
                            "code": st["id"],
                            "actor_name": st.get("actor_name"),
                            "director_name": st.get("director_name"),
                        }
                        for st in item.stickers
                    ],
                    "guaranteed_stickers": list(item.guaranteed_sticker_codes),
                    "walkout_triggered": item.walkout_triggered,
                    "walkout_reason": item.walkout_reason,
                }
            )
    else:
        # --- Compatibility / Tutorial / Thematic / Legacy ShortCatalog Pool Path ---
        if is_tutorial_pack_1:
            roll = engine.roll_tutorial_pack_1()
        elif is_tutorial_pack_2:
            roll = engine.roll_tutorial_pack_2()
        else:
            roll = engine.roll_booster(
                pity_counters=pity_before,
                select_box_slot=pinned_slot_enabled,
                now=now,
            )
        is_god_pack = roll.is_god_pack

        picked_video_ids: set[str] = set()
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
                    chosen_short = draw_rng.choice(box_candidates)
                    card_source = "box_slot"
                    card_box_set_id = pinned_box.id

            if chosen_short is None:
                for candidate_rarity in step_down_rarity_order(slot.rarity):
                    stmt = select(ShortCatalog).where(
                        ShortCatalog.status == ShortStatus.ACTIVE.value,
                        ShortCatalog.is_dev_simulation.is_(False),
                        ShortCatalog.current_rarity == candidate_rarity,
                    )
                    if target_theme is not None:
                        stmt = stmt.where(ShortCatalog.theme == target_theme)
                    if picked_video_ids:
                        stmt = stmt.where(ShortCatalog.video_id.notin_(picked_video_ids))
                    pool_rows = (await session.execute(stmt)).scalars().all()
                    if pool_rows:
                        chosen_short = draw_rng.choice(pool_rows)
                        break

            if chosen_short is None:
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Not enough active entries in catalog to assemble a 5-card pack.",
                )

            picked_video_ids.add(chosen_short.video_id)

            distinct_owners_res = await session.execute(
                select(func.count(func.distinct(UserCard.user_id))).where(
                    UserCard.video_id == chosen_short.video_id,
                    UserCard.user_id != user.id,
                )
            )
            owner_rank = int(distinct_owners_res.scalar() or 0) + 1

            edition_id, serial_number, edition_obj = await _try_mint_special_edition(
                session, user.id, chosen_short.video_id, now, minted_editions_in_pack
            )

            verdict = getattr(chosen_short, "ai_verdict_json", None)
            film_meta = verdict.get("film") if isinstance(verdict, dict) else None
            pulled_before_rel = isinstance(film_meta, dict) and is_before_release(
                film_meta.get("film_status"),
                parse_iso_date(film_meta.get("new_release_date") or film_meta.get("release_date")),
                today_paris,
            )

            card = UserCard(
                user_id=user.id,
                video_id=chosen_short.video_id,
                rarity_at_pull=chosen_short.current_rarity,
                holo_variant=slot.holo_variant,
                case_finish_code=(
                    slot.holo_variant if slot.holo_variant in case_finishes_map else None
                ),
                pulled_before_release=pulled_before_rel,
                stickers_json=[],
                sticker_params_json={},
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

        created_cards.sort(
            key=lambda pair: (
                RARITY_RANK.get(pair[1].current_rarity, 0),
                case_finishes_map.get(pair[0].holo_variant, default_case_finish_specs()[0]).tier,
            )
        )

        god_pack_sticker_indices = (
            select_god_pack_sticker_indices(len(created_cards), sticker_specs, now=now, rng=draw_rng)
            if is_god_pack
            else set()
        )
        guaranteed_assignments = select_guaranteed_sticker_assignments(
            len(created_cards),
            sticker_specs,
            guaranteed_count=guaranteed_stickers_per_pack,
            now=now,
            rng=draw_rng,
        )
        await session.flush()

        for final_idx, (card, s) in enumerate(created_cards):
            g_codes = guaranteed_assignments.get(final_idx, [])
            card.stickers_json = roll_stickers_for_card(
                sticker_specs,
                is_god_pack=(final_idx in god_pack_sticker_indices),
                has_serial=card.serial_number is not None,
                has_early_pull=False,
                active_conditions=set(),
                guaranteed_codes=g_codes,
                allow_random=True,
                now=now,
                rng=draw_rng,
                actor_pool=actor_pool,
                director_pool=director_pool,
            )
            placed_ids = {
                st["id"] for st in card.stickers_json if isinstance(st, dict) and "id" in st
            }
            applied_guaranteed = [c for c in g_codes if c in placed_ids]
            card.sticker_params_json = _extract_sticker_params_map(card.stickers_json)
            for st_idx, st in enumerate(card.stickers_json):
                sid = st["id"]
                is_dec = STICKER_METADATA_BY_CODE.get(sid, {}).get("collection") == "conditional"
                session.add(
                    CardSticker(
                        user_card_id=card.id,
                        sticker_code=sid,
                        slot_index=st_idx,
                        zone=st["zone"],
                        x=int(st.get("x", 0)),
                        y=int(st.get("y", 0)),
                        rot=float(st.get("rot", 0.0)),
                        scale=float(st.get("scale", 1.0)),
                        actor_name=st.get("actor_name"),
                        director_name=st.get("director_name"),
                        is_decorative=is_dec,
                    )
                )
            fin_spec = case_finishes_map.get(card.holo_variant, default_case_finish_specs()[0])
            bonus_codes = [
                st["id"]
                for st in card.stickers_json
                if STICKER_METADATA_BY_CODE.get(st["id"], {}).get("collection") == "permanent"
            ]
            w_trig, w_reason = evaluate_walkout(
                current_rarity=s.current_rarity,
                case_tier=fin_spec.tier,
                bonus_sticker_codes=bonus_codes,
                walkout_cfg=walkout_cfg,
            )
            open_log_results.append(
                {
                    "card_id": str(card.id),
                    "video_id": card.video_id,
                    "is_novelty_slot": False,
                    "drawn_rarity": card.rarity_at_pull,
                    "actual_rarity": s.current_rarity,
                    "headliner_weight": 1.0,
                    "case_finish": card.holo_variant,
                    "case_tier": fin_spec.tier,
                    "pulled_before_release": card.pulled_before_release,
                    "stickers": [
                        {
                            "code": st["id"],
                            "actor_name": st.get("actor_name"),
                            "director_name": st.get("director_name"),
                        }
                        for st in card.stickers_json
                    ],
                    "guaranteed_stickers": applied_guaranteed,
                    "walkout_triggered": w_trig,
                    "walkout_reason": w_reason,
                }
            )
        pool_snapshot = {
            "source": "shorts_catalog_compat",
            "target_theme": target_theme,
            "parametric_pool_source": param_pool_source,
        }

    await session.flush()

    # Update personal pity counters
    pulled_rarities = [s.current_rarity for _, s in created_cards]
    _update_pity_counters(user, pulled_rarities)
    pity_after = {
        "epic": user.pity_epic,
        "legendary": user.pity_legendary,
        "mythic": user.pity_mythic,
        "iconic": user.pity_iconic,
    }

    is_first_iconic = False
    if Rarity.ICONIC.value in pulled_rarities and not user.first_iconic_pulled:
        user.first_iconic_pulled = True
        is_first_iconic = True

    # Log Hall of Fame entries
    display_name = user.username or f"Guest_{str(user.id)[:6]}"
    if is_god_pack:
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

    # 8. Persist BoosterOpening, ShardLedger (if Bobines spent), and reproducible BoosterOpenLog (E3-S4)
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
        is_god_pack=is_god_pack,
        cards_json=cards_summary,
        opened_at=now,
    )
    session.add(opening)
    await session.flush()

    if shards_spent > 0:
        record_shard_movement(
            session,
            user_id=user.id,
            delta=-shards_spent,
            balance_after=user.shards_balance,
            motif=ShardLedgerMotif.PACK.value,
            ref_id=str(opening.id),
        )

    config_snapshot = {
        "booster_probabilities": booster_probs,
        "pity_thresholds": pity_cfg,
        "walkout_thresholds": walkout_cfg,
        "weekly_metric": weekly_metric,
        "case_distribution": {
            spec.code: round(prob, 6)
            for spec, prob in compute_effective_case_distribution(case_tiers, case_finishes_list, now=now)
        },
    }
    session.add(
        BoosterOpenLog(
            opening_id=opening.id,
            user_id=user.id,
            rng_seed=str(actual_seed),
            config_version=_compute_config_version(config_snapshot),
            config_snapshot_json=config_snapshot,
            pool_snapshot_json=pool_snapshot,
            pity_before_json=pity_before,
            pity_after_json=pity_after,
            results_json=open_log_results,
            created_at=now,
        )
    )

    # Update quests & achievements (Shorts PULL_THEME quest retired in Sprint 5)
    await record_quest_progress(
        session, user.id, QuestActionType.OPEN_BOOSTER.value, amount=1, now=now
    )
    has_legendary = False
    has_mythic = False
    has_iconic = False
    has_holo = False
    for c, _s in created_cards:
        if c.rarity_at_pull == Rarity.LEGENDARY.value:
            has_legendary = True
        if c.rarity_at_pull == Rarity.MYTHIC.value:
            has_mythic = True
        if c.rarity_at_pull == Rarity.ICONIC.value:
            has_iconic = True
        if c.holo_variant != HoloVariant.NONE.value:
            has_holo = True

    await unlock_achievement(session, user, "first_booster")
    if is_god_pack:
        await unlock_achievement(session, user, "first_god_pack")
    if has_legendary:
        await unlock_achievement(session, user, "first_legendary")
    if has_mythic:
        await unlock_achievement(session, user, "first_mythic")
    if has_iconic:
        await unlock_achievement(session, user, "first_iconic")
    if has_holo:
        await unlock_achievement(session, user, "first_holo")

    progress_by_box, box_rewards = await recompute_user_box_progress(
        session,
        user=user,
        trigger_source="pack",
        allow_rewards=True,
        now=now,
    )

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

    # Compute live owned_copies per card so the yellow ×N badge displays immediately at Reveal (E3-S6)
    running_counts = Counter(pre_pack_counts)
    serialized_cards = []
    for c, s in created_cards:
        running_counts[c.video_id] += 1
        card_out = serialize_user_card(
            c,
            s,
            eco,
            box_track=new_box_track_by_video.get(c.video_id),
            box_tracks=box_tracks_map.get(c.video_id, []),
            weekly_metric=weekly_metric,
            case_tiers=case_tiers,
            case_finishes=case_finishes_map,
            walkout_cfg=walkout_cfg,
        )
        card_out.owned_copies = running_counts[c.video_id]
        serialized_cards.append(card_out)

    return BoosterOpeningOut(
        opening_id=opening.id,
        booster_type=booster_type,
        source=source,
        is_god_pack=is_god_pack,
        opened_at=now,
        cards=serialized_cards,
        remaining_booster_charges=user.booster_charges,
        remaining_bonus_boosters=user.bonus_boosters,
        remaining_shards_balance=user.shards_balance,
        remaining_fragments=user.booster_fragments,
        is_first_iconic=is_first_iconic,
        tutorial_pack_number=tutorial_pack_number,
        box_rewards=box_rewards,
    )
