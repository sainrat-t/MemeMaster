"""Pure, deterministic Balatro-style scoring engine for filmarena (EPIC-04 E4-S4).

Zero database calls — takes immutable slot snapshots, weekly box-office stats, and
`game_config` parameters so scoring is 100% reproducible, auditable line by line,
and supports both `entrees` (Phase 1, M§2.5) and `seances` (Phase 2, M§9.1).

Key rules enforced:
  - Formula (M§9):
      Jetons = Σ_slots (Palier [entrees|seances] + Palier Top 20 [+ immunite_cut floor] + echo)
      Multi  = (1 + Σ best combo/family + Σ +multi cases & stickers) × Π ×multi
      Score  = round(Jetons × Multi)
  - Combos (M§9.3): 4 families, 10 combos, 1 max per family (highest +multi),
    2 surcharges max per combo (`carte_blanche` counts as 1 surcharge per combo).
  - Dead slots (Thibaut A1 · M§2.2 & M§8): films with status `POSTPONED` or `ARCHIVED`
    score 0 chips and their case, stickers, and combo contributions are inactive.
  - `llama` (Lama copieur, M§5.3): evaluates every eligible sticker placed on the other
    active slots (excluding `llama`, `carte_blanche`, and decorative stickers), applied
    to the llama's own film, and selects the assignment maximizing final Top 5 score.
"""

from __future__ import annotations

import itertools
import unicodedata
from dataclasses import dataclass, field
from typing import Any

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKER_EFFECT_PARAMS,
    DEFAULT_STICKERS,
    FilmStatus,
    STICKER_METADATA_BY_CODE,
)

DEAD_SLOT_STATUSES: frozenset[str] = frozenset(
    {FilmStatus.POSTPONED.value, FilmStatus.ARCHIVED.value}
)

STICKER_NAMES: dict[str, str] = {s["code"]: s["name"] for s in DEFAULT_STICKERS}

# Canonical genre normalization (supports TMDB 3-letter rayon codes & French/English full names)
_GENRE_ALIASES: dict[str, str] = {
    "act": "ACT",
    "action": "ACT",
    "ave": "AVE",
    "aventure": "AVE",
    "adventure": "AVE",
    "ani": "ANI",
    "animation": "ANI",
    "com": "COM",
    "comedie": "COM",
    "comedy": "COM",
    "cri": "CRI",
    "crime": "CRI",
    "pol": "CRI",
    "policier": "CRI",
    "doc": "DOC",
    "documentaire": "DOC",
    "documentary": "DOC",
    "dra": "DRA",
    "drame": "DRA",
    "drama": "DRA",
    "fam": "FAM",
    "famille": "FAM",
    "family": "FAM",
    "fan": "FAN",
    "fantastique": "FAN",
    "fantasy": "FAN",
    "gue": "GUE",
    "guerre": "GUE",
    "war": "GUE",
    "his": "HIS",
    "histoire": "HIS",
    "historique": "HIS",
    "history": "HIS",
    "hor": "HOR",
    "horreur": "HOR",
    "horror": "HOR",
    "mus": "MUS",
    "musique": "MUS",
    "music": "MUS",
    "mys": "MYS",
    "mystere": "MYS",
    "mystery": "MYS",
    "rom": "ROM",
    "romance": "ROM",
    "sf": "SF",
    "sfi": "SF",
    "science-fiction": "SF",
    "science fiction": "SF",
    "thr": "THR",
    "thriller": "THR",
    "wes": "WES",
    "western": "WES",
}


def _strip_accents_lower(raw: str | None) -> str:
    if not raw:
        return ""
    norm = unicodedata.normalize("NFKD", str(raw).strip())
    return "".join(ch for ch in norm if not unicodedata.combining(ch)).lower()


def normalize_genre(raw: str) -> str:
    key = _strip_accents_lower(raw)
    if key in _GENRE_ALIASES:
        return _GENRE_ALIASES[key]
    return str(raw).strip().upper()


def normalize_person(raw: str | None) -> str:
    return " ".join(_strip_accents_lower(raw).split())


def normalize_country(raw: str | None) -> str | None:
    if not raw:
        return None
    val = str(raw).strip().upper()
    return val or None


@dataclass(frozen=True)
class StickerInput:
    code: str
    actor_name: str | None = None
    director_name: str | None = None
    is_decorative: bool = False


@dataclass(frozen=True)
class SlotWeeklyData:
    entrees: int | None = None
    seances: int | None = None
    salles: int | None = None
    rank: int | None = None
    critic_score: int | None = None
    prev_entrees: int | None = None
    prev_seances: int | None = None
    prev_salles: int | None = None
    prev_rank: int | None = None


@dataclass(frozen=True)
class SlotSnapshotInput:
    room_number: int
    film_id: str | None
    video_id: str
    title: str
    film_status: str = FilmStatus.IN_THEATERS.value
    origin_country: str | None = None
    genres: tuple[str, ...] = ()
    cast: tuple[str, ...] = ()
    directors: tuple[str, ...] = ()
    runtime_minutes: int = 0
    release_copies: int | None = None
    week_number: int = 1
    current_rarity: str = "common"
    rarity_at_pull: str = "common"
    critic_score: int | None = None
    case_finish_code: str = "none"
    case_tier: int = 0
    case_display_name: str = "Standard"
    case_multi_add: float = 0.0
    case_multi_times: float = 1.0
    stickers: tuple[StickerInput, ...] = ()
    poster_path: str | None = None
    weekly: SlotWeeklyData = field(default_factory=SlotWeeklyData)

    @property
    def is_dead(self) -> bool:
        return str(self.film_status or "").upper() in DEAD_SLOT_STATUSES


@dataclass
class TriggeredCombo:
    family: str
    code: str
    display_name: str
    multi_add: float
    surcharges_used: int
    room_numbers: list[int]
    detail: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "family": self.family,
            "code": self.code,
            "display_name": self.display_name,
            "multi_add": round(self.multi_add, 4),
            "surcharges_used": self.surcharges_used,
            "room_numbers": self.room_numbers,
            "detail": self.detail,
        }


@dataclass
class StickerEvaluation:
    code: str
    name: str
    family: str
    triggered: bool
    multi_add: float = 0.0
    multi_times: float = 1.0
    chips_add: int = 0
    reason: str = ""
    copied_from_room: int | None = None
    copied_code: str | None = None
    copied_name: str | None = None

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "code": self.code,
            "name": self.name,
            "family": self.family,
            "triggered": self.triggered,
            "multi_add": round(self.multi_add, 4),
            "multi_times": round(self.multi_times, 4),
            "chips_add": int(self.chips_add),
            "reason": self.reason,
        }
        if self.copied_code is not None:
            out["copied_from_room"] = self.copied_from_room
            out["copied_code"] = self.copied_code
            out["copied_name"] = self.copied_name
        return out


@dataclass
class SlotScoreBreakdown:
    room_number: int
    film_id: str | None
    video_id: str
    title: str
    poster_path: str | None
    film_status: str
    is_dead: bool
    dead_reason: str | None
    current_rarity: str
    rarity_at_pull: str
    week_number: int
    metric_value: int | None
    salles: int | None
    rank: int | None
    critic_score: int | None
    metric_chips: int
    top20_chips: int
    immunite_floor_applied: bool
    echo_chips: int
    slot_total_chips: int
    case_finish_code: str
    case_tier: int
    case_display_name: str
    case_multi_add: float
    case_multi_times: float
    stickers: list[StickerEvaluation]

    def to_dict(self) -> dict[str, Any]:
        return {
            "room_number": self.room_number,
            "film_id": self.film_id,
            "video_id": self.video_id,
            "title": self.title,
            "poster_path": self.poster_path,
            "film_status": self.film_status,
            "is_dead": self.is_dead,
            "dead_reason": self.dead_reason,
            "current_rarity": self.current_rarity,
            "rarity_at_pull": self.rarity_at_pull,
            "week_number": self.week_number,
            "metric_value": self.metric_value,
            "salles": self.salles,
            "rank": self.rank,
            "critic_score": self.critic_score,
            "metric_chips": self.metric_chips,
            "top20_chips": self.top20_chips,
            "immunite_floor_applied": self.immunite_floor_applied,
            "echo_chips": self.echo_chips,
            "slot_total_chips": self.slot_total_chips,
            "case_finish_code": self.case_finish_code,
            "case_tier": self.case_tier,
            "case_display_name": self.case_display_name,
            "case_multi_add": round(self.case_multi_add, 4),
            "case_multi_times": round(self.case_multi_times, 4),
            "stickers": [s.to_dict() for s in self.stickers],
        }


@dataclass
class LineupScoreResult:
    metric_used: str
    config_version: str
    total_chips: int
    combo_multi_add: float
    case_multi_add: float
    sticker_multi_add: float
    base_multi: float
    times_multi: float
    total_multi: float
    final_score: int
    combos: list[TriggeredCombo]
    slots: list[SlotScoreBreakdown]

    def to_breakdown_dict(self) -> dict[str, Any]:
        return {
            "metric_used": self.metric_used,
            "config_version": self.config_version,
            "total_chips": self.total_chips,
            "combo_multi_add": round(self.combo_multi_add, 4),
            "case_multi_add": round(self.case_multi_add, 4),
            "sticker_multi_add": round(self.sticker_multi_add, 4),
            "base_multi": round(self.base_multi, 4),
            "times_multi": round(self.times_multi, 4),
            "total_multi": round(self.total_multi, 4),
            "final_score": self.final_score,
            "combos": [c.to_dict() for c in self.combos],
            "slots": [s.to_dict() for s in self.slots],
        }


def compute_metric_chips(
    value: int | None,
    *,
    metric: str,
    weekly_metric_cfg: dict[str, Any] | None = None,
) -> int:
    """Map weekly `entrees` (M§2.5) or `seances` (M§9.1) to configured chip tier."""
    cfg = weekly_metric_cfg or DEFAULT_GAME_CONFIGS["weekly_metric"]
    tiers_key = "seances_tiers" if metric == "seances" else "entrees_tiers"
    tiers = cfg.get(tiers_key) or DEFAULT_GAME_CONFIGS["weekly_metric"][tiers_key]
    sorted_tiers = sorted(tiers, key=lambda t: int(t.get("min", 0)), reverse=True)
    v = int(value) if value is not None else 0
    for tier in sorted_tiers:
        if v >= int(tier.get("min", 0)):
            return int(tier.get("chips", 60))
    return int(sorted_tiers[-1].get("chips", 60)) if sorted_tiers else 60


def compute_top20_chips(
    rank: int | None,
    *,
    weekly_metric_cfg: dict[str, Any] | None = None,
) -> int:
    """Map box-office rank (1..20) to configured Top 20 bonus chips (M§9.1)."""
    if rank is None or rank < 1 or rank > 20:
        return 0
    cfg = weekly_metric_cfg or DEFAULT_GAME_CONFIGS["weekly_metric"]
    top20 = cfg.get("top20_bonus") or DEFAULT_GAME_CONFIGS["weekly_metric"]["top20_bonus"]
    if rank == 1:
        return int(top20.get("1", 200))
    if rank <= 3:
        return int(top20.get("2-3", 150))
    if rank <= 10:
        return int(top20.get("4-10", 100))
    if rank <= 20:
        return int(top20.get("11-20", 50))
    return 0


def _bonus_stickers_for_slot(
    slot: SlotSnapshotInput,
    extra_sticker: StickerInput | None = None,
) -> list[StickerInput]:
    """Return non-decorative bonus stickers on `slot`, optionally with a resolved llama copy."""
    out: list[StickerInput] = []
    for st in slot.stickers:
        if st.is_decorative or st.code == "god_pull":
            continue
        meta = STICKER_METADATA_BY_CODE.get(st.code, {})
        if meta.get("collection") == "conditional":
            continue
        out.append(st)
    if extra_sticker is not None:
        out.append(extra_sticker)
    return out


def _effective_surcharge_codes(stickers: list[StickerInput]) -> list[StickerInput]:
    return [st for st in stickers if st.code != "llama"]


def evaluate_combos(
    slots: list[SlotSnapshotInput],
    *,
    extra_stickers_by_room: dict[int, StickerInput] | None = None,
    combos_cfg: dict[str, Any] | None = None,
    sticker_params_map: dict[str, dict[str, Any]] | None = None,
) -> list[TriggeredCombo]:
    """Evaluate all 10 combos across 4 families (1 max/family, 2 surcharges max/combo, M§9.3).

    Dead slots (`POSTPONED` / `ARCHIVED`) are completely excluded (Thibaut A1).
    """
    cfg = combos_cfg or DEFAULT_GAME_CONFIGS["combos"]
    items_cfg = cfg.get("items") or DEFAULT_GAME_CONFIGS["combos"]["items"]
    max_surch = int(cfg.get("max_surcharges_per_combo", 2))
    indie_max = int(cfg.get("indie_max_release_copies", 300))
    marathon_min = int(cfg.get("marathon_min_minutes", 660))
    increvables_min_week = int(cfg.get("increvables_min_week", 4))
    increvables_min_films = int(cfg.get("increvables_min_films", 3))

    st_params = sticker_params_map or DEFAULT_STICKER_EFFECT_PARAMS
    director_cut_mins = int(
        (st_params.get("director_cut") or DEFAULT_STICKER_EFFECT_PARAMS["director_cut"]).get(
            "add_minutes", 45
        )
    )
    art_essai_max = int(
        (st_params.get("label_art_essai") or DEFAULT_STICKER_EFFECT_PARAMS["label_art_essai"]).get(
            "max_release_copies", indie_max
        )
    )

    active = [s for s in slots if not s.is_dead]
    if not active:
        return []

    extra_map = extra_stickers_by_room or {}
    slot_stickers: dict[int, list[StickerInput]] = {
        s.room_number: _effective_surcharge_codes(
            _bonus_stickers_for_slot(s, extra_map.get(s.room_number))
        )
        for s in active
    }

    def _has_code(room: int, code: str) -> bool:
        return any(st.code == code for st in slot_stickers[room])

    def _has_wildcard(room: int) -> bool:
        return _has_code(room, "carte_blanche")

    candidates: list[TriggeredCombo] = []
    all_active_rooms = [s.room_number for s in active]

    def _combo_meta(code: str) -> tuple[str, str, float]:
        entry = items_cfg.get(code) or DEFAULT_GAME_CONFIGS["combos"]["items"][code]
        return (
            str(entry["family"]),
            str(entry["display_name"]),
            float(entry["multi_add"]),
        )

    # --- 1. FAMILLE ORIGINE (requires 5 active slots) ---
    if len(active) == 5:
        # 1a. Exception Culturelle (5/5 FR)
        nat_fr = [s.room_number for s in active if normalize_country(s.origin_country) == "FR"]
        surch_fr = [
            s.room_number
            for s in active
            if normalize_country(s.origin_country) != "FR"
            and (_has_code(s.room_number, "visa_cnc") or _has_wildcard(s.room_number))
        ]
        used_fr = len(surch_fr)
        if len(nat_fr) + min(used_fr, max_surch) >= 5:
            fam, name, mult = _combo_meta("exception_culturelle")
            candidates.append(
                TriggeredCombo(
                    family=fam,
                    code="exception_culturelle",
                    display_name=name,
                    multi_add=mult,
                    surcharges_used=used_fr,
                    room_numbers=all_active_rooms,
                    detail="5/5 films FR"
                    + (f" ({used_fr} surcharge{'s' if used_fr > 1 else ''})" if used_fr else ""),
                )
            )

        # 1b. Nuit US (5/5 US)
        nat_us = [s.room_number for s in active if normalize_country(s.origin_country) == "US"]
        surch_us = [
            s.room_number
            for s in active
            if normalize_country(s.origin_country) != "US"
            and (_has_code(s.room_number, "version_us") or _has_wildcard(s.room_number))
        ]
        used_us = len(surch_us)
        if len(nat_us) + min(used_us, max_surch) >= 5:
            fam, name, mult = _combo_meta("nuit_us")
            candidates.append(
                TriggeredCombo(
                    family=fam,
                    code="nuit_us",
                    display_name=name,
                    multi_add=mult,
                    surcharges_used=used_us,
                    room_numbers=all_active_rooms,
                    detail="5/5 films US"
                    + (f" ({used_us} surcharge{'s' if used_us > 1 else ''})" if used_us else ""),
                )
            )

        # 1c. Tour du Monde (5 distinct countries — exact search over 5 slots with surcharge cap)
        slot_country_options: list[list[tuple[str, int]]] = []
        for idx, s in enumerate(active):
            opts: list[tuple[str, int]] = []
            nat_c = normalize_country(s.origin_country)
            if nat_c:
                opts.append((nat_c, 0))
            if _has_code(s.room_number, "visa_cnc") and nat_c != "FR":
                opts.append(("FR", 1))
            if _has_code(s.room_number, "version_us") and nat_c != "US":
                opts.append(("US", 1))
            if _has_code(s.room_number, "passeport") or _has_wildcard(s.room_number):
                opts.append((f"__UNIQUE_{idx}__", 1))
            slot_country_options.append(opts)

        if all(opts for opts in slot_country_options):
            best_tdm_surch: int | None = None
            best_tdm_countries: list[str] = []
            for assignment in itertools.product(*slot_country_options):
                cost = sum(c for _, c in assignment)
                if cost > max_surch:
                    continue
                assigned = [country for country, _ in assignment]
                if len(set(assigned)) == 5:
                    if best_tdm_surch is None or cost < best_tdm_surch:
                        best_tdm_surch = cost
                        best_tdm_countries = assigned
            if best_tdm_surch is not None:
                fam, name, mult = _combo_meta("tour_du_monde")
                readable = [
                    "Pays unique" if c.startswith("__UNIQUE_") else c for c in best_tdm_countries
                ]
                candidates.append(
                    TriggeredCombo(
                        family=fam,
                        code="tour_du_monde",
                        display_name=name,
                        multi_add=mult,
                        surcharges_used=best_tdm_surch,
                        room_numbers=all_active_rooms,
                        detail=f"5 pays distincts ({', '.join(readable)})",
                    )
                )

    # --- 2. FAMILLE PROGRAMME ---
    # 2a & 2b. Quinte de genre (5) & Trio de genre (3)
    slot_genres: dict[int, set[str]] = {
        s.room_number: {normalize_genre(g) for g in s.genres if g} for s in active
    }
    candidate_genres: set[str] = set()
    for gset in slot_genres.values():
        candidate_genres.update(gset)
    candidate_genres.add("HOR")

    best_quinte: TriggeredCombo | None = None
    best_trio: TriggeredCombo | None = None
    for genre in sorted(candidate_genres):
        nat_rooms = [s.room_number for s in active if genre in slot_genres[s.room_number]]
        surch_rooms = [
            s.room_number
            for s in active
            if genre not in slot_genres[s.room_number]
            and ((genre == "HOR" and _has_code(s.room_number, "frisson")) or _has_wildcard(s.room_number))
        ]
        # Quinte requires 5 total with <= max_surch surcharges
        if len(active) == 5 and len(nat_rooms) + min(len(surch_rooms), max_surch) >= 5:
            needed = max(0, 5 - len(nat_rooms))
            fam, name, mult = _combo_meta("quinte_de_genre")
            cand = TriggeredCombo(
                family=fam,
                code="quinte_de_genre",
                display_name=name,
                multi_add=mult,
                surcharges_used=needed,
                room_numbers=all_active_rooms,
                detail=f"5 films {genre}" + (f" ({needed} surcharge{'s' if needed > 1 else ''})" if needed else ""),
            )
            if best_quinte is None or cand.surcharges_used < best_quinte.surcharges_used:
                best_quinte = cand
        # Trio requires 3 total with <= max_surch surcharges
        if len(nat_rooms) + min(len(surch_rooms), max_surch) >= 3:
            needed = max(0, 3 - len(nat_rooms))
            used_rooms = nat_rooms[:3] + surch_rooms[:needed]
            fam, name, mult = _combo_meta("trio_de_genre")
            cand = TriggeredCombo(
                family=fam,
                code="trio_de_genre",
                display_name=name,
                multi_add=mult,
                surcharges_used=needed,
                room_numbers=sorted(used_rooms),
                detail=f"3+ films {genre}" + (f" ({needed} surcharge{'s' if needed > 1 else ''})" if needed else ""),
            )
            if best_trio is None or cand.surcharges_used < best_trio.surcharges_used:
                best_trio = cand

    if best_quinte is not None:
        candidates.append(best_quinte)
    if best_trio is not None:
        candidates.append(best_trio)

    # 2c. Circuit Indé (5 active films with release_copies < 300)
    if len(active) == 5:
        nat_indie = [
            s.room_number
            for s in active
            if s.release_copies is not None and s.release_copies < art_essai_max
        ]
        surch_indie = [
            s.room_number
            for s in active
            if not (s.release_copies is not None and s.release_copies < art_essai_max)
            and (_has_code(s.room_number, "label_art_essai") or _has_wildcard(s.room_number))
        ]
        used_indie = len(surch_indie)
        if len(nat_indie) + min(used_indie, max_surch) >= 5:
            fam, name, mult = _combo_meta("circuit_inde")
            candidates.append(
                TriggeredCombo(
                    family=fam,
                    code="circuit_inde",
                    display_name=name,
                    multi_add=mult,
                    surcharges_used=used_indie,
                    room_numbers=all_active_rooms,
                    detail=f"5 films < {art_essai_max} copies"
                    + (f" ({used_indie} surcharge{'s' if used_indie > 1 else ''})" if used_indie else ""),
                )
            )

    # 2d. Marathon (cumulated runtime >= 660 min; director_cut / carte_blanche add +45 min, max 2 surcharges)
    base_minutes = sum(int(s.runtime_minutes or 0) for s in active)
    runtime_surcharge_count = sum(
        1 for s in active if _has_code(s.room_number, "director_cut") or _has_wildcard(s.room_number)
    )
    if base_minutes >= marathon_min:
        fam, name, mult = _combo_meta("marathon")
        candidates.append(
            TriggeredCombo(
                family=fam,
                code="marathon",
                display_name=name,
                multi_add=mult,
                surcharges_used=0,
                room_numbers=all_active_rooms,
                detail=f"{base_minutes} min cumulées (≥ {marathon_min} min)",
            )
        )
    else:
        for used_dc in range(1, min(runtime_surcharge_count, max_surch) + 1):
            total_min = base_minutes + used_dc * director_cut_mins
            if total_min >= marathon_min:
                fam, name, mult = _combo_meta("marathon")
                candidates.append(
                    TriggeredCombo(
                        family=fam,
                        code="marathon",
                        display_name=name,
                        multi_add=mult,
                        surcharges_used=used_dc,
                        room_numbers=all_active_rooms,
                        detail=f"{total_min} min cumulées (+{used_dc * director_cut_mins} min surcharge)",
                    )
                )
                break

    # --- 3. FAMILLE CALENDRIER ---
    # 3a. Les Increvables (>= 3 films in week >= 4)
    nat_inc = [s.room_number for s in active if int(s.week_number or 0) >= increvables_min_week]
    surch_inc = [
        s.room_number
        for s in active
        if int(s.week_number or 0) < increvables_min_week and _has_wildcard(s.room_number)
    ]
    if len(nat_inc) + min(len(surch_inc), max_surch) >= increvables_min_films:
        needed = max(0, increvables_min_films - len(nat_inc))
        used_rooms = sorted(nat_inc + surch_inc[:needed])
        fam, name, mult = _combo_meta("les_increvables")
        candidates.append(
            TriggeredCombo(
                family=fam,
                code="les_increvables",
                display_name=name,
                multi_add=mult,
                surcharges_used=needed,
                room_numbers=used_rooms,
                detail=f"{len(used_rooms)} films en S{increvables_min_week}+",
            )
        )

    # --- 4. FAMILLE LIEN ---
    # 4a. Cycle Acteur (same actor in top 3 billed cast of 2 films -> +0.6, or 3+ films -> +1.0)
    slot_actors: dict[int, dict[str, str]] = {}
    all_actor_labels: dict[str, str] = {}
    for s in active:
        amap: dict[str, str] = {}
        for a in list(s.cast)[:3]:
            norm = normalize_person(a)
            if norm:
                amap[norm] = a.strip()
                all_actor_labels.setdefault(norm, a.strip())
        slot_actors[s.room_number] = amap
        for st in slot_stickers[s.room_number]:
            if st.code == "marquee_cameo" and st.actor_name:
                norm = normalize_person(st.actor_name)
                if norm:
                    all_actor_labels.setdefault(norm, st.actor_name.strip())

    best_actor_combo: TriggeredCombo | None = None
    for norm_actor, display_actor in sorted(all_actor_labels.items()):
        nat_rooms = [s.room_number for s in active if norm_actor in slot_actors[s.room_number]]
        surch_rooms = [
            s.room_number
            for s in active
            if norm_actor not in slot_actors[s.room_number]
            and (
                any(
                    st.code == "marquee_cameo" and normalize_person(st.actor_name) == norm_actor
                    for st in slot_stickers[s.room_number]
                )
                or _has_wildcard(s.room_number)
            )
        ]
        total_match = len(nat_rooms) + min(len(surch_rooms), max_surch)
        if total_match >= 3:
            needed = max(0, 3 - len(nat_rooms))
            used_rooms = sorted(nat_rooms + surch_rooms[:needed])
            fam, name, mult = _combo_meta("cycle_acteur_3")
            cand = TriggeredCombo(
                family=fam,
                code="cycle_acteur_3",
                display_name=name,
                multi_add=mult,
                surcharges_used=needed,
                room_numbers=used_rooms,
                detail=f"{display_actor} (3+ films)",
            )
            if (
                best_actor_combo is None
                or cand.multi_add > best_actor_combo.multi_add
                or (
                    cand.multi_add == best_actor_combo.multi_add
                    and cand.surcharges_used < best_actor_combo.surcharges_used
                )
            ):
                best_actor_combo = cand
        elif total_match >= 2:
            needed = max(0, 2 - len(nat_rooms))
            used_rooms = sorted(nat_rooms + surch_rooms[:needed])
            fam, name, mult = _combo_meta("cycle_acteur_2")
            cand = TriggeredCombo(
                family=fam,
                code="cycle_acteur_2",
                display_name=name,
                multi_add=mult,
                surcharges_used=needed,
                room_numbers=used_rooms,
                detail=f"{display_actor} (2 films)",
            )
            if (
                best_actor_combo is None
                or cand.multi_add > best_actor_combo.multi_add
                or (
                    cand.multi_add == best_actor_combo.multi_add
                    and cand.surcharges_used < best_actor_combo.surcharges_used
                )
            ):
                best_actor_combo = cand

    if best_actor_combo is not None:
        candidates.append(best_actor_combo)

    # 4b. Double Réal (same director on >= 2 active films)
    slot_directors: dict[int, dict[str, str]] = {}
    all_dir_labels: dict[str, str] = {}
    for s in active:
        dmap: dict[str, str] = {}
        for d in s.directors:
            norm = normalize_person(d)
            if norm:
                dmap[norm] = d.strip()
                all_dir_labels.setdefault(norm, d.strip())
        slot_directors[s.room_number] = dmap
        for st in slot_stickers[s.room_number]:
            if st.code == "cyanotype_auteur" and st.director_name:
                norm = normalize_person(st.director_name)
                if norm:
                    all_dir_labels.setdefault(norm, st.director_name.strip())

    best_dir_combo: TriggeredCombo | None = None
    for norm_dir, display_dir in sorted(all_dir_labels.items()):
        nat_rooms = [s.room_number for s in active if norm_dir in slot_directors[s.room_number]]
        surch_rooms = [
            s.room_number
            for s in active
            if norm_dir not in slot_directors[s.room_number]
            and (
                any(
                    st.code == "cyanotype_auteur" and normalize_person(st.director_name) == norm_dir
                    for st in slot_stickers[s.room_number]
                )
                or _has_wildcard(s.room_number)
            )
        ]
        if len(nat_rooms) + min(len(surch_rooms), max_surch) >= 2:
            needed = max(0, 2 - len(nat_rooms))
            used_rooms = sorted(nat_rooms + surch_rooms[:needed])
            fam, name, mult = _combo_meta("double_real")
            cand = TriggeredCombo(
                family=fam,
                code="double_real",
                display_name=name,
                multi_add=mult,
                surcharges_used=needed,
                room_numbers=used_rooms,
                detail=f"{display_dir} (2+ films)",
            )
            if best_dir_combo is None or cand.surcharges_used < best_dir_combo.surcharges_used:
                best_dir_combo = cand

    if best_dir_combo is not None:
        candidates.append(best_dir_combo)

    # Keep strictly 1 best combo per family (highest multi_add, tie-break fewer surcharges, then code)
    best_by_family: dict[str, TriggeredCombo] = {}
    for cand in candidates:
        prev = best_by_family.get(cand.family)
        if prev is None or (cand.multi_add, -cand.surcharges_used, cand.code) > (
            prev.multi_add,
            -prev.surcharges_used,
            prev.code,
        ):
            best_by_family[cand.family] = cand

    family_order = {"origine": 0, "programme": 1, "calendrier": 2, "lien": 3}
    return sorted(best_by_family.values(), key=lambda c: family_order.get(c.family, 99))


def _evaluate_single_sticker(
    st: StickerInput,
    slot: SlotSnapshotInput,
    *,
    metric: str,
    weekly_metric_cfg: dict[str, Any],
    sticker_params_map: dict[str, dict[str, Any]],
    copied_from_room: int | None = None,
    as_llama: bool = False,
) -> tuple[StickerEvaluation, int | None]:
    """Evaluate one bonus sticker on `slot`.

    Returns `(StickerEvaluation, immunite_top20_floor_or_None)`.
    """
    code = st.code
    params = sticker_params_map.get(code) or DEFAULT_STICKER_EFFECT_PARAMS.get(code, {})
    meta = STICKER_METADATA_BY_CODE.get(code, {})
    family = "joker" if as_llama else str(meta.get("family") or "acquis")
    display_code = "llama" if as_llama else code
    display_name = STICKER_NAMES.get("llama", "Lama copieur") if as_llama else STICKER_NAMES.get(code, code)

    w = slot.weekly
    eff_critic = w.critic_score if w.critic_score is not None else slot.critic_score
    eff_rank = w.rank
    immunite_floor: int | None = None

    def _mk(
        triggered: bool,
        multi_add: float = 0.0,
        multi_times: float = 1.0,
        chips_add: int = 0,
        reason: str = "",
    ) -> tuple[StickerEvaluation, int | None]:
        return (
            StickerEvaluation(
                code=display_code,
                name=display_name,
                family=family,
                triggered=triggered,
                multi_add=multi_add,
                multi_times=multi_times,
                chips_add=chips_add,
                reason=reason,
                copied_from_room=copied_from_room if as_llama else None,
                copied_code=code if as_llama else None,
                copied_name=STICKER_NAMES.get(code, code) if as_llama else None,
            ),
            immunite_floor,
        )

    # --- Acquis ---
    if code == "ticket_stub":
        val = float(params.get("multi_add", 0.1))
        return _mk(True, multi_add=val, reason=f"Acquis : +{val:g} multi")

    if code == "immunite_cut":
        val = float(params.get("multi_add", 0.3))
        immunite_floor = int(params.get("min_top20_chips", 50))
        return _mk(
            True,
            multi_add=val,
            reason=f"Acquis : +{val:g} multi + plancher Top 20 du box-office (+{immunite_floor} jetons)",
        )

    if code == "copie_zero":
        mult = float(params.get("multi_times", 1.5))
        return _mk(True, multi_times=mult, reason=f"Acquis : ×{mult:g} multi")

    # --- Joker ---
    if code == "carte_blanche":
        mult = float(params.get("multi_times", 1.5))
        return _mk(True, multi_times=mult, reason=f"Joker : tous traits + ×{mult:g} multi")

    # --- Surcharges (their multi impact passes through combos) ---
    if code in (
        "visa_cnc",
        "version_us",
        "frisson",
        "director_cut",
        "passeport",
        "marquee_cameo",
        "label_art_essai",
        "cyanotype_auteur",
    ):
        extra = ""
        if code == "marquee_cameo" and st.actor_name:
            extra = f" ({st.actor_name})"
        elif code == "cyanotype_auteur" and st.director_name:
            extra = f" ({st.director_name})"
        return _mk(True, reason=f"Surcharge active{extra}")

    # --- Paris (Conditionnels) ---
    if code == "premiere_seance":
        target_wk = int(params.get("target_week", 1))
        val = float(params.get("multi_add", 0.2))
        ok = int(slot.week_number or 0) == target_wk
        return _mk(
            ok,
            multi_add=val if ok else 0.0,
            reason=f"Semaine S{slot.week_number} (cible S{target_wk})",
        )

    if code == "prime_time":
        val = float(params.get("multi_add", 0.2))
        salles = w.salles
        if salles is None or salles <= 0:
            return _mk(False, reason="0 salle saisie (condition non remplie)")
        if metric == "seances":
            thr = float(params.get("seances_per_salle_day_min", 4.5))
            if w.seances is None:
                return _mk(False, reason="Séances absentes")
            rate = w.seances / (salles * 7.0)
            ok = rate >= thr
            return _mk(
                ok,
                multi_add=val if ok else 0.0,
                reason=f"{rate:.2f} séances/salle/j (seuil ≥ {thr:g})",
            )
        thr_e = float(params.get("entrees_per_salle_min", 800))
        if w.entrees is None:
            return _mk(False, reason="Entrées absentes")
        per_salle = w.entrees / salles
        ok = per_salle >= thr_e
        return _mk(
            ok,
            multi_add=val if ok else 0.0,
            reason=f"{int(round(per_salle))} entrées/salle (seuil ≥ {int(thr_e)})",
        )

    if code == "prolongation":
        val = float(params.get("multi_add", 0.3))
        if metric == "seances":
            if w.seances is None or w.prev_seances is None:
                return _mk(False, reason="Pas de séances S-1 pour comparer")
            ok = w.seances > w.prev_seances
            return _mk(
                ok,
                multi_add=val if ok else 0.0,
                reason=f"Séances S ({w.seances}) vs S-1 ({w.prev_seances})",
            )
        if w.entrees is None or w.prev_entrees is None:
            return _mk(False, reason="Pas d'entrées S-1 pour comparer")
        ok = w.entrees > w.prev_entrees
        return _mk(
            ok,
            multi_add=val if ok else 0.0,
            reason=f"Entrées S ({w.entrees}) vs S-1 ({w.prev_entrees})",
        )

    if code == "sceau_critique":
        val = float(params.get("multi_add", 0.3))
        thr = int(params.get("min_critic_score", 75))
        if eff_critic is None:
            return _mk(False, reason="Score Critique absent")
        ok = eff_critic >= thr
        return _mk(
            ok,
            multi_add=val if ok else 0.0,
            reason=f"Score Critique {eff_critic}/100 (seuil ≥ {thr})",
        )

    if code == "echo":
        pct = float(params.get("prev_week_chips_pct", 20))
        if int(slot.week_number or 0) <= 1:
            return _mk(False, reason="Sans effet en S1")
        prev_metric_val = w.prev_seances if metric == "seances" else w.prev_entrees
        # Arbitrage Thibaut 16/12/2026: a film already in theaters in S-1 (week_number >= 2)
        # without an explicit published row receives 20% of the 60-chip floor (+12 jetons).
        prev_chips = compute_metric_chips(
            prev_metric_val, metric=metric, weekly_metric_cfg=weekly_metric_cfg
        ) + compute_top20_chips(w.prev_rank, weekly_metric_cfg=weekly_metric_cfg)
        bonus_chips = int(round(prev_chips * pct / 100.0))
        floor_note = (
            " · plancher hors classement"
            if (prev_metric_val is None and w.prev_rank is None)
            else ""
        )
        return _mk(
            bonus_chips > 0,
            chips_add=bonus_chips,
            reason=f"+{bonus_chips} jetons ({int(pct)} % des {prev_chips} jetons S-1{floor_note})",
        )

    if code == "increvable":
        wk = int(slot.week_number or 0)
        m34 = float(params.get("week_3_4_multi_add", 0.3))
        m5 = float(params.get("week_5_plus_multi_add", 0.5))
        if wk >= 5:
            return _mk(True, multi_add=m5, reason=f"Semaine S{wk} (≥ S5 : +{m5:g})")
        if wk in (3, 4):
            return _mk(True, multi_add=m34, reason=f"Semaine S{wk} (S3–S4 : +{m34:g})")
        return _mk(False, reason=f"Semaine S{wk} (< S3)")

    if code == "plaisir_coupable":
        val = float(params.get("multi_add", 0.5))
        mx = int(params.get("max_critic_score", 50))
        top_n = int(params.get("top_rank_max", 20))
        if eff_critic is None or eff_rank is None:
            return _mk(False, reason="Score Critique ou rang absent")
        ok = eff_critic < mx and 1 <= eff_rank <= top_n
        return _mk(
            ok,
            multi_add=val if ok else 0.0,
            reason=f"Score Critique {eff_critic}/100 (< {mx}) · Rang #{eff_rank} (Top {top_n} du box-office)",
        )

    if code == "outsider":
        val = float(params.get("multi_add", 0.5))
        eligible = {str(r).lower() for r in params.get("eligible_pull_rarities", ["common", "uncommon"])}
        top_n = int(params.get("top_rank_max", 20))
        pull_rar = str(slot.rarity_at_pull or "common").lower()
        ok = pull_rar in eligible and eff_rank is not None and 1 <= eff_rank <= top_n
        return _mk(
            ok,
            multi_add=val if ok else 0.0,
            reason=f"Tirée {pull_rar} · Rang {f'#{eff_rank}' if eff_rank else 'hors Top 20 du box-office'}",
        )

    return _mk(False, reason=f"Sticker inconnu ({code})")


def _score_with_llama_assignment(
    slots: list[SlotSnapshotInput],
    *,
    llama_assignment: dict[int, tuple[int, StickerInput]],
    metric: str,
    config_version: str,
    weekly_metric_cfg: dict[str, Any],
    combos_cfg: dict[str, Any],
    sticker_params_map: dict[str, dict[str, Any]],
) -> LineupScoreResult:
    extra_for_combos = {room: st for room, (_src_room, st) in llama_assignment.items()}
    triggered_combos = evaluate_combos(
        slots,
        extra_stickers_by_room=extra_for_combos,
        combos_cfg=combos_cfg,
        sticker_params_map=sticker_params_map,
    )
    combo_multi_add = sum(c.multi_add for c in triggered_combos)

    total_chips = 0
    case_multi_add = 0.0
    sticker_multi_add = 0.0
    times_multi = 1.0
    slot_breakdowns: list[SlotScoreBreakdown] = []

    for slot in sorted(slots, key=lambda s: s.room_number):
        if slot.is_dead:
            reason = (
                "Sortie reportée (slot inactif)"
                if str(slot.film_status).upper() == FilmStatus.POSTPONED.value
                else "Film archivé (slot inactif)"
            )
            slot_breakdowns.append(
                SlotScoreBreakdown(
                    room_number=slot.room_number,
                    film_id=slot.film_id,
                    video_id=slot.video_id,
                    title=slot.title,
                    poster_path=slot.poster_path,
                    film_status=slot.film_status,
                    is_dead=True,
                    dead_reason=reason,
                    current_rarity=slot.current_rarity,
                    rarity_at_pull=slot.rarity_at_pull,
                    week_number=slot.week_number,
                    metric_value=None,
                    salles=None,
                    rank=None,
                    critic_score=slot.critic_score,
                    metric_chips=0,
                    top20_chips=0,
                    immunite_floor_applied=False,
                    echo_chips=0,
                    slot_total_chips=0,
                    case_finish_code=slot.case_finish_code,
                    case_tier=slot.case_tier,
                    case_display_name=slot.case_display_name,
                    case_multi_add=0.0,
                    case_multi_times=1.0,
                    stickers=[],
                )
            )
            continue

        metric_val = slot.weekly.seances if metric == "seances" else slot.weekly.entrees
        m_chips = compute_metric_chips(
            metric_val, metric=metric, weekly_metric_cfg=weekly_metric_cfg
        )
        raw_t20 = compute_top20_chips(slot.weekly.rank, weekly_metric_cfg=weekly_metric_cfg)
        best_immunite_floor: int | None = None
        echo_chips = 0

        # Case tier contribution
        c_add = float(slot.case_multi_add or 0.0)
        c_times = float(slot.case_multi_times or 1.0)
        case_multi_add += c_add
        times_multi *= c_times

        # Bonus stickers evaluation
        st_evals: list[StickerEvaluation] = []
        bonus_stickers = _bonus_stickers_for_slot(slot)
        for st in bonus_stickers:
            if st.code == "llama":
                if slot.room_number in llama_assignment:
                    src_room, copied_st = llama_assignment[slot.room_number]
                    ev, imm_floor = _evaluate_single_sticker(
                        copied_st,
                        slot,
                        metric=metric,
                        weekly_metric_cfg=weekly_metric_cfg,
                        sticker_params_map=sticker_params_map,
                        copied_from_room=src_room,
                        as_llama=True,
                    )
                    st_evals.append(ev)
                    sticker_multi_add += ev.multi_add
                    times_multi *= ev.multi_times
                    echo_chips += ev.chips_add
                    if imm_floor is not None:
                        best_immunite_floor = max(best_immunite_floor or 0, imm_floor)
                else:
                    st_evals.append(
                        StickerEvaluation(
                            code="llama",
                            name=STICKER_NAMES.get("llama", "Lama copieur"),
                            family="joker",
                            triggered=False,
                            reason="Aucun sticker éligible sur les autres films de ta programmation",
                        )
                    )
                continue

            ev, imm_floor = _evaluate_single_sticker(
                st,
                slot,
                metric=metric,
                weekly_metric_cfg=weekly_metric_cfg,
                sticker_params_map=sticker_params_map,
            )
            st_evals.append(ev)
            sticker_multi_add += ev.multi_add
            times_multi *= ev.multi_times
            echo_chips += ev.chips_add
            if imm_floor is not None:
                best_immunite_floor = max(best_immunite_floor or 0, imm_floor)

        final_t20 = raw_t20
        imm_applied = False
        if best_immunite_floor is not None and best_immunite_floor > final_t20:
            final_t20 = best_immunite_floor
            imm_applied = True

        slot_chips = m_chips + final_t20 + echo_chips
        total_chips += slot_chips

        slot_breakdowns.append(
            SlotScoreBreakdown(
                room_number=slot.room_number,
                film_id=slot.film_id,
                video_id=slot.video_id,
                title=slot.title,
                poster_path=slot.poster_path,
                film_status=slot.film_status,
                is_dead=False,
                dead_reason=None,
                current_rarity=slot.current_rarity,
                rarity_at_pull=slot.rarity_at_pull,
                week_number=slot.week_number,
                metric_value=metric_val,
                salles=slot.weekly.salles,
                rank=slot.weekly.rank,
                critic_score=slot.weekly.critic_score
                if slot.weekly.critic_score is not None
                else slot.critic_score,
                metric_chips=m_chips,
                top20_chips=final_t20,
                immunite_floor_applied=imm_applied,
                echo_chips=echo_chips,
                slot_total_chips=slot_chips,
                case_finish_code=slot.case_finish_code,
                case_tier=slot.case_tier,
                case_display_name=slot.case_display_name,
                case_multi_add=c_add,
                case_multi_times=c_times,
                stickers=st_evals,
            )
        )

    base_multi = 1.0 + combo_multi_add + case_multi_add + sticker_multi_add
    total_multi = base_multi * times_multi
    final_score = int(round(total_chips * total_multi))

    return LineupScoreResult(
        metric_used=metric,
        config_version=config_version,
        total_chips=total_chips,
        combo_multi_add=combo_multi_add,
        case_multi_add=case_multi_add,
        sticker_multi_add=sticker_multi_add,
        base_multi=base_multi,
        times_multi=times_multi,
        total_multi=total_multi,
        final_score=final_score,
        combos=triggered_combos,
        slots=slot_breakdowns,
    )


def score_lineup(
    slots: list[SlotSnapshotInput],
    *,
    weekly_metric_cfg: dict[str, Any] | None = None,
    combos_cfg: dict[str, Any] | None = None,
    sticker_params_map: dict[str, dict[str, Any]] | None = None,
    metric_override: str | None = None,
    config_version: str = "v1",
) -> LineupScoreResult:
    """Compute the full deterministic Balatro score for a Top 5, resolving `llama` optimally."""
    wm_cfg = weekly_metric_cfg or DEFAULT_GAME_CONFIGS["weekly_metric"]
    cb_cfg = combos_cfg or DEFAULT_GAME_CONFIGS["combos"]
    st_params = sticker_params_map or DEFAULT_STICKER_EFFECT_PARAMS
    metric = (metric_override or wm_cfg.get("metric") or "entrees").strip().lower()
    if metric not in ("entrees", "seances"):
        metric = "entrees"

    active_slots = [s for s in slots if not s.is_dead]

    # Identify active rooms carrying `llama`
    llama_rooms: list[int] = [
        s.room_number
        for s in sorted(active_slots, key=lambda x: x.room_number)
        if any(st.code == "llama" for st in _bonus_stickers_for_slot(s))
    ]

    if not llama_rooms:
        return _score_with_llama_assignment(
            slots,
            llama_assignment={},
            metric=metric,
            config_version=config_version,
            weekly_metric_cfg=wm_cfg,
            combos_cfg=cb_cfg,
            sticker_params_map=st_params,
        )

    # For each llama room, collect eligible stickers on the OTHER active slots
    # (never another `llama`, never `carte_blanche`, never decorative)
    options_per_llama: list[list[tuple[int, StickerInput] | None]] = []
    for l_room in llama_rooms:
        cands: list[tuple[int, StickerInput] | None] = []
        for other in sorted(active_slots, key=lambda x: x.room_number):
            if other.room_number == l_room:
                continue
            for st in _bonus_stickers_for_slot(other):
                if st.code in ("llama", "carte_blanche"):
                    continue
                cands.append((other.room_number, st))
        if not cands:
            cands.append(None)
        options_per_llama.append(cands)

    best_result: LineupScoreResult | None = None
    for combo_choice in itertools.product(*options_per_llama):
        assignment: dict[int, tuple[int, StickerInput]] = {}
        for l_room, choice in zip(llama_rooms, combo_choice):
            if choice is not None:
                assignment[l_room] = choice
        res = _score_with_llama_assignment(
            slots,
            llama_assignment=assignment,
            metric=metric,
            config_version=config_version,
            weekly_metric_cfg=wm_cfg,
            combos_cfg=cb_cfg,
            sticker_params_map=st_params,
        )
        if best_result is None or (res.final_score, res.total_multi, res.total_chips) > (
            best_result.final_score,
            best_result.total_multi,
            best_result.total_chips,
        ):
            best_result = res

    assert best_result is not None
    return best_result


def evaluate_combo_progress(
    slots: list[SlotSnapshotInput],
    *,
    combos_cfg: dict[str, Any] | None = None,
    sticker_params_map: dict[str, dict[str, Any]] | None = None,
    triggered_combos: list[TriggeredCombo] | None = None,
) -> list[dict[str, Any]]:
    """Compute Balatro-style live progress gauges for all 10 combos on 0..5 draft slots."""
    cfg = combos_cfg or DEFAULT_GAME_CONFIGS["combos"]
    items_cfg = cfg.get("items") or DEFAULT_GAME_CONFIGS["combos"]["items"]
    max_surch = int(cfg.get("max_surcharges_per_combo", 2))
    indie_max = int(cfg.get("indie_max_release_copies", 300))
    marathon_min = int(cfg.get("marathon_min_minutes", 660))
    increvables_min_week = int(cfg.get("increvables_min_week", 4))
    increvables_min_films = int(cfg.get("increvables_min_films", 3))

    st_params = sticker_params_map or DEFAULT_STICKER_EFFECT_PARAMS
    director_cut_mins = int(
        (st_params.get("director_cut") or DEFAULT_STICKER_EFFECT_PARAMS["director_cut"]).get(
            "add_minutes", 45
        )
    )
    art_essai_max = int(
        (st_params.get("label_art_essai") or DEFAULT_STICKER_EFFECT_PARAMS["label_art_essai"]).get(
            "max_release_copies", indie_max
        )
    )

    active = [s for s in slots if not s.is_dead]
    triggered_list = (
        triggered_combos
        if triggered_combos is not None
        else evaluate_combos(slots, combos_cfg=cfg, sticker_params_map=st_params)
    )
    triggered_by_code = {c.code: c for c in triggered_list}

    slot_stickers: dict[int, list[StickerInput]] = {
        s.room_number: _effective_surcharge_codes(_bonus_stickers_for_slot(s))
        for s in active
    }

    def _has_code(room: int, code: str) -> bool:
        return any(st.code == code for st in slot_stickers.get(room, ()))

    def _has_wildcard(room: int) -> bool:
        return _has_code(room, "carte_blanche")

    def _combo_meta(code: str) -> tuple[str, str, float]:
        entry = items_cfg.get(code) or DEFAULT_GAME_CONFIGS["combos"]["items"][code]
        return (
            str(entry["family"]),
            str(entry["display_name"]),
            float(entry["multi_add"]),
        )

    def _mk(
        *,
        code: str,
        current: int,
        target: int,
        unit: str,
        label: str,
        matching_rooms: list[int],
        surcharges_used: int = 0,
        triggered_override: TriggeredCombo | None = None,
    ) -> dict[str, Any]:
        fam, name, mult = _combo_meta(code if code != "cycle_acteur" else "cycle_acteur_2")
        trig = triggered_override or triggered_by_code.get(code)
        is_trig = trig is not None
        if trig is not None:
            mult = trig.multi_add
            name = trig.display_name
            matching_rooms = list(trig.room_numbers)
            surcharges_used = trig.surcharges_used
        eff_current = max(current, target) if is_trig else min(current, target)
        pct = 100 if is_trig else (min(99, int(round(100.0 * eff_current / target))) if target > 0 else 0)
        return {
            "code": code,
            "family": fam,
            "display_name": name,
            "multi_add": round(mult, 4),
            "triggered": is_trig,
            "current": int(current),
            "target": int(target),
            "pct": pct,
            "unit": unit,
            "label": label,
            "matching_rooms": sorted(set(matching_rooms)),
            "surcharges_used": int(surcharges_used),
        }

    progress: list[dict[str, Any]] = []

    # 1a. Exception Culturelle (5/5 FR)
    nat_fr = [s.room_number for s in active if normalize_country(s.origin_country) == "FR"]
    surch_fr = [
        s.room_number
        for s in active
        if normalize_country(s.origin_country) != "FR"
        and (_has_code(s.room_number, "visa_cnc") or _has_wildcard(s.room_number))
    ]
    used_fr = min(len(surch_fr), max_surch)
    rooms_fr = sorted(nat_fr + surch_fr[:used_fr])
    progress.append(
        _mk(
            code="exception_culturelle",
            current=len(rooms_fr),
            target=5,
            unit="films",
            label=f"{len(rooms_fr)}/5 FR",
            matching_rooms=rooms_fr,
            surcharges_used=used_fr,
        )
    )

    # 1b. Tour du Monde (5 distinct countries)
    best_tdm_rooms: list[int] = []
    best_tdm_surch = 0
    seen_countries: set[str] = set()
    # Greedy exact count over active slots (natural first, then surcharges up to max_surch)
    for s in active:
        nc = normalize_country(s.origin_country)
        if nc and nc not in seen_countries:
            seen_countries.add(nc)
            best_tdm_rooms.append(s.room_number)
    rem_surch = max_surch
    for s in active:
        if s.room_number in best_tdm_rooms or rem_surch <= 0:
            continue
        nc = normalize_country(s.origin_country)
        if _has_code(s.room_number, "passeport") or _has_wildcard(s.room_number):
            best_tdm_rooms.append(s.room_number)
            best_tdm_surch += 1
            rem_surch -= 1
        elif _has_code(s.room_number, "visa_cnc") and "FR" not in seen_countries and nc != "FR":
            seen_countries.add("FR")
            best_tdm_rooms.append(s.room_number)
            best_tdm_surch += 1
            rem_surch -= 1
        elif _has_code(s.room_number, "version_us") and "US" not in seen_countries and nc != "US":
            seen_countries.add("US")
            best_tdm_rooms.append(s.room_number)
            best_tdm_surch += 1
            rem_surch -= 1
    progress.append(
        _mk(
            code="tour_du_monde",
            current=len(best_tdm_rooms),
            target=5,
            unit="pays",
            label=f"{len(best_tdm_rooms)}/5 pays",
            matching_rooms=best_tdm_rooms,
            surcharges_used=best_tdm_surch,
        )
    )

    # 1c. Nuit US (5/5 US)
    nat_us = [s.room_number for s in active if normalize_country(s.origin_country) == "US"]
    surch_us = [
        s.room_number
        for s in active
        if normalize_country(s.origin_country) != "US"
        and (_has_code(s.room_number, "version_us") or _has_wildcard(s.room_number))
    ]
    used_us = min(len(surch_us), max_surch)
    rooms_us = sorted(nat_us + surch_us[:used_us])
    progress.append(
        _mk(
            code="nuit_us",
            current=len(rooms_us),
            target=5,
            unit="films",
            label=f"{len(rooms_us)}/5 US",
            matching_rooms=rooms_us,
            surcharges_used=used_us,
        )
    )

    # 2a & 2b. Quinte & Trio de genre
    slot_genres: dict[int, set[str]] = {
        s.room_number: {normalize_genre(g) for g in s.genres if g} for s in active
    }
    cand_genres: set[str] = set()
    for gs in slot_genres.values():
        cand_genres.update(gs)
    if any(_has_code(s.room_number, "frisson") or _has_wildcard(s.room_number) for s in active):
        cand_genres.add("HOR")

    best_genre_label = "genre"
    best_genre_rooms: list[int] = []
    best_genre_surch = 0
    for g in sorted(cand_genres):
        nat_g = [s.room_number for s in active if g in slot_genres[s.room_number]]
        surch_g = [
            s.room_number
            for s in active
            if g not in slot_genres[s.room_number]
            and ((g == "HOR" and _has_code(s.room_number, "frisson")) or _has_wildcard(s.room_number))
        ]
        used_g = min(len(surch_g), max_surch)
        total_g = nat_g + surch_g[:used_g]
        if len(total_g) > len(best_genre_rooms) or (
            len(total_g) == len(best_genre_rooms) and used_g < best_genre_surch
        ):
            best_genre_rooms = total_g
            best_genre_surch = used_g
            best_genre_label = g

    progress.append(
        _mk(
            code="quinte_de_genre",
            current=len(best_genre_rooms),
            target=5,
            unit="films",
            label=f"{len(best_genre_rooms)}/5 {best_genre_label}",
            matching_rooms=best_genre_rooms,
            surcharges_used=best_genre_surch,
        )
    )
    progress.append(
        _mk(
            code="trio_de_genre",
            current=min(len(best_genre_rooms), 3),
            target=3,
            unit="films",
            label=f"{min(len(best_genre_rooms), 3)}/3 {best_genre_label}",
            matching_rooms=best_genre_rooms,
            surcharges_used=best_genre_surch,
        )
    )

    # 2c. Circuit Indé (5/5 < 300 copies)
    nat_ind = [
        s.room_number
        for s in active
        if s.release_copies is not None and s.release_copies < art_essai_max
    ]
    surch_ind = [
        s.room_number
        for s in active
        if not (s.release_copies is not None and s.release_copies < art_essai_max)
        and (_has_code(s.room_number, "label_art_essai") or _has_wildcard(s.room_number))
    ]
    used_ind = min(len(surch_ind), max_surch)
    rooms_ind = sorted(nat_ind + surch_ind[:used_ind])
    progress.append(
        _mk(
            code="circuit_inde",
            current=len(rooms_ind),
            target=5,
            unit="films",
            label=f"{len(rooms_ind)}/5 indé",
            matching_rooms=rooms_ind,
            surcharges_used=used_ind,
        )
    )

    # 2d. Marathon (cumulated runtime >= 660 min)
    base_min = sum(int(s.runtime_minutes or 0) for s in active)
    dc_rooms = [
        s.room_number
        for s in active
        if _has_code(s.room_number, "director_cut") or _has_wildcard(s.room_number)
    ]
    used_dc = min(len(dc_rooms), max_surch)
    total_min = base_min + used_dc * director_cut_mins
    progress.append(
        _mk(
            code="marathon",
            current=total_min,
            target=marathon_min,
            unit="min",
            label=f"{total_min}/{marathon_min} min",
            matching_rooms=[s.room_number for s in active if int(s.runtime_minutes or 0) > 0],
            surcharges_used=used_dc if base_min < marathon_min else 0,
        )
    )

    # 3a. Les Increvables (>= 3 films in S4+)
    nat_inc = [s.room_number for s in active if int(s.week_number or 0) >= increvables_min_week]
    surch_inc = [
        s.room_number
        for s in active
        if int(s.week_number or 0) < increvables_min_week and _has_wildcard(s.room_number)
    ]
    used_inc = min(len(surch_inc), max_surch)
    rooms_inc = sorted(nat_inc + surch_inc[:used_inc])
    progress.append(
        _mk(
            code="les_increvables",
            current=len(rooms_inc),
            target=increvables_min_films,
            unit="films",
            label=f"{len(rooms_inc)}/{increvables_min_films} S{increvables_min_week}+",
            matching_rooms=rooms_inc,
            surcharges_used=used_inc,
        )
    )

    # 4a. Cycle Acteur (2 or 3 films sharing an actor)
    slot_actors: dict[int, dict[str, str]] = {}
    all_actor_labels: dict[str, str] = {}
    for s in active:
        amap: dict[str, str] = {}
        for a in list(s.cast)[:3]:
            norm = normalize_person(a)
            if norm:
                amap[norm] = a.strip()
                all_actor_labels.setdefault(norm, a.strip())
        slot_actors[s.room_number] = amap
        for st in slot_stickers[s.room_number]:
            if st.code == "marquee_cameo" and st.actor_name:
                norm = normalize_person(st.actor_name)
                if norm:
                    all_actor_labels.setdefault(norm, st.actor_name.strip())

    best_actor_rooms: list[int] = []
    best_actor_name = ""
    best_actor_surch = 0
    for norm_a, disp_a in sorted(all_actor_labels.items()):
        nat_a = [s.room_number for s in active if norm_a in slot_actors[s.room_number]]
        surch_a = [
            s.room_number
            for s in active
            if norm_a not in slot_actors[s.room_number]
            and (
                any(
                    st.code == "marquee_cameo" and normalize_person(st.actor_name) == norm_a
                    for st in slot_stickers[s.room_number]
                )
                or _has_wildcard(s.room_number)
            )
        ]
        used_a = min(len(surch_a), max_surch)
        tot_a = nat_a + surch_a[:used_a]
        if len(tot_a) > len(best_actor_rooms) or (
            len(tot_a) == len(best_actor_rooms) and used_a < best_actor_surch
        ):
            best_actor_rooms = tot_a
            best_actor_name = disp_a
            best_actor_surch = used_a

    trig_actor = triggered_by_code.get("cycle_acteur_3") or triggered_by_code.get("cycle_acteur_2")
    actor_target = 3 if len(best_actor_rooms) >= 2 and trig_actor and trig_actor.code == "cycle_acteur_2" else (3 if len(best_actor_rooms) >= 3 else 2)
    actor_code = "cycle_acteur_3" if actor_target == 3 else "cycle_acteur_2"
    short_actor = best_actor_name.split()[-1] if best_actor_name else "acteur"
    progress.append(
        _mk(
            code=actor_code,
            current=len(best_actor_rooms),
            target=actor_target,
            unit="films",
            label=f"{len(best_actor_rooms)}/{actor_target} · {short_actor}",
            matching_rooms=best_actor_rooms,
            surcharges_used=best_actor_surch,
            triggered_override=trig_actor,
        )
    )

    # 4b. Double Réal (2+ films sharing a director)
    slot_dirs: dict[int, dict[str, str]] = {}
    all_dir_labels: dict[str, str] = {}
    for s in active:
        dmap: dict[str, str] = {}
        for d in s.directors:
            norm = normalize_person(d)
            if norm:
                dmap[norm] = d.strip()
                all_dir_labels.setdefault(norm, d.strip())
        slot_dirs[s.room_number] = dmap
        for st in slot_stickers[s.room_number]:
            if st.code == "cyanotype_auteur" and st.director_name:
                norm = normalize_person(st.director_name)
                if norm:
                    all_dir_labels.setdefault(norm, st.director_name.strip())

    best_dir_rooms: list[int] = []
    best_dir_name = ""
    best_dir_surch = 0
    for norm_d, disp_d in sorted(all_dir_labels.items()):
        nat_d = [s.room_number for s in active if norm_d in slot_dirs[s.room_number]]
        surch_d = [
            s.room_number
            for s in active
            if norm_d not in slot_dirs[s.room_number]
            and (
                any(
                    st.code == "cyanotype_auteur" and normalize_person(st.director_name) == norm_d
                    for st in slot_stickers[s.room_number]
                )
                or _has_wildcard(s.room_number)
            )
        ]
        used_d = min(len(surch_d), max_surch)
        tot_d = nat_d + surch_d[:used_d]
        if len(tot_d) > len(best_dir_rooms) or (
            len(tot_d) == len(best_dir_rooms) and used_d < best_dir_surch
        ):
            best_dir_rooms = tot_d
            best_dir_name = disp_d
            best_dir_surch = used_d

    short_dir = best_dir_name.split()[-1] if best_dir_name else "réal."
    progress.append(
        _mk(
            code="double_real",
            current=len(best_dir_rooms),
            target=2,
            unit="films",
            label=f"{len(best_dir_rooms)}/2 · {short_dir}",
            matching_rooms=best_dir_rooms,
            surcharges_used=best_dir_surch,
        )
    )

    progress.sort(
        key=lambda item: (
            0 if item["triggered"] else 1,
            -int(item["pct"]),
            -float(item["multi_add"]),
            item["code"],
        )
    )
    return progress


def evaluate_draft_preview(
    slots: list[SlotSnapshotInput],
    *,
    combos_cfg: dict[str, Any] | None = None,
    sticker_params_map: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Compute static known multi, triggered combos, Balatro combo progress gauges, and alerts (M§0.3).

    Never touches or returns chips, weekly stats, or score projections.
    """
    cb_cfg = combos_cfg or DEFAULT_GAME_CONFIGS["combos"]
    st_params = sticker_params_map or DEFAULT_STICKER_EFFECT_PARAMS

    triggered_combos = evaluate_combos(
        slots,
        combos_cfg=cb_cfg,
        sticker_params_map=st_params,
    )
    combo_progress = evaluate_combo_progress(
        slots,
        combos_cfg=cb_cfg,
        sticker_params_map=st_params,
        triggered_combos=triggered_combos,
    )
    combo_multi_add = sum(c.multi_add for c in triggered_combos)

    case_multi_add = 0.0
    static_sticker_multi_add = 0.0
    static_times_multi = 1.0
    pending_paris_count = 0
    has_llama = False
    alerts: list[dict[str, Any]] = []

    filled_rooms = {s.room_number for s in slots}
    if len(filled_rooms) < 5:
        missing = [r for r in range(1, 6) if r not in filled_rooms]
        alerts.append(
            {
                "code": "incomplete_top5",
                "severity": "info",
                "message": f"{len(filled_rooms)}/5 salles remplies (salles vides : {', '.join(str(r) for r in missing)}).",
                "rooms": missing,
            }
        )

    for slot in sorted(slots, key=lambda s: s.room_number):
        if slot.is_dead:
            alerts.append(
                {
                    "code": "postponed_film"
                    if str(slot.film_status).upper() == FilmStatus.POSTPONED.value
                    else "archived_film",
                    "severity": "warning",
                    "room_number": slot.room_number,
                    "film_id": slot.film_id,
                    "title": slot.title,
                    "message": (
                        f"Salle {slot.room_number} — « {slot.title} » est en statut "
                        f"{'SORTIE REPORTÉE' if str(slot.film_status).upper() == FilmStatus.POSTPONED.value else 'ARCHIVED'} "
                        "et ne marquera rien cette semaine."
                    ),
                }
            )
            continue

        case_multi_add += float(slot.case_multi_add or 0.0)
        static_times_multi *= float(slot.case_multi_times or 1.0)

        for st in _bonus_stickers_for_slot(slot):
            params = st_params.get(st.code) or DEFAULT_STICKER_EFFECT_PARAMS.get(st.code, {})
            meta = STICKER_METADATA_BY_CODE.get(st.code, {})
            fam = meta.get("family")
            if st.code == "ticket_stub":
                static_sticker_multi_add += float(params.get("multi_add", 0.1))
            elif st.code == "immunite_cut":
                static_sticker_multi_add += float(params.get("multi_add", 0.3))
            elif st.code == "copie_zero":
                static_times_multi *= float(params.get("multi_times", 1.5))
            elif st.code == "carte_blanche":
                static_times_multi *= float(params.get("multi_times", 1.5))
            elif st.code == "llama":
                has_llama = True
            elif fam == "pari":
                pending_paris_count += 1

    base_static_multi = 1.0 + combo_multi_add + case_multi_add + static_sticker_multi_add
    total_static_multi = base_static_multi * static_times_multi

    return {
        "filled_rooms_count": len(filled_rooms),
        "combos": [c.to_dict() for c in triggered_combos],
        "combo_progress": combo_progress,
        "combo_multi_add": round(combo_multi_add, 4),
        "case_multi_add": round(case_multi_add, 4),
        "static_sticker_multi_add": round(static_sticker_multi_add, 4),
        "static_base_multi": round(base_static_multi, 4),
        "static_times_multi": round(static_times_multi, 4),
        "static_total_multi": round(total_static_multi, 4),
        "pending_paris_count": pending_paris_count,
        "has_llama": has_llama,
        "alerts": alerts,
    }
