"""Lineup composition (Mon prochain Top 5 / Mon Top 5 en salle in 5 fixed rooms 1..5),
Sunday 20h00 atomic lock, exemplar freeze, auto-renewal & 20h01 fog lift (EPIC-04 E4-S2/S3).

Strict guarantees:
  - Zero suggestions, zero partial combos, zero "best add" sorting (M§0.3 #1).
  - Two Top 5s never mixed (`in_theaters` vs `next_draft`, M§0.3 #2).
  - Total API airtightness before Tape Report publication: zero weekly stats, zero chips,
    zero partial scores ever leaked in player lineup responses.
"""

from __future__ import annotations

import uuid
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKER_EFFECT_PARAMS,
    FilmStatus,
    HoloVariant,
    STICKER_METADATA_BY_CODE,
    TradeStatus,
)
from app.core.game_config import get_all_game_configs
from app.models.catalog import ShortCatalog, StickerDefinition
from app.models.film import AdminAuditLog, Film
from app.models.game import Trade, UserCard
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.social import MysteryTradeEntry, Notification
from app.models.user import User
from app.services.case_service import (
    CaseFinishSpec,
    CaseTierSpec,
    load_case_finishes,
    load_case_tiers,
)
from app.services.scoring_engine import (
    SlotSnapshotInput,
    StickerInput,
    evaluate_draft_preview,
)

PARIS_TZ = ZoneInfo("Europe/Paris")

# Offset in days from Wednesday (start of cinema week Wed..Tue) for current_week lock
_LOCK_OFFSET_FROM_WED: dict[str, int] = {
    "wednesday": 0,
    "thursday": 1,
    "friday": 2,
    "saturday": 3,
    "sunday": 4,
    "monday": 5,
    "tuesday": 6,
}

# Python weekday() (Mon=0..Sun=6) and JS getDay() (Sun=0..Sat=6)
_LOCK_PYTHON_WEEKDAY: dict[str, int] = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}
_LOCK_JS_WEEKDAY: dict[str, int] = {
    "sunday": 0,
    "monday": 1,
    "tuesday": 2,
    "wednesday": 3,
    "thursday": 4,
    "friday": 5,
    "saturday": 6,
}


def resolve_lock_schedule_params(schedule_cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    cfg = schedule_cfg or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    lock_day = str(cfg.get("lock_day_of_week") or "sunday").strip().lower()
    if lock_day not in _LOCK_OFFSET_FROM_WED:
        lock_day = "sunday"
    lock_target_mode = str(cfg.get("lock_target_mode") or "current_week").strip().lower()
    if lock_target_mode not in ("current_week", "next_week"):
        lock_target_mode = "current_week"
    return {
        "lock_day_of_week": lock_day,
        "lock_offset_from_wed": _LOCK_OFFSET_FROM_WED[lock_day],
        "lock_python_weekday": _LOCK_PYTHON_WEEKDAY[lock_day],
        "lock_js_weekday": _LOCK_JS_WEEKDAY[lock_day],
        "lock_target_mode": lock_target_mode,
        "lock_hour": int(cfg.get("lock_hour", 20)),
        "lock_minute": int(cfg.get("lock_minute", 0)),
        "fog_lift_minute": int(cfg.get("fog_lift_minute", 1)),
    }


def week_key_from_wednesday(wed: date) -> str:
    iso_year, iso_week, _ = wed.isocalendar()
    return f"{iso_year}-W{iso_week:02d}"


def wednesday_from_week_key(week_key: str) -> date:
    """Parse `YYYY-Www` and return the Wednesday (`weekday == 2`) of that ISO week."""
    try:
        year_s, wk_s = week_key.strip().upper().split("-W")
        # ISO weekday 3 is Wednesday (1=Mon, 2=Tue, 3=Wed)
        return date.fromisocalendar(int(year_s), int(wk_s), 3)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Format de semaine invalide '{week_key}' (attendu YYYY-Www, ex. 2026-W50).",
        ) from exc


def prev_cinema_week_key(week_key: str) -> tuple[str, date]:
    wed = wednesday_from_week_key(week_key)
    prev_wed = wed - timedelta(days=7)
    return week_key_from_wednesday(prev_wed), prev_wed


def compute_moment_du_jour(
    now: datetime | None = None,
    schedule_cfg: dict[str, Any] | None = None,
) -> str:
    """Compute `jour` (<17h), `soir` (17h-22h), or `nuit` (>=22h) from game_config (brief B3 rule 7)."""
    cfg = schedule_cfg or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    tz_name = str(cfg.get("timezone") or "Europe/Paris")
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = PARIS_TZ
    local_now = (now or datetime.now(timezone.utc)).astimezone(tz)
    mdj = cfg.get("moment_du_jour") or {}
    jour_end = int(mdj.get("jour_end_hour", 17))
    soir_end = int(mdj.get("soir_end_hour", 22))
    if local_now.hour < jour_end:
        return "jour"
    if local_now.hour < soir_end:
        return "soir"
    return "nuit"


def compute_cinema_week_schedule(
    now: datetime | None = None,
    schedule_cfg: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Compute current cinema week (Wed..Tue), active draft week, lock (default Sunday 20h00), and Wednesday 15h00 Tape Report target."""
    cfg = schedule_cfg or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    tz_name = str(cfg.get("timezone") or "Europe/Paris")
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = PARIS_TZ

    lock_params = resolve_lock_schedule_params(cfg)
    lock_hour = lock_params["lock_hour"]
    lock_minute = lock_params["lock_minute"]
    lock_offset = lock_params["lock_offset_from_wed"]
    lock_target_mode = lock_params["lock_target_mode"]
    tr_hour = int(cfg.get("tape_report_target_hour", 15))
    tr_minute = int(cfg.get("tape_report_target_minute", 0))

    ref_utc = now or datetime.now(timezone.utc)
    if ref_utc.tzinfo is None:
        ref_utc = ref_utc.replace(tzinfo=timezone.utc)
    now_local = ref_utc.astimezone(tz)
    today = now_local.date()

    # Current cinema week starts on the most recent Wednesday (weekday == 2)
    days_since_wed = (today.weekday() - 2) % 7
    current_wed = today - timedelta(days=days_since_wed)
    current_week_key = week_key_from_wednesday(current_wed)

    if lock_target_mode == "next_week":
        current_lock_date = current_wed + timedelta(days=lock_offset)
        current_lock_dt = datetime(
            current_lock_date.year,
            current_lock_date.month,
            current_lock_date.day,
            lock_hour,
            lock_minute,
            0,
            tzinfo=tz,
        )
        if now_local < current_lock_dt:
            draft_wed = current_wed + timedelta(days=7)
            next_lock_dt = current_lock_dt
            in_theaters_wed = current_wed
            is_current_week_locked = False
        else:
            draft_wed = current_wed + timedelta(days=14)
            next_lock_date = current_lock_date + timedelta(days=7)
            next_lock_dt = datetime(
                next_lock_date.year,
                next_lock_date.month,
                next_lock_date.day,
                lock_hour,
                lock_minute,
                0,
                tzinfo=tz,
            )
            in_theaters_wed = current_wed + timedelta(days=7)
            is_current_week_locked = True
    else:
        # Default "current_week": players compose for `current_wed` until Sunday 20h00 (before Monday BO estimates)
        current_lock_date = current_wed + timedelta(days=lock_offset)
        current_lock_dt = datetime(
            current_lock_date.year,
            current_lock_date.month,
            current_lock_date.day,
            lock_hour,
            lock_minute,
            0,
            tzinfo=tz,
        )
        if now_local < current_lock_dt:
            draft_wed = current_wed
            next_lock_dt = current_lock_dt
            in_theaters_wed = current_wed - timedelta(days=7)
            is_current_week_locked = False
        else:
            in_theaters_wed = current_wed
            draft_wed = current_wed + timedelta(days=7)
            next_lock_date = current_lock_date + timedelta(days=7)
            next_lock_dt = datetime(
                next_lock_date.year,
                next_lock_date.month,
                next_lock_date.day,
                lock_hour,
                lock_minute,
                0,
                tzinfo=tz,
            )
            is_current_week_locked = True

    # Tape Report target for `in_theaters_wed` (or current week when composing) is the Wednesday 7 days after its start
    tr_base_wed = in_theaters_wed if is_current_week_locked else current_wed
    tr_wed = tr_base_wed + timedelta(days=7)
    tr_dt = datetime(tr_wed.year, tr_wed.month, tr_wed.day, tr_hour, tr_minute, 0, tzinfo=tz)

    return {
        "current_week_key": current_week_key,
        "draft_week_key": week_key_from_wednesday(draft_wed),
        "draft_week_start_date": draft_wed,
        "in_theaters_week_key": week_key_from_wednesday(in_theaters_wed),
        "in_theaters_week_start_date": in_theaters_wed,
        "is_current_week_locked": is_current_week_locked,
        "next_lock_at": next_lock_dt.astimezone(timezone.utc),
        "tape_report_target_at": tr_dt.astimezone(timezone.utc),
        "moment_du_jour": compute_moment_du_jour(ref_utc, cfg),
        "lock_day_of_week": lock_params["lock_day_of_week"],
        "lock_hour": lock_hour,
        "lock_minute": lock_minute,
        "lock_target_mode": lock_target_mode,
    }


async def _load_sticker_params_map(session: AsyncSession) -> dict[str, dict[str, Any]]:
    rows = (await session.execute(select(StickerDefinition))).scalars().all()
    out = {k: dict(v) for k, v in DEFAULT_STICKER_EFFECT_PARAMS.items()}
    for row in rows:
        if isinstance(row.effect_params_json, dict) and row.effect_params_json:
            out[row.code] = dict(row.effect_params_json)
    return out


def _resolve_card_case(
    card: UserCard,
    tiers: dict[int, CaseTierSpec],
    finishes_by_code: dict[str, CaseFinishSpec],
) -> tuple[CaseFinishSpec, CaseTierSpec]:
    code = card.case_finish_code or card.holo_variant or HoloVariant.NONE.value
    fin = finishes_by_code.get(code) or finishes_by_code.get(HoloVariant.NONE.value)
    if fin is None:
        fin = CaseFinishSpec(
            code=HoloVariant.NONE.value,
            tier=0,
            display_name="Standard",
            visual_code="none",
            drop_rate=0.9145,
            is_active=True,
            is_default_for_tier=True,
        )
    tier_spec = tiers.get(fin.tier) or tiers.get(0)
    if tier_spec is None:
        tier_spec = CaseTierSpec(
            tier=0,
            code="standard",
            display_name="Standard",
            multi_add=0.0,
            multi_times=1.0,
            recycle_multiplier=1.0,
            drop_budget=0.9145,
        )
    return fin, tier_spec


def _extract_card_bonus_stickers(card: UserCard) -> list[dict[str, Any]]:
    """Extract normalized bonus stickers (excluding decorative) from `card_stickers` or `stickers_json`."""
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    rel_stickers = list(getattr(card, "card_stickers", None) or [])
    params_map = card.sticker_params_json if isinstance(card.sticker_params_json, dict) else {}

    if rel_stickers:
        for cs in sorted(rel_stickers, key=lambda x: x.slot_index):
            if cs.is_decorative or cs.sticker_code == "god_pull" or cs.sticker_code in seen:
                continue
            meta = STICKER_METADATA_BY_CODE.get(cs.sticker_code, {})
            if meta.get("collection") == "conditional":
                continue
            seen.add(cs.sticker_code)
            out.append(
                {
                    "code": cs.sticker_code,
                    "family": meta.get("family"),
                    "rarity": meta.get("rarity"),
                    "actor_name": cs.actor_name,
                    "director_name": cs.director_name,
                    "is_decorative": False,
                }
            )
    else:
        for st in card.stickers_json or []:
            if not isinstance(st, dict) or "id" not in st:
                continue
            code = str(st["id"])
            if code == "god_pull" or code in seen:
                continue
            meta = STICKER_METADATA_BY_CODE.get(code, {})
            if meta.get("collection") == "conditional":
                continue
            seen.add(code)
            p_info = params_map.get(code) if isinstance(params_map.get(code), dict) else {}
            actor_name = (
                st.get("actor_name")
                or p_info.get("actor_name")
                or (st.get("name") if code == "marquee_cameo" else None)
            )
            director_name = (
                st.get("director_name")
                or p_info.get("director_name")
                or (st.get("name") if code == "cyanotype_auteur" else None)
            )
            out.append(
                {
                    "code": code,
                    "family": meta.get("family"),
                    "rarity": meta.get("rarity"),
                    "actor_name": actor_name,
                    "director_name": director_name,
                    "is_decorative": False,
                }
            )
    return out


def compute_film_week_number_for_target_week(
    film: Film,
    target_week_start: date | None,
) -> int:
    """Compute a film's exploitation week (`S1`, `S2`, ...) during `target_week_start` (Wed..Tue).

    Ensures a film currently finishing `S1` on Tuesday 17h00 is frozen as `S2` when locking for
    tomorrow's Wednesday week (`target_week_start`), and an `UPCOMING` film releasing during
    `target_week_start` is frozen as `S1`.
    """
    eff_rel = film.effective_release_date or film.release_date
    if target_week_start is not None and eff_rel is not None:
        target_week_end = target_week_start + timedelta(days=6)
        if eff_rel > target_week_end:
            return 0
        if eff_rel >= target_week_start:
            return 1
        rel_days_since_wed = (eff_rel.weekday() - 2) % 7
        rel_wed = eff_rel - timedelta(days=rel_days_since_wed)
        return max(1, ((target_week_start - rel_wed).days // 7) + 1)

    eff_week = int(film.week_number or 0)
    if film.status == FilmStatus.UPCOMING.value and eff_week == 0:
        eff_week = 1
    return eff_week


def build_slot_snapshot(
    *,
    room_number: int,
    card: UserCard,
    film: Film | None,
    short: ShortCatalog | None,
    tiers: dict[int, CaseTierSpec],
    finishes_by_code: dict[str, CaseFinishSpec],
    target_week_start: date | None = None,
) -> dict[str, Any]:
    """Build the immutable JSON snapshot for a room slot (M§2.3 traits + case + bonus stickers)."""
    fin, tier_spec = _resolve_card_case(card, tiers, finishes_by_code)
    bonus_stickers = _extract_card_bonus_stickers(card)

    if film is not None:
        eff_week = compute_film_week_number_for_target_week(film, target_week_start)
        return {
            "room_number": room_number,
            "user_card_id": str(card.id),
            "film_id": str(film.id),
            "tmdb_id": film.tmdb_id,
            "video_id": film.video_id,
            "title": film.title,
            "poster_path": film.poster_path,
            "film_status": film.status,
            "origin_country": film.origin_country,
            "genres": list(film.genres_json or []),
            "cast": list(film.cast_json or [])[:3],
            "directors": list(film.directors_json or []),
            "runtime_minutes": int(film.runtime_minutes or 0),
            "release_copies": film.release_copies,
            "first_day_seances": film.first_day_seances,
            "week_number": eff_week,
            "current_rarity": film.current_rarity,
            "rarity_at_pull": card.rarity_at_pull,
            "release_date": film.release_date.isoformat() if film.release_date else None,
            "effective_release_date": (
                film.effective_release_date.isoformat() if film.effective_release_date else None
            ),
            "pulled_before_release": bool(card.pulled_before_release),
            "case_finish_code": fin.code,
            "case_tier": tier_spec.tier,
            "case_display_name": fin.display_name,
            "case_visual_code": fin.visual_code,
            "case_multi_add": float(tier_spec.multi_add),
            "case_multi_times": float(tier_spec.multi_times),
            "stickers": bonus_stickers,
            "decorative_stickers": list(card.decorative_stickers_json or []),
            "decor": None,  # Reserved for DA Village room decor (M§22.3)
        }

    # Fallback if card points only to legacy ShortCatalog metadata
    verdict_film = (
        (short.ai_verdict_json or {}).get("film", {})
        if (short and isinstance(short.ai_verdict_json, dict))
        else {}
    )
    countries = verdict_film.get("origin_country") or []
    origin = countries[0] if isinstance(countries, list) and countries else (countries or None)
    return {
        "room_number": room_number,
        "user_card_id": str(card.id),
        "film_id": None,
        "tmdb_id": verdict_film.get("tmdb_id"),
        "video_id": card.video_id,
        "title": short.clean_title if short else card.video_id,
        "poster_path": verdict_film.get("poster_path") or verdict_film.get("poster_url"),
        "film_status": verdict_film.get("film_status") or FilmStatus.IN_THEATERS.value,
        "origin_country": origin,
        "genres": list(verdict_film.get("genres") or []),
        "cast": list(verdict_film.get("cast") or [])[:3],
        "directors": list(verdict_film.get("directors") or []),
        "runtime_minutes": int(verdict_film.get("runtime_minutes") or 0),
        "release_copies": verdict_film.get("release_copies"),
        "first_day_seances": verdict_film.get("first_day_seances"),
        "week_number": int(verdict_film.get("week_number") or 1),
        "current_rarity": short.current_rarity if short else card.rarity_at_pull,
        "rarity_at_pull": card.rarity_at_pull,
        "release_date": verdict_film.get("release_date"),
        "effective_release_date": verdict_film.get("new_release_date"),
        "pulled_before_release": bool(card.pulled_before_release),
        "case_finish_code": fin.code,
        "case_tier": tier_spec.tier,
        "case_display_name": fin.display_name,
        "case_visual_code": fin.visual_code,
        "case_multi_add": float(tier_spec.multi_add),
        "case_multi_times": float(tier_spec.multi_times),
        "stickers": bonus_stickers,
        "decorative_stickers": list(card.decorative_stickers_json or []),
        "decor": None,
    }


def snapshot_dict_to_scoring_input(
    room_number: int,
    snap: dict[str, Any],
    *,
    weekly: Any = None,
) -> SlotSnapshotInput:
    stickers = tuple(
        StickerInput(
            code=str(st.get("code") or st.get("id") or ""),
            actor_name=st.get("actor_name"),
            director_name=st.get("director_name"),
            is_decorative=bool(st.get("is_decorative", False)),
        )
        for st in (snap.get("stickers") or [])
        if isinstance(st, dict) and (st.get("code") or st.get("id"))
    )
    kwargs: dict[str, Any] = {}
    if weekly is not None:
        kwargs["weekly"] = weekly
    return SlotSnapshotInput(
        room_number=room_number,
        film_id=snap.get("film_id"),
        video_id=str(snap.get("video_id") or ""),
        title=str(snap.get("title") or ""),
        film_status=str(snap.get("film_status") or FilmStatus.IN_THEATERS.value),
        origin_country=snap.get("origin_country"),
        genres=tuple(snap.get("genres") or ()),
        cast=tuple(snap.get("cast") or ()),
        directors=tuple(snap.get("directors") or ()),
        runtime_minutes=int(snap.get("runtime_minutes") or 0),
        release_copies=snap.get("release_copies"),
        first_day_seances=snap.get("first_day_seances"),
        week_number=int(snap.get("week_number") or 1),
        current_rarity=str(snap.get("current_rarity") or "common"),
        rarity_at_pull=str(snap.get("rarity_at_pull") or "common"),
        case_finish_code=str(snap.get("case_finish_code") or "none"),
        case_tier=int(snap.get("case_tier") or 0),
        case_display_name=str(snap.get("case_display_name") or "Standard"),
        case_multi_add=float(snap.get("case_multi_add") or 0.0),
        case_multi_times=float(snap.get("case_multi_times") or 1.0),
        stickers=stickers,
        poster_path=snap.get("poster_path"),
        **kwargs,
    )


async def _resolve_film_for_card(session: AsyncSession, card: UserCard) -> Film | None:
    if card.film_id is not None:
        film = await session.get(Film, card.film_id)
        if film is not None:
            return film
    return (
        await session.execute(select(Film).where(Film.video_id == card.video_id))
    ).scalar_one_or_none()


async def _resolve_active_draft_week(
    session: AsyncSession,
    *,
    now: datetime | None = None,
    schedule_cfg: dict[str, Any] | None = None,
) -> tuple[str, date, dict[str, Any]]:
    """Determine which week_key is currently open for player drafts (handles admin manual locks gracefully)."""
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=schedule_cfg)
    draft_wk = sched["draft_week_key"]
    draft_wed = sched["draft_week_start_date"]

    # If an admin already locked `draft_wk` early for a playtest, advance to the next open week!
    for _ in range(4):
        run = await session.get(WeeklyTapeReportRun, draft_wk)
        if run is not None and run.status in ("locked", "staged", "published"):
            draft_wed = draft_wed + timedelta(days=7)
            draft_wk = week_key_from_wednesday(draft_wed)
        else:
            break

    return draft_wk, draft_wed, sched


async def _serialize_draft_lineup(
    session: AsyncSession,
    *,
    lineup: Lineup | None,
    week_key: str,
    week_start_date: date,
    lock_at: datetime,
    configs: dict[str, Any],
) -> dict[str, Any]:
    tiers = await load_case_tiers(session)
    finishes = await load_case_finishes(session)
    finishes_by_code = {f.code: f for f in finishes}
    sticker_params = await _load_sticker_params_map(session)

    slots_by_room: dict[int, dict[str, Any]] = {}
    scoring_inputs: list[SlotSnapshotInput] = []

    if lineup is not None:
        # Refresh live snapshot metadata for draft slots (reflects POSTPONED/ARCHIVED changes before lock)
        card_ids = [s.user_card_id for s in lineup.slots if s.user_card_id is not None]
        cards_map: dict[uuid.UUID, UserCard] = {}
        if card_ids:
            c_rows = (
                await session.execute(
                    select(UserCard)
                    .options(selectinload(UserCard.card_stickers))
                    .where(UserCard.id.in_(card_ids))
                )
            ).scalars().all()
            cards_map = {c.id: c for c in c_rows}

        for slot in lineup.slots:
            card = cards_map.get(slot.user_card_id) if slot.user_card_id else None
            if card is not None and not card.is_recycled:
                film = await _resolve_film_for_card(session, card)
                snap = build_slot_snapshot(
                    room_number=slot.room_number,
                    card=card,
                    film=film,
                    short=card.short,
                    tiers=tiers,
                    finishes_by_code=finishes_by_code,
                    target_week_start=week_start_date,
                )
            else:
                snap = dict(slot.snapshot_json or {})
                snap.setdefault("room_number", slot.room_number)
                snap.setdefault("video_id", slot.video_id)
            slots_by_room[slot.room_number] = snap
            scoring_inputs.append(snapshot_dict_to_scoring_input(slot.room_number, snap))

    preview = evaluate_draft_preview(
        scoring_inputs,
        combos_cfg=configs.get("combos"),
        sticker_params_map=sticker_params,
    )

    # Always 5 fixed rooms 1..5 (brief B3 rule 5)
    rooms = [
        {"room_number": r, "slot": slots_by_room.get(r)}
        for r in range(1, 6)
    ]

    return {
        "lineup_id": str(lineup.id) if lineup else None,
        "week_key": week_key,
        "week_start_date": week_start_date.isoformat(),
        "status": "draft",
        "lock_at": lock_at.isoformat(),
        "rooms": rooms,
        "preview": preview,
    }


async def get_draft_lineup(
    session: AsyncSession,
    *,
    user: User,
    week_key: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules")
    if week_key:
        target_wk = week_key.strip().upper()
        target_wed = wednesday_from_week_key(target_wk)
        sched = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)
    else:
        target_wk, target_wed, sched = await _resolve_active_draft_week(
            session, now=now, schedule_cfg=sched_cfg
        )

    lineup = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.user_id == user.id, Lineup.week_key == target_wk)
        )
    ).scalar_one_or_none()

    if lineup is not None and lineup.status != "draft":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ta programmation pour la semaine {target_wk} est déjà verrouillée.",
        )

    return await _serialize_draft_lineup(
        session,
        lineup=lineup,
        week_key=target_wk,
        week_start_date=target_wed,
        lock_at=sched["next_lock_at"],
        configs=configs,
    )


async def put_draft_lineup(
    session: AsyncSession,
    *,
    user: User,
    slots_payload: list[dict[str, Any]],
    week_key: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Save `Mon prochain Top 5` across fixed rooms 1..5 (E4-S2).

    Validates ownership, rejects duplicate films and ARCHIVED films (unless that copy already
    sits in that room: it stays there as a dead slot), allows same exemplar as `Mon Top 5 en
    salle` (M§8), never exposes chips or suggestions.
    """
    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules")
    if week_key:
        target_wk = week_key.strip().upper()
        target_wed = wednesday_from_week_key(target_wk)
        sched = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)
    else:
        target_wk, target_wed, sched = await _resolve_active_draft_week(
            session, now=now, schedule_cfg=sched_cfg
        )

    # Check if week is already locked globally
    run = await session.get(WeeklyTapeReportRun, target_wk)
    if run is not None and run.status in ("locked", "staged", "published"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Les verrouillages pour la semaine {target_wk} sont clos.",
        )

    # Validate room numbers 1..5 unique
    seen_rooms: set[int] = set()
    normalized_entries: list[tuple[int, uuid.UUID]] = []
    for item in slots_payload:
        rm = int(item["room_number"])
        if rm < 1 or rm > 5:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Numéro de salle invalide ({rm}) : doit être entre 1 et 5.",
            )
        if rm in seen_rooms:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Salle {rm} dupliquée dans la requête.",
            )
        seen_rooms.add(rm)
        cid = item.get("user_card_id")
        if cid is not None:
            normalized_entries.append((rm, uuid.UUID(str(cid))))

    # Validate cards: ownership, not recycled, no duplicate films, no ARCHIVED films
    tiers = await load_case_tiers(session)
    finishes = await load_case_finishes(session)
    finishes_by_code = {f.code: f for f in finishes}

    card_ids = [cid for _, cid in normalized_entries]
    cards_map: dict[uuid.UUID, UserCard] = {}
    if card_ids:
        c_rows = (
            await session.execute(
                select(UserCard)
                .options(selectinload(UserCard.card_stickers))
                .where(UserCard.id.in_(card_ids))
                .order_by(UserCard.id)
                .with_for_update(of=UserCard)
            )
        ).scalars().all()
        cards_map = {c.id: c for c in c_rows}

    # The app always sends the 5 rooms: a film archived after being programmed must not block the others.
    already_programmed: set[tuple[int, uuid.UUID]] = {
        (rm, cid)
        for rm, cid in (
            await session.execute(
                select(LineupSlot.room_number, LineupSlot.user_card_id)
                .join(Lineup, Lineup.id == LineupSlot.lineup_id)
                .where(
                    Lineup.user_id == user.id,
                    Lineup.week_key == target_wk,
                    LineupSlot.user_card_id.is_not(None),
                )
            )
        ).all()
    }

    seen_videos: set[str] = set()
    prepared_slots: list[tuple[int, UserCard, Film | None, dict[str, Any]]] = []

    for rm, cid in sorted(normalized_entries, key=lambda x: x[0]):
        card = cards_map.get(cid)
        if card is None or card.user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Cassette introuvable dans ta Vidéothèque (salle {rm}).",
            )
        if card.is_recycled:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Cette cassette a été recyclée et ne peut pas être alignée (salle {rm}).",
            )
        if card.locked_by_trade_id is not None:
            title = card.short.clean_title if card.short else card.video_id
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"« {title} » est au comptoir des échanges. Retire ton offre pour la programmer.",
            )
        if card.video_id in seen_videos:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Doublon interdit : tu ne peux pas programmer deux exemplaires du même film dans ta programmation.",
            )
        seen_videos.add(card.video_id)

        film = await _resolve_film_for_card(session, card)
        film_status = (
            film.status
            if film is not None
            else (
                (card.short.ai_verdict_json or {}).get("film", {}).get("film_status")
                if (card.short and isinstance(card.short.ai_verdict_json, dict))
                else FilmStatus.IN_THEATERS.value
            )
        )
        if (
            str(film_status or "").upper() == FilmStatus.ARCHIVED.value
            and (rm, card.id) not in already_programmed
        ):
            title = film.title if film else (card.short.clean_title if card.short else card.video_id)
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"« {title} » est ARCHIVED : impossible de le programmer.",
            )

        if film is not None and str(film_status or "").upper() == FilmStatus.UPCOMING.value:
            eff_rel = film.effective_release_date or film.release_date
            if eff_rel is not None and eff_rel > target_wed + timedelta(days=6):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=(
                        f"« {film.title} » ne sort en salle que le {eff_rel.isoformat()} : "
                        f"impossible de le programmer pour la semaine {target_wk}."
                    ),
                )

        snap = build_slot_snapshot(
            room_number=rm,
            card=card,
            film=film,
            short=card.short,
            tiers=tiers,
            finishes_by_code=finishes_by_code,
            target_week_start=target_wed,
        )
        prepared_slots.append((rm, card, film, snap))

    lineup = (
        await session.execute(
            select(Lineup)
            .where(Lineup.user_id == user.id, Lineup.week_key == target_wk)
            .with_for_update()
        )
    ).scalar_one_or_none()

    if lineup is None:
        lineup = Lineup(
            user_id=user.id,
            week_key=target_wk,
            week_start_date=target_wed,
            status="draft",
            is_auto_renewed=False,
        )
        session.add(lineup)
        await session.flush()
    else:
        if lineup.status != "draft":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Ta programmation pour la semaine {target_wk} est déjà verrouillée.",
            )
        await session.execute(delete(LineupSlot).where(LineupSlot.lineup_id == lineup.id))
        await session.flush()

    for rm, card, film, snap in prepared_slots:
        session.add(
            LineupSlot(
                lineup_id=lineup.id,
                room_number=rm,
                user_card_id=card.id,
                film_id=film.id if film else None,
                video_id=card.video_id,
                snapshot_json=snap,
            )
        )
    await session.flush()
    await session.commit()

    # Reload cleanly with ordered fresh slots (`expire_on_commit=False` + Core DELETE)
    lineup_id = lineup.id
    session.expire(lineup, ["slots"])
    reloaded = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.id == lineup_id)
            .execution_options(populate_existing=True)
        )
    ).scalar_one()

    return await _serialize_draft_lineup(
        session,
        lineup=reloaded,
        week_key=target_wk,
        week_start_date=target_wed,
        lock_at=sched["next_lock_at"],
        configs=configs,
    )


async def get_current_lineups_state(
    session: AsyncSession,
    *,
    user: User,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Return both Top 5s cleanly separated (`in_theaters` + `next_draft`) with ZERO weekly stat leaks."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules")
    draft_wk, draft_wed, sched = await _resolve_active_draft_week(
        session, now=ref_now, schedule_cfg=sched_cfg
    )

    # 1. Mon prochain Top 5 (draft)
    draft_lineup = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.user_id == user.id, Lineup.week_key == draft_wk)
        )
    ).scalar_one_or_none()
    next_draft = await _serialize_draft_lineup(
        session,
        lineup=draft_lineup if (draft_lineup and draft_lineup.status == "draft") else None,
        week_key=draft_wk,
        week_start_date=draft_wed,
        lock_at=sched["next_lock_at"],
        configs=configs,
    )

    # 2. Mon Top 5 en salle (latest `locked` lineup awaiting Tape Report — strictly ZERO scores/stats!)
    locked_lineup = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.user_id == user.id, Lineup.status == "locked")
            .order_by(Lineup.week_start_date.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    in_theaters: dict[str, Any] | None = None
    if locked_lineup is not None:
        run = await session.get(WeeklyTapeReportRun, locked_lineup.week_key)
        fog_lifted = bool(
            run is not None and run.fog_lifted_at is not None and ref_now >= run.fog_lifted_at
        )
        align_map = (run.alignment_stats_json or {}) if (run and fog_lifted) else {}

        slots_by_room: dict[int, dict[str, Any]] = {}
        scoring_inputs: list[Any] = []
        for slot in locked_lineup.slots:
            snap = dict(slot.snapshot_json or {})
            snap["room_number"] = slot.room_number
            # Only expose `% aligné` after fog lift (Sunday 20h01); NEVER expose weekly box-office numbers!
            if fog_lifted:
                a_info = align_map.get(str(slot.film_id)) or align_map.get(slot.video_id)
                snap["alignment_pct"] = a_info.get("pct") if isinstance(a_info, dict) else None
            else:
                snap["alignment_pct"] = None
            slots_by_room[slot.room_number] = snap
            scoring_inputs.append(snapshot_dict_to_scoring_input(slot.room_number, snap))

        sticker_params = await _load_sticker_params_map(session)
        in_theaters_preview = evaluate_draft_preview(
            scoring_inputs,
            combos_cfg=configs.get("combos"),
            sticker_params_map=sticker_params,
        )

        tr_wed = locked_lineup.week_start_date + timedelta(days=7)
        tr_hour = int((sched_cfg or {}).get("tape_report_target_hour", 15))
        tr_min = int((sched_cfg or {}).get("tape_report_target_minute", 0))
        tr_target = datetime(
            tr_wed.year, tr_wed.month, tr_wed.day, tr_hour, tr_min, 0, tzinfo=PARIS_TZ
        ).astimezone(timezone.utc)

        in_theaters = {
            "lineup_id": str(locked_lineup.id),
            "week_key": locked_lineup.week_key,
            "week_start_date": locked_lineup.week_start_date.isoformat(),
            "status": "locked",
            "is_auto_renewed": bool(locked_lineup.is_auto_renewed),
            "locked_at": locked_lineup.locked_at.isoformat() if locked_lineup.locked_at else None,
            "fog_lifted": fog_lifted,
            "fog_lifted_at": run.fog_lifted_at.isoformat() if (run and run.fog_lifted_at) else None,
            "tape_report_target_at": tr_target.isoformat(),
            "rooms": [{"room_number": r, "slot": slots_by_room.get(r)} for r in range(1, 6)],
            "preview": in_theaters_preview,
        }

    # 3. Latest PUBLISHED Tape Report summary pointer (strictly `is_published == True`)
    latest_score = (
        await session.execute(
            select(LineupScore)
            .where(LineupScore.user_id == user.id, LineupScore.is_published.is_(True))
            .order_by(LineupScore.published_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    latest_published_report = (
        {
            "week_key": latest_score.week_key,
            "final_score": latest_score.final_score,
            "total_chips": latest_score.total_chips,
            "total_multi": round(latest_score.total_multi, 4),
            "percentile_rank": latest_score.percentile_rank,
            "published_at": latest_score.published_at.isoformat()
            if latest_score.published_at
            else None,
        }
        if latest_score
        else None
    )

    current_week_locked = bool(sched.get("is_current_week_locked", False)) or (
        locked_lineup is not None and locked_lineup.week_key == sched["current_week_key"]
    )

    return {
        "in_theaters": in_theaters,
        "next_draft": next_draft,
        "latest_published_report": latest_published_report,
        "current_week_key": sched["current_week_key"],
        "is_current_week_locked": current_week_locked,
        "moment_du_jour": sched["moment_du_jour"],
        "weekly_metric": (configs.get("weekly_metric") or {}).get("metric", "entrees"),
    }


async def get_week_alignment_stats(
    session: AsyncSession,
    *,
    week_key: str,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Return post-20h01 `% d'alignement` per film (strictly hidden before fog_lifted_at)."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    run = await session.get(WeeklyTapeReportRun, week_key)
    if run is None or run.fog_lifted_at is None or ref_now < run.fog_lifted_at:
        return {
            "week_key": week_key,
            "fog_lifted": False,
            "fog_lifted_at": run.fog_lifted_at.isoformat() if (run and run.fog_lifted_at) else None,
            "films": {},
        }
    return {
        "week_key": week_key,
        "fog_lifted": True,
        "fog_lifted_at": run.fog_lifted_at.isoformat(),
        "films": run.alignment_stats_json or {},
    }


async def _cancel_open_trades_for_locked_cards(
    session: AsyncSession,
    *,
    card_ids: list[uuid.UUID],
    week_key: str,
    now: datetime,
) -> int:
    """Cancel any open trade / mystery swap containing a card newly frozen in a locked Top 5 (M§8)."""
    if not card_ids:
        return 0
    cancelled = 0
    trades = (
        await session.execute(
            select(Trade)
            .where(
                Trade.status.in_([TradeStatus.OPEN.value, TradeStatus.PENDING_CONFIRM.value]),
                or_(
                    Trade.initiator_card_id.in_(card_ids),
                    Trade.recipient_card_id.in_(card_ids),
                ),
            )
            .with_for_update()
        )
    ).scalars().all()

    for trade in trades:
        for cid in (trade.initiator_card_id, trade.recipient_card_id):
            if cid is None:
                continue
            c = await session.get(UserCard, cid)
            if c is not None and c.locked_by_trade_id == trade.id:
                c.locked_by_trade_id = None
        trade.status = TradeStatus.CANCELLED.value
        cancelled += 1
        participants = [trade.initiator_user_id]
        if trade.recipient_user_id and trade.recipient_user_id != trade.initiator_user_id:
            participants.append(trade.recipient_user_id)
        for uid in participants:
            session.add(
                Notification(
                    user_id=uid,
                    kind="trade_offer",
                    title="Échange annulé (verrouillage programmation)",
                    body=f"Échange {trade.share_code} annulé : une cassette a été gelée dans la programmation de la semaine {week_key}.",
                    link_path="/swap",
                    created_at=now,
                )
            )

    mystery_rows = (
        await session.execute(
            select(MysteryTradeEntry)
            .where(
                MysteryTradeEntry.matched_at.is_(None),
                MysteryTradeEntry.user_card_id.in_(card_ids),
            )
            .with_for_update()
        )
    ).scalars().all()
    for entry in mystery_rows:
        m_card = await session.get(UserCard, entry.user_card_id)
        if m_card is not None and m_card.locked_by_trade_id == entry.id:
            m_card.locked_by_trade_id = None
        await session.delete(entry)
        cancelled += 1

    return cancelled


async def lock_week_lineups(
    session: AsyncSession,
    *,
    week_key: str,
    actor: str = "scheduler",
    lift_fog_immediately: bool = False,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Atomic Sunday 20h00 lock job (E4-S3):
    1. Idempotent on `week_key`.
    2. Locks all `draft` lineups for `week_key`.
    3. Auto-renews players who locked in `prev_week_key` without a draft (`is_auto_renewed = True`).
    4. Captures immutable `snapshot_json` on every slot.
    5. Freezes all aligned exemplars (`user_card.locked_in_top5_week = week_key`) & cancels open trades on them.
    6. Computes post-20h01 `% d'alignement` stats and writes `WeeklyTapeReportRun`.
    """
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    target_wk = week_key.strip().upper()
    target_wed = wednesday_from_week_key(target_wk)
    configs = await get_all_game_configs(session)
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    fog_delay_min = int(sched_cfg.get("fog_lift_minute", 1))

    existing_run = await session.get(WeeklyTapeReportRun, target_wk)
    if existing_run is not None and existing_run.status in ("locked", "staged", "published"):
        locked_cnt = len(
            (
                await session.execute(
                    select(Lineup.id).where(
                        Lineup.week_key == target_wk,
                        Lineup.status.in_(["locked", "scored"]),
                    )
                )
            ).all()
        )
        return {
            "week_key": target_wk,
            "already_locked": True,
            "status": existing_run.status,
            "locked_count": locked_cnt,
            "auto_renewed_count": 0,
            "frozen_cards_count": 0,
            "cancelled_trades_count": 0,
            "locked_at": existing_run.locked_at.isoformat() if existing_run.locked_at else None,
            "fog_lifted_at": existing_run.fog_lifted_at.isoformat()
            if existing_run.fog_lifted_at
            else None,
        }

    tiers = await load_case_tiers(session)
    finishes = await load_case_finishes(session)
    finishes_by_code = {f.code: f for f in finishes}

    # 1. Load all drafts for `target_wk`
    drafts = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(Lineup.week_key == target_wk, Lineup.status == "draft")
            .with_for_update()
        )
    ).scalars().all()
    draft_user_ids = {l.user_id for l in drafts}

    # 2. Auto-renewal: players who had a locked/scored lineup in `prev_week_key` and NO draft for `target_wk`
    prev_wk, _ = prev_cinema_week_key(target_wk)
    prev_lineups = (
        await session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(
                Lineup.week_key == prev_wk,
                Lineup.status.in_(["locked", "scored"]),
            )
        )
    ).scalars().all()

    auto_renewed_lineups: list[tuple[Lineup, list[LineupSlot]]] = []
    for prev_l in prev_lineups:
        if prev_l.user_id in draft_user_ids:
            continue
        if not prev_l.slots:
            continue
        # Only carry over slots whose user_card is still owned by the player and not recycled
        valid_prev_slots: list[tuple[int, UserCard]] = []
        seen_vids: set[str] = set()
        for ps in sorted(prev_l.slots, key=lambda x: x.room_number):
            if ps.user_card_id is None:
                continue
            card = (
                await session.execute(
                    select(UserCard)
                    .options(selectinload(UserCard.card_stickers))
                    .where(UserCard.id == ps.user_card_id)
                )
            ).scalar_one_or_none()
            if (
                card is None
                or card.user_id != prev_l.user_id
                or card.is_recycled
                or card.video_id in seen_vids
            ):
                continue
            seen_vids.add(card.video_id)
            valid_prev_slots.append((ps.room_number, card))

        if not valid_prev_slots:
            continue

        new_lineup = Lineup(
            user_id=prev_l.user_id,
            week_key=target_wk,
            week_start_date=target_wed,
            status="locked",
            is_auto_renewed=True,
            locked_at=ref_now,
        )
        session.add(new_lineup)
        await session.flush()

        created_slots: list[LineupSlot] = []
        for rm, card in valid_prev_slots:
            film = await _resolve_film_for_card(session, card)
            snap = build_slot_snapshot(
                room_number=rm,
                card=card,
                film=film,
                short=card.short,
                tiers=tiers,
                finishes_by_code=finishes_by_code,
                target_week_start=target_wed,
            )
            slot = LineupSlot(
                lineup_id=new_lineup.id,
                room_number=rm,
                user_card_id=card.id,
                film_id=film.id if film else None,
                video_id=card.video_id,
                snapshot_json=snap,
            )
            session.add(slot)
            created_slots.append(slot)
        auto_renewed_lineups.append((new_lineup, created_slots))

    # 3. Freeze snapshots on all drafts & collect all cards to freeze
    all_to_freeze_ids: set[uuid.UUID] = set()
    film_align_counter: Counter[str] = Counter()
    video_align_counter: Counter[str] = Counter()

    locked_drafts: list[Lineup] = []
    for lineup in drafts:
        if not lineup.slots:
            continue
        for slot in sorted(lineup.slots, key=lambda x: x.room_number):
            if slot.user_card_id is not None:
                card = (
                    await session.execute(
                        select(UserCard)
                        .options(selectinload(UserCard.card_stickers))
                        .where(UserCard.id == slot.user_card_id)
                    )
                ).scalar_one_or_none()
                if card is not None and not card.is_recycled:
                    film = await _resolve_film_for_card(session, card)
                    slot.film_id = film.id if film else slot.film_id
                    slot.snapshot_json = build_slot_snapshot(
                        room_number=slot.room_number,
                        card=card,
                        film=film,
                        short=card.short,
                        tiers=tiers,
                        finishes_by_code=finishes_by_code,
                        target_week_start=target_wed,
                    )
                    all_to_freeze_ids.add(card.id)
            if slot.film_id is not None:
                film_align_counter[str(slot.film_id)] += 1
            video_align_counter[slot.video_id] += 1

        lineup.status = "locked"
        lineup.locked_at = ref_now
        locked_drafts.append(lineup)

    for _ar, ar_slots in auto_renewed_lineups:
        for slot in ar_slots:
            if slot.user_card_id is not None:
                all_to_freeze_ids.add(slot.user_card_id)
            if slot.film_id is not None:
                film_align_counter[str(slot.film_id)] += 1
            video_align_counter[slot.video_id] += 1

    # 4. Freeze all aligned exemplars & cancel any open trades involving them
    frozen_cards_list = sorted(all_to_freeze_ids, key=str)
    if frozen_cards_list:
        cards_to_freeze = (
            await session.execute(
                select(UserCard)
                .where(UserCard.id.in_(frozen_cards_list))
                .order_by(UserCard.id)
                .with_for_update(of=UserCard)
            )
        ).scalars().all()
        for c in cards_to_freeze:
            c.locked_in_top5_week = target_wk

    cancelled_trades = await _cancel_open_trades_for_locked_cards(
        session, card_ids=frozen_cards_list, week_key=target_wk, now=ref_now
    )

    # 5. Compute alignment % across all locked lineups
    total_locked = len(locked_drafts) + len(auto_renewed_lineups)
    alignment_stats: dict[str, dict[str, Any]] = {}
    if total_locked > 0:
        for fid_str, cnt in film_align_counter.items():
            alignment_stats[fid_str] = {
                "count": cnt,
                "pct": round(100.0 * cnt / total_locked, 1),
            }
        for vid_str, cnt in video_align_counter.items():
            alignment_stats[vid_str] = {
                "count": cnt,
                "pct": round(100.0 * cnt / total_locked, 1),
            }

    fog_lifted_at = (
        ref_now if lift_fog_immediately else ref_now + timedelta(minutes=max(1, fog_delay_min))
    )

    if existing_run is None:
        run = WeeklyTapeReportRun(
            week_key=target_wk,
            week_start_date=target_wed,
            status="locked",
            locked_at=ref_now,
            fog_lifted_at=fog_lifted_at,
            alignment_stats_json=alignment_stats,
        )
        session.add(run)
    else:
        existing_run.status = "locked"
        existing_run.locked_at = ref_now
        existing_run.fog_lifted_at = fog_lifted_at
        existing_run.alignment_stats_json = alignment_stats

    session.add(
        AdminAuditLog(
            actor=actor,
            action="lock_week_lineups",
            entity_type="weekly_tape_report_run",
            entity_id=target_wk,
            new_value_json={
                "locked_drafts": len(locked_drafts),
                "auto_renewed": len(auto_renewed_lineups),
                "frozen_cards": len(frozen_cards_list),
                "cancelled_trades": cancelled_trades,
                "fog_lifted_at": fog_lifted_at.isoformat(),
            },
        )
    )
    await session.flush()

    # 6. Close recruiting Ciné-Club seasons at S1 lock & freeze their 8-week schedule (EPIC-07)
    from app.services.cine_club_service import lock_cine_clubs_for_week

    club_lock_info = await lock_cine_clubs_for_week(session, week_key=target_wk, now=ref_now)

    return {
        "week_key": target_wk,
        "already_locked": False,
        "status": "locked",
        "locked_count": total_locked,
        "locked_drafts_count": len(locked_drafts),
        "auto_renewed_count": len(auto_renewed_lineups),
        "frozen_cards_count": len(frozen_cards_list),
        "cancelled_trades_count": cancelled_trades,
        "cine_clubs_started": club_lock_info["seasons_started"],
        "cine_clubs_deferred": club_lock_info["seasons_deferred"],
        "locked_at": ref_now.isoformat(),
        "fog_lifted_at": fog_lifted_at.isoformat(),
    }
