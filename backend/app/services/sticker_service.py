"""
Sticker Drop & Safe-Zone Placement Engine (MANIFESTE_GAME_DESIGN.md §4.6).

Supports three sticker pools stored in the `stickers` table:
  - `permanent`: active all year, each rolled independently against its own `drop_rate` (default 1.5%).
  - `seasonal`: active only when `is_active=True` and `now` falls within `[starts_at, ends_at]`,
                rolled independently against its own `drop_rate`.
  - `conditional`: granted automatically when a pull condition is met (e.g. `god_pack` -> `god_pull`).

All stickers are capped at `STICKER_MAX_PER_CARD` (3) per case and assigned non-overlapping
safe-zone placements matching `app/src/poc/scene/CassetteTextures.js` (768x1152 outer jewel-case lid).
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    DEFAULT_STICKER_EFFECT_PARAMS,
    DEFAULT_STICKERS,
    DROPPABLE_FILM_STATUSES,
    RARITY_RANK,
    STICKER_MAX_PER_CARD,
    STICKER_METADATA_BY_CODE,
    STICKER_PARAM_SAMPLE_NAMES,
    STICKER_SAFE_ZONES,
    StickerPoolType,
)
from app.models.catalog import StickerDefinition
from app.models.film import Film, FilmWeeklyStat
from app.schemas import StickerDefinitionOut
from app.services.case_service import format_sticker_rule_line


@dataclass(frozen=True)
class StickerSpec:
    code: str
    name: str
    pool_type: str
    drop_rate: float
    condition_code: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    recycle_bonus: float = 0.0
    is_active: bool = True


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def default_sticker_specs() -> list[StickerSpec]:
    return [
        StickerSpec(
            code=item["code"],
            name=item["name"],
            pool_type=item["pool_type"],
            drop_rate=float(item["drop_rate"]),
            condition_code=item.get("condition_code"),
            starts_at=_ensure_utc(item.get("starts_at")),
            ends_at=_ensure_utc(item.get("ends_at")),
            recycle_bonus=float(item.get("recycle_bonus", 0.0)),
            is_active=bool(item.get("is_active", True)),
        )
        for item in DEFAULT_STICKERS
    ]


async def load_sticker_specs(session: AsyncSession) -> list[StickerSpec]:
    """Load sticker table rows from PostgreSQL, falling back to defaults if unseeded."""
    rows = (
        await session.execute(select(StickerDefinition).order_by(StickerDefinition.code.asc()))
    ).scalars().all()
    if not rows:
        return default_sticker_specs()
    return [
        StickerSpec(
            code=r.code,
            name=r.name,
            pool_type=r.pool_type,
            drop_rate=float(r.drop_rate),
            condition_code=r.condition_code,
            starts_at=_ensure_utc(r.starts_at),
            ends_at=_ensure_utc(r.ends_at),
            recycle_bonus=float(r.recycle_bonus),
            is_active=bool(r.is_active),
        )
        for r in rows
    ]


def is_sticker_eligible_at(spec: StickerSpec, now: datetime) -> bool:
    if not spec.is_active:
        return False
    ref = _ensure_utc(now) or datetime.now(timezone.utc)
    starts_at = _ensure_utc(spec.starts_at)
    ends_at = _ensure_utc(spec.ends_at)

    if spec.pool_type == StickerPoolType.SEASONAL.value:
        # Seasonal stickers require an active window (at least one bound or explicit active period)
        if starts_at is not None and ref < starts_at:
            return False
        if ends_at is not None and ref > ends_at:
            return False
        return spec.drop_rate > 0.0

    if spec.pool_type == StickerPoolType.PERMANENT.value:
        return spec.drop_rate > 0.0

    if spec.pool_type == StickerPoolType.CONDITIONAL.value:
        if starts_at is not None and ref < starts_at:
            return False
        if ends_at is not None and ref > ends_at:
            return False
        return bool(spec.condition_code)

    return False


async def load_parametric_sticker_pools(
    session: AsyncSession,
) -> tuple[list[str], list[str], str]:
    """Load actor & director pools for `marquee_cameo` & `cyanotype_auteur` (E3-S1 validated 06/12).

    Priority:
      1. Latest published Top 20 (`FilmWeeklyStat.is_published == True`, `rank <= 20`).
      2. Fallback before 1st Top 20 entered: active pool (`UPCOMING` / `IN_THEATERS`) sorted by highest rarity first.
      3. Last-resort fallback (empty `films` table / legacy Shorts tests): `STICKER_PARAM_SAMPLE_NAMES`.
    Returns `(actors, directors, source_label)`.
    """
    latest_wk = (
        await session.execute(
            select(FilmWeeklyStat.week_key)
            .where(
                FilmWeeklyStat.is_published.is_(True),
                FilmWeeklyStat.rank.is_not(None),
                FilmWeeklyStat.rank <= 20,
            )
            .order_by(FilmWeeklyStat.week_start_date.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    actors: list[str] = []
    directors: list[str] = []

    if latest_wk is not None:
        top20_films = (
            await session.execute(
                select(Film)
                .join(FilmWeeklyStat, FilmWeeklyStat.film_id == Film.id)
                .where(
                    FilmWeeklyStat.week_key == latest_wk,
                    FilmWeeklyStat.is_published.is_(True),
                    FilmWeeklyStat.rank.is_not(None),
                    FilmWeeklyStat.rank <= 20,
                )
                .order_by(FilmWeeklyStat.rank.asc())
            )
        ).scalars().all()
        for f in top20_films:
            for a in f.cast_json or []:
                s = str(a).strip()
                if s and s not in actors:
                    actors.append(s)
            for d in f.directors_json or []:
                s = str(d).strip()
                if s and s not in directors:
                    directors.append(s)
        if actors or directors:
            return (
                actors or list(STICKER_PARAM_SAMPLE_NAMES["marquee_cameo"]),
                directors or list(STICKER_PARAM_SAMPLE_NAMES["cyanotype_auteur"]),
                f"top20:{latest_wk}",
            )

    # Fallback before 1st Top 20: active pool ordered by highest rarity first (arbitrated 06/12)
    active_films = (
        await session.execute(
            select(Film).where(Film.status.in_(DROPPABLE_FILM_STATUSES))
        )
    ).scalars().all()
    if active_films:
        active_sorted = sorted(
            active_films,
            key=lambda f: (-RARITY_RANK.get(f.current_rarity, 0), f.title),
        )
        # Prioritize top-tier / rarest half of the active pool when sufficiently populated
        priority_slice = active_sorted[: max(10, min(20, len(active_sorted)))]
        for f in priority_slice:
            for a in f.cast_json or []:
                s = str(a).strip()
                if s and s not in actors:
                    actors.append(s)
            for d in f.directors_json or []:
                s = str(d).strip()
                if s and s not in directors:
                    directors.append(s)
        if actors or directors:
            return (
                actors or list(STICKER_PARAM_SAMPLE_NAMES["marquee_cameo"]),
                directors or list(STICKER_PARAM_SAMPLE_NAMES["cyanotype_auteur"]),
                "active_pool_rare_first",
            )

    return (
        list(STICKER_PARAM_SAMPLE_NAMES["marquee_cameo"]),
        list(STICKER_PARAM_SAMPLE_NAMES["cyanotype_auteur"]),
        "sample_fallback",
    )


def build_sticker_placements(
    sticker_codes: list[str],
    *,
    reserve_serial: bool = False,
    reserve_early: bool = False,
    rng: random.Random | None = None,
    param_overrides: dict[str, str] | None = None,
    actor_pool: list[str] | None = None,
    director_pool: list[str] | None = None,
) -> list[dict]:
    """Assign organic, well-spaced safe-zone coordinates matching CassetteTextures.js."""
    if not sticker_codes:
        return []
    gen = rng or random.SystemRandom()

    available_zones = [
        z
        for z in STICKER_SAFE_ZONES
        if not (reserve_serial and z["id"] == "bottom_right")
        and not (reserve_early and z["id"] == "mid_right")
    ]
    pool = list(available_zones)
    gen.shuffle(pool)

    # Prefer zones at least 290px apart so 2- and 3-sticker cases never collide at 1.55x scale
    min_spacing_sq = 290 * 290
    chosen_zones: list[dict] = []
    remaining = list(pool)

    for idx in range(len(sticker_codes)):
        if not remaining:
            chosen_zones.append(pool[idx % len(pool)])
            continue
        if not chosen_zones:
            chosen = remaining.pop(0)
        else:
            well_spaced = [
                z
                for z in remaining
                if all(
                    (z["cx"] - cz["cx"]) ** 2 + (z["cy"] - cz["cy"]) ** 2 >= min_spacing_sq
                    for cz in chosen_zones
                )
            ]
            if well_spaced:
                chosen = well_spaced[0]
            else:
                # Fallback: pick candidate maximizing nearest-neighbor distance
                chosen = max(
                    remaining,
                    key=lambda z: min(
                        (z["cx"] - cz["cx"]) ** 2 + (z["cy"] - cz["cy"]) ** 2
                        for cz in chosen_zones
                    ),
                )
            remaining.remove(chosen)
        chosen_zones.append(chosen)

    placements: list[dict] = []
    for code, zone in zip(sticker_codes, chosen_zones):
        dx = (gen.random() * 2.0 - 1.0) * zone["jx"]
        dy = (gen.random() * 2.0 - 1.0) * zone["jy"]
        rot = zone["rot_min"] + gen.random() * (zone["rot_max"] - zone["rot_min"])
        scale = 0.92 + gen.random() * 0.16
        entry: dict = {
            "id": code,
            "zone": zone["id"],
            "x": int(round(zone["cx"] + dx)),
            "y": int(round(zone["cy"] + dy)),
            "rot": round(rot, 3),
            "scale": round(scale, 3),
        }
        if code == "marquee_cameo":
            override = (param_overrides or {}).get(code)
            pool_a = actor_pool or list(STICKER_PARAM_SAMPLE_NAMES["marquee_cameo"])
            chosen_actor = override or gen.choice(pool_a)
            entry["name"] = chosen_actor
            entry["actor_name"] = chosen_actor
        elif code == "cyanotype_auteur":
            override = (param_overrides or {}).get(code)
            pool_d = director_pool or list(STICKER_PARAM_SAMPLE_NAMES["cyanotype_auteur"])
            chosen_dir = override or gen.choice(pool_d)
            entry["name"] = chosen_dir
            entry["director_name"] = chosen_dir
        placements.append(entry)
    return placements


def serialize_sticker_definition(
    row: StickerDefinition,
    now: datetime | None = None,
    *,
    weekly_metric: str = "entrees",
) -> StickerDefinitionOut:
    """Serialize a sticker row with collection, family, rarity, effect params, dynamic rule text & live status."""
    ref = _ensure_utc(now) or datetime.now(timezone.utc)
    meta = STICKER_METADATA_BY_CODE.get(row.code)
    collection = (
        meta["collection"]
        if meta and meta.get("collection")
        else (
            "permanent"
            if row.pool_type == StickerPoolType.PERMANENT.value
            else "seasonal"
            if row.pool_type == StickerPoolType.SEASONAL.value
            else "conditional"
        )
    )
    family = getattr(row, "family", None) or (meta.get("family") if meta else None)
    rarity = getattr(row, "rarity", None) or (meta.get("rarity") if meta else None)
    effect_params = getattr(row, "effect_params_json", None) or DEFAULT_STICKER_EFFECT_PARAMS.get(
        row.code
    )
    rule_text = format_sticker_rule_line(
        row.code,
        effect_params=effect_params,
        weekly_metric=weekly_metric,
    )

    starts_at = _ensure_utc(row.starts_at)
    ends_at = _ensure_utc(row.ends_at)
    is_live = bool(row.is_active)
    if is_live and starts_at is not None and ref < starts_at:
        is_live = False
    if is_live and ends_at is not None and ref > ends_at:
        is_live = False

    return StickerDefinitionOut(
        code=row.code,
        name=row.name,
        pool_type=row.pool_type,
        collection=collection,
        family=family,
        rarity=rarity,
        drop_rate=float(row.drop_rate),
        condition_code=row.condition_code,
        starts_at=row.starts_at,
        ends_at=row.ends_at,
        recycle_bonus=float(row.recycle_bonus),
        effect_params=effect_params,
        rule_text=rule_text,
        is_active=bool(row.is_active),
        is_live=is_live,
    )


def select_god_pack_sticker_indices(
    card_count: int,
    specs: Iterable[StickerSpec],
    *,
    now: datetime | None = None,
    rng: random.Random | None = None,
) -> set[int]:
    """
    Selects which card indices in a God Pack receive the `god_pack` conditional sticker (`god_pull`):
      - 1 card chosen uniformly at random among the pack is GUARANTEED to receive it.
      - Each of the remaining cards rolls independently against the sticker's `drop_rate`
        (default 0.15 -> ~1.6 stickers per 5-card God Pack; 0.0 -> strictly 1 card).
    Returns an empty set if no `god_pack` conditional sticker is currently eligible.
    """
    if card_count <= 0:
        return set()

    gen = rng or random.SystemRandom()
    ref = _ensure_utc(now) or datetime.now(timezone.utc)

    eligible_god_specs = [
        spec
        for spec in specs
        if spec.pool_type == StickerPoolType.CONDITIONAL.value
        and spec.condition_code == "god_pack"
        and is_sticker_eligible_at(spec, ref)
    ]
    if not eligible_god_specs:
        return set()

    extra_rate = max(0.0, min(1.0, max(float(s.drop_rate) for s in eligible_god_specs)))
    guaranteed_idx = gen.randrange(card_count)
    selected = {guaranteed_idx}
    if extra_rate > 0.0:
        for idx in range(card_count):
            if idx != guaranteed_idx and gen.random() < extra_rate:
                selected.add(idx)
    return selected


def roll_weighted_bonus_sticker(
    specs: Iterable[StickerSpec],
    *,
    excluded_codes: Iterable[str] | None = None,
    now: datetime | None = None,
    rng: random.Random | None = None,
) -> str | None:
    """Draw a single eligible permanent/seasonal bonus sticker weighted by its `drop_rate` (M§5.1 07/12).

    Uses the catalog's `drop_rate` directly as relative weights with NO rarity cap (Epic, Legendary,
    and Mythic included), skipping any code already present in `excluded_codes`.
    """
    gen = rng or random.SystemRandom()
    ref = _ensure_utc(now) or datetime.now(timezone.utc)
    excluded = set(excluded_codes or ())

    eligible = [
        spec
        for spec in specs
        if spec.code not in excluded
        and spec.pool_type in (StickerPoolType.PERMANENT.value, StickerPoolType.SEASONAL.value)
        and is_sticker_eligible_at(spec, ref)
        and float(spec.drop_rate) > 0.0
    ]
    if not eligible:
        return None

    total_weight = sum(float(s.drop_rate) for s in eligible)
    if total_weight <= 0.0:
        return None

    roll = gen.random() * total_weight
    acc = 0.0
    for spec in eligible:
        acc += float(spec.drop_rate)
        if roll < acc:
            return spec.code
    return eligible[-1].code


def select_guaranteed_sticker_assignments(
    card_count: int,
    specs: Iterable[StickerSpec],
    *,
    guaranteed_count: int = 1,
    now: datetime | None = None,
    rng: random.Random | None = None,
    max_per_card: int = STICKER_MAX_PER_CARD,
) -> dict[int, list[str]]:
    """Assign `guaranteed_count` weighted bonus stickers to uniformly drawn cards in a pack (M§5.1 07/12).

    - When `guaranteed_count == 0` or `card_count <= 0`, returns `{}` (exact legacy behavior).
    - When `guaranteed_count == 1`, picks 1 card uniformly at random among `0..card_count-1` and
      draws 1 weighted bonus sticker from the normal drop-rate table.
    - Never assigns duplicate sticker codes on the same case and respects `max_per_card`.
    """
    if card_count <= 0 or guaranteed_count <= 0 or max_per_card <= 0:
        return {}

    gen = rng or random.SystemRandom()
    ref = _ensure_utc(now) or datetime.now(timezone.utc)
    spec_list = list(specs)

    assignments: dict[int, list[str]] = {}
    if guaranteed_count == 1:
        target_idx = gen.randrange(card_count)
        code = roll_weighted_bonus_sticker(spec_list, now=ref, rng=gen)
        if code is not None:
            assignments[target_idx] = [code]
        return assignments

    # General case (guaranteed_count > 1): prefer distinct cards first, then any card with room
    card_order = list(range(card_count))
    gen.shuffle(card_order)
    for step in range(guaranteed_count):
        if step < card_count:
            target_idx = card_order[step]
        else:
            candidates = [i for i in range(card_count) if len(assignments.get(i, [])) < max_per_card]
            if not candidates:
                break
            target_idx = gen.choice(candidates)
        existing_on_card = assignments.get(target_idx, [])
        if len(existing_on_card) >= max_per_card:
            continue
        code = roll_weighted_bonus_sticker(
            spec_list,
            excluded_codes=existing_on_card,
            now=ref,
            rng=gen,
        )
        if code is None:
            continue
        assignments.setdefault(target_idx, []).append(code)
    return assignments


def roll_stickers_for_card(
    specs: Iterable[StickerSpec],
    *,
    is_god_pack: bool = False,
    has_serial: bool = False,
    has_early_pull: bool = False,
    active_conditions: set[str] | None = None,
    guaranteed_codes: Iterable[str] | None = None,
    allow_random: bool = True,
    now: datetime | None = None,
    rng: random.Random | None = None,
    max_stickers: int = STICKER_MAX_PER_CARD,
    actor_pool: list[str] | None = None,
    director_pool: list[str] | None = None,
) -> list[dict]:
    """
    Rolls case stickers for a single pulled cassette:
      1. Evaluates active conditional stickers (e.g. `god_pack`), which keep priority on the cap.
      2. Places any guaranteed bonus sticker(s) assigned to this card (M§5.1 07/12).
      3. If `allow_random` is True, independently rolls each eligible `permanent` and live `seasonal`
         sticker against its own `drop_rate`.
      4. Deduplicates (no duplicate code on a case) and caps total stickers at `max_stickers` (3).
      5. Assigns persistent non-overlapping safe-zone placements (identical for guaranteed & random).
    """
    gen = rng or random.SystemRandom()
    ref = _ensure_utc(now) or datetime.now(timezone.utc)

    conditions = set(active_conditions or ())
    if is_god_pack:
        conditions.add("god_pack")

    conditional_hits: list[str] = []
    guaranteed_hits: list[str] = [str(c) for c in (guaranteed_codes or ()) if c]
    random_hits: list[str] = []

    for spec in specs:
        if not is_sticker_eligible_at(spec, ref):
            continue
        if spec.pool_type == StickerPoolType.CONDITIONAL.value:
            if spec.condition_code and spec.condition_code in conditions:
                conditional_hits.append(spec.code)
        elif allow_random and spec.pool_type in (
            StickerPoolType.PERMANENT.value,
            StickerPoolType.SEASONAL.value,
        ):
            if gen.random() < spec.drop_rate:
                random_hits.append(spec.code)

    # Deduplicate while keeping priority order (conditional -> guaranteed -> independent random)
    selected: list[str] = []
    seen: set[str] = set()
    for code in conditional_hits:
        if code not in seen and len(selected) < max_stickers:
            seen.add(code)
            selected.append(code)

    for code in guaranteed_hits:
        if code not in seen and len(selected) < max_stickers:
            seen.add(code)
            selected.append(code)

    remaining = max(0, max_stickers - len(selected))
    if remaining > 0 and random_hits:
        dedup_random = [c for c in random_hits if c not in seen]
        if len(dedup_random) > remaining:
            gen.shuffle(dedup_random)
            dedup_random = dedup_random[:remaining]
        selected.extend(dedup_random)

    return build_sticker_placements(
        selected,
        reserve_serial=has_serial,
        reserve_early=has_early_pull,
        rng=gen,
        actor_pool=actor_pool,
        director_pool=director_pool,
    )
