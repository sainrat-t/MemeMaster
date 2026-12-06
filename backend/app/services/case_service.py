"""Decoupled Case Tiers/Finishes Engine, Dynamic Sticker Rule Formatter & Walkout Evaluator (EPIC-02 E2-S5/S6 & EPIC-03 E3-S5)."""

from __future__ import annotations

import random
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    CASE_MAX_TIER,
    DEFAULT_CASE_FINISHES,
    DEFAULT_CASE_TIERS,
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKER_EFFECT_PARAMS,
    RARITY_RANK,
    STICKER_METADATA_BY_CODE,
)
from app.models.film import CaseFinish, CaseTier


@dataclass(frozen=True)
class CaseTierSpec:
    tier: int
    code: str
    display_name: str
    multi_add: float
    multi_times: float
    recycle_multiplier: float
    drop_budget: float


@dataclass(frozen=True)
class CaseFinishSpec:
    code: str
    tier: int
    display_name: str
    visual_code: str
    drop_rate: float
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True
    is_default_for_tier: bool = False


def _ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def default_case_tier_specs() -> dict[int, CaseTierSpec]:
    return {
        int(t["tier"]): CaseTierSpec(
            tier=int(t["tier"]),
            code=t["code"],
            display_name=t["display_name"],
            multi_add=float(t["multi_add"]),
            multi_times=float(t["multi_times"]),
            recycle_multiplier=float(t["recycle_multiplier"]),
            drop_budget=float(t["drop_budget"]),
        )
        for t in DEFAULT_CASE_TIERS
    }


def default_case_finish_specs() -> list[CaseFinishSpec]:
    return [
        CaseFinishSpec(
            code=f["code"],
            tier=int(f["tier"]),
            display_name=f["display_name"],
            visual_code=f["visual_code"],
            drop_rate=float(f["drop_rate"]),
            is_active=bool(f.get("is_active", True)),
            is_default_for_tier=bool(f.get("is_default_for_tier", False)),
        )
        for f in DEFAULT_CASE_FINISHES
    ]


async def load_case_tiers(session: AsyncSession) -> dict[int, CaseTierSpec]:
    rows = (await session.execute(select(CaseTier).order_by(CaseTier.tier.asc()))).scalars().all()
    if not rows:
        return default_case_tier_specs()
    return {
        int(r.tier): CaseTierSpec(
            tier=int(r.tier),
            code=r.code,
            display_name=r.display_name,
            multi_add=float(r.multi_add),
            multi_times=float(r.multi_times),
            recycle_multiplier=float(r.recycle_multiplier),
            drop_budget=float(r.drop_budget),
        )
        for r in rows
    }


async def load_case_finishes(session: AsyncSession) -> list[CaseFinishSpec]:
    rows = (
        await session.execute(
            select(CaseFinish).order_by(CaseFinish.tier.asc(), CaseFinish.code.asc())
        )
    ).scalars().all()
    if not rows:
        return default_case_finish_specs()
    return [
        CaseFinishSpec(
            code=r.code,
            tier=int(r.tier),
            display_name=r.display_name,
            visual_code=r.visual_code,
            drop_rate=float(r.drop_rate),
            starts_at=_ensure_utc(r.starts_at),
            ends_at=_ensure_utc(r.ends_at),
            is_active=bool(r.is_active),
            is_default_for_tier=bool(r.is_default_for_tier),
        )
        for r in rows
    ]


def is_case_finish_live(spec: CaseFinishSpec, now: datetime) -> bool:
    if not spec.is_active:
        return False
    ref = _ensure_utc(now) or datetime.now(timezone.utc)
    if spec.starts_at is not None and ref < spec.starts_at:
        return False
    if spec.ends_at is not None and ref > spec.ends_at:
        return False
    return True


def compute_effective_case_distribution(
    tiers: dict[int, CaseTierSpec],
    finishes: list[CaseFinishSpec],
    *,
    now: datetime | None = None,
) -> list[tuple[CaseFinishSpec, float]]:
    """Compute effective drop probabilities across all live finishes respecting M§4.3 tier budgets.

    When an event finish is active in tier T (e.g. Halloween in tier 2 at 0.5%), it draws from
    tier T's drop_budget (2.0%), reducing tier T's default finish (Prismatique) to 1.5%.
    Total drop rate for tier T never inflates, and total sum across tiers 0..4 equals 1.0.
    """
    ref = _ensure_utc(now) or datetime.now(timezone.utc)
    live = [f for f in finishes if is_case_finish_live(f, ref) and f.tier in tiers]
    if not live:
        live = default_case_finish_specs()

    by_tier: dict[int, list[CaseFinishSpec]] = {}
    for f in live:
        by_tier.setdefault(f.tier, []).append(f)

    weighted: list[tuple[CaseFinishSpec, float]] = []
    used_non_zero_budget = 0.0

    for tier_idx in (1, 2, 3, 4):
        tier_spec = tiers.get(tier_idx)
        tier_finishes = by_tier.get(tier_idx, [])
        if not tier_spec or not tier_finishes or tier_spec.drop_budget <= 0:
            continue

        budget = float(tier_spec.drop_budget)
        defaults = [f for f in tier_finishes if f.is_default_for_tier]
        extras = [f for f in tier_finishes if not f.is_default_for_tier and f.drop_rate > 0]

        extras_sum = sum(f.drop_rate for f in extras)
        if extras_sum > budget and extras_sum > 0:
            # Clamp proportionally to never exceed tier budget
            scale = budget / extras_sum
            for f in extras:
                weighted.append((f, f.drop_rate * scale))
            used_non_zero_budget += budget
        else:
            for f in extras:
                weighted.append((f, f.drop_rate))
            remaining = max(0.0, budget - extras_sum)
            if defaults and remaining > 0:
                share = remaining / len(defaults)
                for df in defaults:
                    weighted.append((df, share))
                used_non_zero_budget += budget
            else:
                used_non_zero_budget += extras_sum

    # Tier 0 (Standard) absorbs the remaining probability so sum == 1.0
    tier0_budget = max(0.0, 1.0 - used_non_zero_budget)
    tier0_finishes = by_tier.get(0, [])
    if tier0_finishes:
        defaults0 = [f for f in tier0_finishes if f.is_default_for_tier] or [tier0_finishes[0]]
        extras0 = [f for f in tier0_finishes if f not in defaults0 and f.drop_rate > 0]
        extras0_sum = min(tier0_budget, sum(f.drop_rate for f in extras0))
        scale0 = (extras0_sum / sum(f.drop_rate for f in extras0)) if extras0 and sum(f.drop_rate for f in extras0) > tier0_budget else 1.0
        for f in extras0:
            weighted.append((f, f.drop_rate * scale0))
        rem0 = max(0.0, tier0_budget - extras0_sum)
        share0 = rem0 / len(defaults0)
        for df in defaults0:
            weighted.append((df, share0))

    return weighted


def roll_case_finish(
    tiers: dict[int, CaseTierSpec],
    finishes: list[CaseFinishSpec],
    *,
    now: datetime | None = None,
    rng: random.Random | None = None,
) -> CaseFinishSpec:
    """Roll a single case finish independently of card rarity (M§4.1)."""
    dist = compute_effective_case_distribution(tiers, finishes, now=now)
    if not dist:
        return default_case_finish_specs()[0]

    gen = rng or random.SystemRandom()
    total = sum(w for _, w in dist)
    if total <= 0:
        return dist[0][0]
    target = gen.random() * total
    acc = 0.0
    for spec, weight in dist:
        if weight <= 0:
            continue
        acc += weight
        if target < acc:
            return spec
    return dist[-1][0]


def validate_tier_number(tier: int) -> None:
    """Enforce M§4.3 invariant: NO case tier above 4."""
    if tier < 0 or tier > CASE_MAX_TIER:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Palier de boîtier invalide ({tier}) : aucun boîtier au-dessus du palier {CASE_MAX_TIER} n'est autorisé (M§4.3).",
        )


def _fmt_fr_num(val: float | int) -> str:
    if isinstance(val, int) or float(val).is_integer():
        return str(int(val))
    return f"{float(val):.2f}".rstrip("0").rstrip(".").replace(".", ",")


def _fmt_fr_int(val: int) -> str:
    return f"{int(val):,}".replace(",", "\u202f")


def format_case_rule_line(tier_spec: CaseTierSpec | None) -> str | None:
    """Dynamic gameplay rule line for a case tier (M§4.2 & M§7)."""
    if tier_spec is None or tier_spec.tier <= 0:
        return None
    if tier_spec.multi_times > 1.0:
        return f"×{_fmt_fr_num(tier_spec.multi_times)} multi sur tout ton Top 5"
    if tier_spec.multi_add > 0.0:
        return f"+{_fmt_fr_num(tier_spec.multi_add)} multi sur tout ton Top 5"
    return None


def format_sticker_rule_line(
    code: str,
    *,
    effect_params: dict[str, Any] | None = None,
    weekly_metric: str = "entrees",
    actor_name: str | None = None,
    director_name: str | None = None,
) -> str:
    """Generate the French gameplay rule line dynamically from DB/config params and active weekly_metric (E2-S6)."""
    params = effect_params or DEFAULT_STICKER_EFFECT_PARAMS.get(code, {})
    metric = (weekly_metric or "entrees").strip().lower()

    if code == "ticket_stub":
        return f"+{_fmt_fr_num(params.get('multi_add', 0.1))} multi sur tout ton Top 5."
    if code == "premiere_seance":
        return f"+{_fmt_fr_num(params.get('multi_add', 0.2))} multi si ce film joue sa semaine de sortie (S1)."
    if code == "visa_cnc":
        return "Ce film compte aussi comme français (FR)."
    if code == "prime_time":
        add = _fmt_fr_num(params.get("multi_add", 0.2))
        if metric == "seances":
            thr = _fmt_fr_num(params.get("seances_per_salle_day_min", 4.5))
            return f"+{add} multi si ce film fait en moyenne ≥ {thr} séances par salle et par jour."
        thr_e = _fmt_fr_int(int(params.get("entrees_per_salle_min", 800)))
        return f"+{add} multi si ce film fait ≥ {thr_e} entrées par salle sur la semaine."
    if code == "prolongation":
        add = _fmt_fr_num(params.get("multi_add", 0.3))
        if metric == "seances":
            return f"+{add} multi si ce film a plus de séances que la semaine précédente."
        return f"+{add} multi si ce film fait plus d'entrées que la semaine précédente."
    if code == "version_us":
        return "Ce film compte aussi comme américain (US)."
    if code == "sceau_critique":
        add = _fmt_fr_num(params.get("multi_add", 0.3))
        thr = int(params.get("min_critic_score", 75))
        return f"+{add} multi si ce film a un Score Critique ≥ {thr}/100."
    if code == "frisson":
        return "Ce film compte aussi comme film d'horreur."
    if code == "director_cut":
        mins = int(params.get("add_minutes", 45))
        return f"+{mins} min à la durée de ce film (combo Marathon)."
    if code == "echo":
        pct = int(params.get("prev_week_chips_pct", 20))
        return f"Ajoute en jetons {pct} % des jetons de ce film la semaine précédente (sans effet en S1)."
    if code == "increvable":
        m34 = _fmt_fr_num(params.get("week_3_4_multi_add", 0.3))
        m5 = _fmt_fr_num(params.get("week_5_plus_multi_add", 0.5))
        return f"+{m34} multi si ce film est en semaine 3 ou 4, +{m5} en semaine 5 ou plus."
    if code == "plaisir_coupable":
        add = _fmt_fr_num(params.get("multi_add", 0.5))
        mx = int(params.get("max_critic_score", 50))
        top_n = int(params.get("top_rank_max", 20))
        return f"+{add} multi si ce film a un Score Critique < {mx} et entre dans le Top {top_n}."
    if code == "outsider":
        add = _fmt_fr_num(params.get("multi_add", 0.5))
        top_n = int(params.get("top_rank_max", 20))
        return f"+{add} multi si ce film, tiré Common ou Uncommon, entre dans le Top {top_n}."
    if code == "passeport":
        return "Ce film compte aussi pour un pays absent du reste de ton Top 5 (Tour du Monde)."
    if code == "immunite_cut":
        add = _fmt_fr_num(params.get("multi_add", 0.3))
        floor = int(params.get("min_top20_chips", 50))
        return f"+{add} multi sur tout ton Top 5, et au moins +{floor} jetons même hors du Top 20."
    if code == "marquee_cameo":
        who = actor_name or "un acteur"
        return f"Ce film compte aussi {who} à son casting (Cycle Acteur)."
    if code == "label_art_essai":
        copies = int(params.get("max_release_copies", 300))
        return f"Ce film compte aussi comme petite sortie (< {copies} copies) pour Circuit Indé."
    if code == "llama":
        return "Copie sur ce film l'effet du meilleur sticker d'un autre film de ton Top 5."
    if code == "cyanotype_auteur":
        who = director_name or "un réalisateur"
        return f"Ce film compte aussi comme réalisé par {who} (Double Réal)."
    if code == "copie_zero":
        mult = _fmt_fr_num(params.get("multi_times", 1.5))
        return f"×{mult} multi sur tout ton Top 5."
    if code == "carte_blanche":
        mult = _fmt_fr_num(params.get("multi_times", 1.5))
        return f"Compte comme n'importe quel trait pour chaque combo, et ×{mult} multi sur tout ton Top 5."
    if code == "god_pull":
        return "Sticker décoratif : tiré dans un God Pack."
    return ""


def build_pari_current_data_line(
    code: str,
    *,
    critic_score: int | None = None,
    week_number: int | None = None,
    last_week_entrees: int | None = None,
    last_week_seances: int | None = None,
    last_week_salles: int | None = None,
    last_week_rank: int | None = None,
    rarity_at_pull: str | None = None,
    weekly_metric: str = "entrees",
) -> str | None:
    """Return current observable data for Pari stickers (M§5.2 / E3-S6) without ever predicting or suggesting."""
    meta = STICKER_METADATA_BY_CODE.get(code)
    if not meta or meta.get("family") != "pari":
        return None

    metric = (weekly_metric or "entrees").strip().lower()
    if code in ("sceau_critique", "plaisir_coupable"):
        if critic_score is not None:
            return f"Score Critique actuel : {critic_score}/100"
        return None
    if code == "prime_time":
        if metric == "seances" and last_week_seances and last_week_salles and last_week_salles > 0:
            per_day = last_week_seances / (last_week_salles * 7.0)
            return f"Semaine écoulée : {_fmt_fr_num(round(per_day, 1))} séances/salle/jour"
        if metric == "entrees" and last_week_entrees is not None and last_week_salles and last_week_salles > 0:
            per_salle = int(round(last_week_entrees / last_week_salles))
            return f"Semaine écoulée : {_fmt_fr_int(per_salle)} entrées/salle"
        return None
    if code in ("prolongation", "echo"):
        if metric == "seances" and last_week_seances is not None:
            return f"Semaine écoulée : {_fmt_fr_int(last_week_seances)} séances"
        if metric == "entrees" and last_week_entrees is not None:
            return f"Semaine écoulée : {_fmt_fr_int(last_week_entrees)} entrées"
        return None
    if code in ("premiere_seance", "increvable"):
        if week_number is not None:
            if week_number <= 0:
                return "Statut actuel : sortie mercredi prochain"
            return f"Semaine d'exploitation actuelle : S{week_number}"
        return None
    if code == "outsider":
        parts: list[str] = []
        if rarity_at_pull:
            parts.append(f"Tirée {rarity_at_pull.capitalize()}")
        if last_week_rank is not None:
            parts.append(f"dernier rang #{last_week_rank}")
        return " · ".join(parts) if parts else None
    return None


def evaluate_walkout(
    *,
    current_rarity: str,
    case_tier: int,
    bonus_sticker_codes: list[str],
    walkout_cfg: dict[str, Any] | None = None,
) -> tuple[bool, str | None]:
    """Evaluate E3-S5 Walkout trigger (Legendary+ OR high gameplay value from game_configs)."""
    cfg = walkout_cfg or DEFAULT_GAME_CONFIGS["walkout_thresholds"]
    min_rarity = str(cfg.get("min_rarity", "legendary")).lower()
    min_case_tier = int(cfg.get("min_case_tier", 3))
    min_bonus_stickers = int(cfg.get("min_bonus_stickers", 2))
    min_bonus_sticker_rarity = str(cfg.get("min_bonus_sticker_rarity", "epic")).lower()

    if RARITY_RANK.get(current_rarity, 0) >= RARITY_RANK.get(min_rarity, 4):
        return True, "rarity"
    if int(case_tier) >= min_case_tier:
        return True, "case_tier"
    if len(bonus_sticker_codes) >= min_bonus_stickers:
        return True, "multi_stickers"
    min_st_rank = RARITY_RANK.get(min_bonus_sticker_rarity, 3)
    for code in bonus_sticker_codes:
        meta = STICKER_METADATA_BY_CODE.get(code)
        if meta and meta.get("collection") == "permanent":
            if RARITY_RANK.get(str(meta.get("rarity") or "common"), 0) >= min_st_rank:
                return True, "rare_sticker"
    return False, None
