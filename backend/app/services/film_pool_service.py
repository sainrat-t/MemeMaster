"""Manual Phase 1 (and Phase 2 unified) Film Pool, CSV/TSV Import & Audit Service (EPIC-01 E1-M3/M4/M5)."""

from __future__ import annotations

import asyncio
import csv
import io
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    DROPPABLE_FILM_STATUSES,
    FilmStatus,
    GENRE_CODE_TO_THEME,
    RARITY_RANK,
    Rarity,
    ShortStatus,
    compute_mm_dv_number,
)
from app.core.game_config import get_all_game_configs
from app.models.catalog import ShortCatalog
from app.models.film import AdminAuditLog, Film, FilmCareerStat, FilmWeeklyStat
from app.models.game import UserCard
from app.services.tmdb_service import (
    TmdbFilmTraits,
    extract_tmdb_traits,
    fetch_mdblist_critic_score,
    fetch_tmdb_movie,
)

PARIS_TZ = ZoneInfo("Europe/Paris")

VALID_RARITIES: set[str] = {r.value for r in Rarity}
VALID_FILM_STATUSES: set[str] = {s.value for s in FilmStatus}

_RARITY_DEMO_VIEWS: dict[str, int] = {
    "common": 220_000,
    "uncommon": 1_200_000,
    "rare": 4_800_000,
    "epic": 14_500_000,
    "legendary": 45_000_000,
    "mythic": 115_000_000,
    "iconic": 265_000_000,
}


def current_cinema_week_key(ref: datetime | None = None) -> tuple[str, date]:
    """Return current French cinema week key (`YYYY-Www`) and Wednesday start date (Europe/Paris)."""
    now_paris = (ref or datetime.now(timezone.utc)).astimezone(PARIS_TZ)
    today = now_paris.date()
    # Wednesday is weekday == 2
    days_since_wed = (today.weekday() - 2) % 7
    wed = today - timedelta(days=days_since_wed)
    iso_year, iso_week, _ = wed.isocalendar()
    return f"{iso_year}-W{iso_week:02d}", wed


def _normalize_rarity(raw: str | None) -> str:
    val = str(raw or "common").strip().lower()
    if val not in VALID_RARITIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Rareté invalide : '{raw}'. Valeurs autorisées : {sorted(VALID_RARITIES)}",
        )
    return val


def _normalize_status(raw: str | None, *, default: str = FilmStatus.IN_THEATERS.value) -> str:
    if raw is None or not str(raw).strip():
        return default
    val = str(raw).strip().upper()
    aliases = {
        "EN SALLE MERCREDI PROCHAIN": FilmStatus.UPCOMING.value,
        "MERCREDI PROCHAIN": FilmStatus.UPCOMING.value,
        "NOUVEAUTÉ": FilmStatus.UPCOMING.value,
        "NOUVEAUTE": FilmStatus.UPCOMING.value,
        "EN SALLE": FilmStatus.IN_THEATERS.value,
        "SORTIE REPORTÉE": FilmStatus.POSTPONED.value,
        "SORTIE REPORTEE": FilmStatus.POSTPONED.value,
        "REPORTÉ": FilmStatus.POSTPONED.value,
        "REPORTE": FilmStatus.POSTPONED.value,
        "ARCHIVÉ": FilmStatus.ARCHIVED.value,
        "ARCHIVE": FilmStatus.ARCHIVED.value,
    }
    resolved = aliases.get(val, val)
    if resolved not in VALID_FILM_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Statut film invalide : '{raw}'. Valeurs autorisées : {sorted(VALID_FILM_STATUSES)}",
        )
    return resolved


def _infer_default_status(release_date: date | None, ref: datetime | None = None) -> tuple[str, int]:
    """Infer initial status & week_number from French release date (Europe/Paris)."""
    if release_date is None:
        return FilmStatus.IN_THEATERS.value, 1
    today_paris = (ref or datetime.now(timezone.utc)).astimezone(PARIS_TZ).date()
    if release_date > today_paris:
        return FilmStatus.UPCOMING.value, 0
    days_open = max(0, (today_paris - release_date).days)
    week_num = max(1, (days_open // 7) + 1)
    return FilmStatus.IN_THEATERS.value, week_num


def _add_audit(
    session: AsyncSession,
    *,
    actor: str,
    action: str,
    entity_type: str,
    entity_id: str,
    field_name: str | None = None,
    old_value: Any = None,
    new_value: Any = None,
    after_publication: bool = False,
    session_duration_seconds: int | None = None,
    notes: str | None = None,
) -> AdminAuditLog:
    log = AdminAuditLog(
        actor=actor,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        field_name=field_name,
        old_value_json=old_value,
        new_value_json=new_value,
        after_publication=after_publication,
        session_duration_seconds=session_duration_seconds,
        notes=notes,
    )
    session.add(log)
    return log


async def sync_film_to_short_catalog(
    session: AsyncSession,
    film: Film,
    *,
    latest_published_stat: FilmWeeklyStat | None = None,
    career: FilmCareerStat | None = None,
) -> ShortCatalog:
    """Keep the compatibility `shorts_catalog` mirror synchronized with canonical `films` row."""
    if film.id is not None:
        if career is None:
            career = await session.get(FilmCareerStat, film.id)
        if latest_published_stat is None:
            latest_published_stat = (
                await session.execute(
                    select(FilmWeeklyStat)
                    .where(
                        FilmWeeklyStat.film_id == film.id,
                        FilmWeeklyStat.is_published.is_(True),
                    )
                    .order_by(FilmWeeklyStat.week_start_date.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()

    genres = list(film.genres_json or ["DRA"])
    g0 = genres[0] if genres else "DRA"
    theme_code = GENRE_CODE_TO_THEME.get(str(g0).upper(), "culture")
    directors = list(film.directors_json or [])
    director_str = " · ".join(directors) if directors else "Inconnu"
    runtime_min = int(film.runtime_minutes or 105)

    eff_release = film.effective_release_date or film.release_date
    release_str = film.release_date.isoformat() if film.release_date else None
    new_release_str = (
        film.effective_release_date.isoformat()
        if (film.effective_release_date and film.effective_release_date != film.release_date)
        else None
    )
    pub_dt = (
        datetime(eff_release.year, eff_release.month, eff_release.day, 12, 0, tzinfo=timezone.utc)
        if eff_release
        else datetime.now(timezone.utc)
    )

    last_week_entrees = latest_published_stat.entrees if latest_published_stat else None
    last_week_seances = latest_published_stat.seances if latest_published_stat else None
    last_week_salles = latest_published_stat.salles if latest_published_stat else None
    last_week_rank = latest_published_stat.rank if latest_published_stat else None

    film_payload = {
        "film_id": str(film.id),
        "tmdb_id": film.tmdb_id,
        "youtube_trailer_id": film.trailer_youtube_key,
        "trailer_youtube_key": film.trailer_youtube_key,
        "poster_path": film.poster_path,
        "poster_url": film.poster_path,
        "tagline": film.tagline,
        "origin_country": [film.origin_country] if film.origin_country else [],
        "original_language": film.original_language,
        "certification_fr": film.certification_fr,
        "genres": genres,
        "cast": list(film.cast_json or []),
        "director": director_str,
        "directors": directors,
        "runtime_minutes": runtime_min,
        "release_year": eff_release.year if eff_release else None,
        "release_copies": film.release_copies,
        "week_number": film.week_number,
        "last_week_entrees": last_week_entrees,
        "last_week_screenings": last_week_seances,
        "last_week_salles": last_week_salles,
        "last_week_rank": last_week_rank,
        "critic_score": film.critic_score,
        "film_status": film.status,
        "release_date": release_str,
        "new_release_date": new_release_str,
        "last_showing_date": film.last_showing_date.isoformat() if film.last_showing_date else None,
        "career_best_rank": career.best_rank if career else None,
        "career_total_entrees": career.total_entrees if career else 0,
        "career_total_screenings": career.total_seances if career else 0,
        "career_weeks": career.weeks_in_theaters if career else 0,
    }

    short_status = (
        ShortStatus.ACTIVE.value
        if film.status in DROPPABLE_FILM_STATUSES
        else ShortStatus.SUSPENDED.value
    )
    views = _RARITY_DEMO_VIEWS.get(film.current_rarity, 250_000)

    short = await session.get(ShortCatalog, film.video_id)
    if short is None:
        short = ShortCatalog(
            video_id=film.video_id,
            channel_id=None,
            channel_title=director_str,
            raw_title=film.title,
            clean_title=film.title,
            theme=theme_code,
            tag=f"#{str(g0).lower()}",
            status=short_status,
            current_rarity=film.current_rarity,
            view_count=views,
            like_count=int(views * 0.08),
            comment_count=max(200, int(views * 0.002)),
            engagement_rate=0.08,
            duration_sec=runtime_min * 60,
            published_at=pub_dt,
            catalog_number=compute_mm_dv_number(film.video_id),
            ai_quality_score=9.0,
            ai_verdict_json={"is_valid_original": True, "film": film_payload},
        )
        session.add(short)
    else:
        short.channel_title = director_str
        short.raw_title = film.title
        short.clean_title = film.title
        short.theme = theme_code
        short.tag = f"#{str(g0).lower()}"
        short.status = short_status
        short.current_rarity = film.current_rarity
        short.duration_sec = runtime_min * 60
        short.published_at = pub_dt
        short.ai_verdict_json = {"is_valid_original": True, "film": film_payload}

    return short


async def preview_tmdb_film(
    tmdb_id: int,
    *,
    tmdb_payload: dict[str, Any] | None = None,
    fetch_mdblist: bool = True,
) -> dict[str, Any]:
    """Fetch TMDB traits + optional MDBList critic score without writing to DB."""
    try:
        raw = tmdb_payload if tmdb_payload is not None else await fetch_tmdb_movie(tmdb_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Erreur TMDB : {exc}") from exc

    traits = extract_tmdb_traits(raw)
    mdblist_score = (
        await fetch_mdblist_critic_score(traits.tmdb_id)
        if (fetch_mdblist and tmdb_payload is None)
        else None
    )
    inferred_status, inferred_week = _infer_default_status(traits.release_date)

    return {
        "tmdb_id": traits.tmdb_id,
        "title": traits.title,
        "original_title": traits.original_title,
        "tagline": traits.tagline,
        "poster_path": traits.poster_path,
        "trailer_youtube_key": traits.trailer_youtube_key,
        "origin_country": traits.origin_country,
        "genres": traits.genres,
        "cast": traits.cast,
        "directors": traits.directors,
        "runtime_minutes": traits.runtime_minutes,
        "certification_fr": traits.certification_fr,
        "original_language": traits.original_language,
        "release_date": traits.release_date.isoformat() if traits.release_date else None,
        "inferred_status": inferred_status,
        "inferred_week_number": inferred_week,
        "mdblist_critic_score": mdblist_score,
        "tmdb_popularity": traits.tmdb_popularity,
    }


async def import_film_from_tmdb(
    session: AsyncSession,
    *,
    tmdb_id: int,
    actor: str,
    rarity: str = "common",
    release_copies: int | None = None,
    critic_score: int | None = None,
    film_status: str | None = None,
    week_number: int | None = None,
    wave_key: str | None = None,
    wave_rank: int | None = None,
    hype_signal_json: dict[str, Any] | None = None,
    critic_score_source: str | None = None,
    source: str = "manual",
    tmdb_payload: dict[str, Any] | None = None,
    fetch_mdblist: bool = True,
) -> tuple[Film, bool]:
    """Import a film by TMDB ID, automatically freezing 100% of M§2.3 traits.

    Returns `(film, created)`. If the film already exists in DB, frozen traits are NEVER
    overwritten; only editable pool fields passed explicitly are updated and audited.
    """
    norm_rarity = _normalize_rarity(rarity)
    existing = (
        await session.execute(select(Film).where(Film.tmdb_id == int(tmdb_id)))
    ).scalar_one_or_none()

    if existing is not None:
        changes: dict[str, Any] = {}
        if rarity is not None and existing.current_rarity != norm_rarity:
            changes["current_rarity"] = norm_rarity
        if release_copies is not None and existing.release_copies != release_copies:
            changes["release_copies"] = release_copies
        if critic_score is not None and existing.critic_score != critic_score:
            changes["critic_score"] = critic_score
        if film_status is not None:
            norm_st = _normalize_status(film_status)
            if existing.status != norm_st:
                changes["status"] = norm_st
        if week_number is not None and existing.week_number != week_number:
            changes["week_number"] = week_number
        if wave_key is not None and existing.wave_key != wave_key:
            changes["wave_key"] = wave_key
        if wave_rank is not None and existing.wave_rank != wave_rank:
            changes["wave_rank"] = wave_rank

        if changes:
            await update_film_pool_fields(
                session,
                film_id=existing.id,
                updates=changes,
                actor=actor,
                notes=f"Re-import ({source}) — traits figés préservés",
            )
        return existing, False

    try:
        raw = tmdb_payload if tmdb_payload is not None else await fetch_tmdb_movie(tmdb_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Erreur TMDB : {exc}") from exc

    traits: TmdbFilmTraits = extract_tmdb_traits(raw)

    resolved_critic = critic_score
    critic_source: str | None = (
        critic_score_source
        if critic_score_source is not None
        else ("manual" if critic_score is not None else None)
    )
    if resolved_critic is None and fetch_mdblist and tmdb_payload is None:
        mdblist_val = await fetch_mdblist_critic_score(traits.tmdb_id)
        if mdblist_val is not None:
            resolved_critic = mdblist_val
            critic_source = "mdblist"

    inferred_st, inferred_wk = _infer_default_status(traits.release_date)
    resolved_status = _normalize_status(film_status, default=inferred_st)
    resolved_week = int(week_number) if week_number is not None else (
        0 if resolved_status == FilmStatus.UPCOMING.value else inferred_wk
    )
    now = datetime.now(timezone.utc)
    default_wave_key, _ = current_cinema_week_key(now)

    film = Film(
        tmdb_id=traits.tmdb_id,
        video_id=f"film_{traits.tmdb_id}",
        title=traits.title,
        original_title=traits.original_title,
        tagline=traits.tagline,
        poster_path=traits.poster_path,
        trailer_youtube_key=traits.trailer_youtube_key,
        origin_country=traits.origin_country,
        genres_json=traits.genres,
        cast_json=traits.cast,
        directors_json=traits.directors,
        runtime_minutes=traits.runtime_minutes,
        certification_fr=traits.certification_fr,
        original_language=traits.original_language,
        frozen_traits_json=traits.raw_snapshot,
        traits_frozen_at=now,
        release_date=traits.release_date,
        effective_release_date=traits.release_date,
        release_copies=release_copies,
        status=resolved_status,
        week_number=resolved_week,
        current_rarity=norm_rarity,
        initial_rarity=norm_rarity,
        rarity_history_json=[
            {"old": None, "new": norm_rarity, "reason": "initial_import", "at": now.isoformat()}
        ],
        wave_key=wave_key or default_wave_key,
        wave_rank=wave_rank,
        hype_signal_json=(
            hype_signal_json
            if hype_signal_json is not None
            else ({"tmdb_popularity": traits.tmdb_popularity} if traits.tmdb_popularity is not None else None)
        ),
        critic_score=resolved_critic,
        critic_score_source=critic_source,
        source=source,
    )
    session.add(film)
    await session.flush()

    career = FilmCareerStat(film_id=film.id)
    session.add(career)
    await sync_film_to_short_catalog(session, film, career=career)

    _add_audit(
        session,
        actor=actor,
        action="import_tmdb",
        entity_type="film",
        entity_id=str(film.id),
        new_value={
            "tmdb_id": film.tmdb_id,
            "title": film.title,
            "rarity": film.current_rarity,
            "status": film.status,
            "release_copies": film.release_copies,
            "critic_score": film.critic_score,
            "source": source,
        },
    )
    return film, True


async def update_film_pool_fields(
    session: AsyncSession,
    *,
    film_id: uuid.UUID,
    updates: dict[str, Any],
    actor: str,
    notes: str | None = None,
    session_duration_seconds: int | None = None,
) -> Film:
    """Update editable pool fields ONLY (never frozen traits M§2.3) and write per-field audit logs."""
    # Guard against mutating immutable frozen traits
    frozen_fields = {
        "origin_country",
        "genres",
        "genres_json",
        "cast",
        "cast_json",
        "directors",
        "directors_json",
        "runtime_minutes",
        "certification_fr",
        "original_language",
        "frozen_traits_json",
    }
    attempted_frozen = frozen_fields.intersection(updates.keys())
    if attempted_frozen:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Les traits figés à l'injection (M§2.3) ne sont pas modifiables : "
                f"{sorted(attempted_frozen)}"
            ),
        )

    film = await session.get(Film, film_id)
    if film is None:
        raise HTTPException(status_code=404, detail="Film introuvable dans le pool.")

    now = datetime.now(timezone.utc)
    allowed = {
        "current_rarity",
        "release_copies",
        "critic_score",
        "status",
        "effective_release_date",
        "week_number",
        "wave_key",
        "wave_rank",
        "last_showing_date",
    }

    for field_name, raw_val in updates.items():
        if field_name not in allowed:
            continue

        if field_name == "current_rarity":
            new_val: Any = _normalize_rarity(raw_val)
            old_val: Any = film.current_rarity
            if new_val != old_val:
                film.current_rarity = new_val
                hist = list(film.rarity_history_json or [])
                hist.append(
                    {"old": old_val, "new": new_val, "reason": "admin_update", "at": now.isoformat()}
                )
                film.rarity_history_json = hist
                _add_audit(
                    session,
                    actor=actor,
                    action="update_film",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name=field_name,
                    old_value=old_val,
                    new_value=new_val,
                    session_duration_seconds=session_duration_seconds,
                    notes=notes,
                )
        elif field_name == "status":
            new_val = _normalize_status(raw_val)
            old_val = film.status
            if new_val != old_val:
                film.status = new_val
                if new_val == FilmStatus.ARCHIVED.value:
                    film.archived_at = now
                    if film.last_showing_date is None:
                        film.last_showing_date = now.astimezone(PARIS_TZ).date()
                elif old_val == FilmStatus.ARCHIVED.value:
                    film.archived_at = None
                _add_audit(
                    session,
                    actor=actor,
                    action="status_change",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name="status",
                    old_value=old_val,
                    new_value=new_val,
                    session_duration_seconds=session_duration_seconds,
                    notes=notes,
                )
        elif field_name in ("effective_release_date", "last_showing_date"):
            parsed = (
                raw_val
                if isinstance(raw_val, date)
                else (date.fromisoformat(str(raw_val)[:10]) if raw_val else None)
            )
            old_dt = getattr(film, field_name)
            if parsed != old_dt:
                setattr(film, field_name, parsed)
                _add_audit(
                    session,
                    actor=actor,
                    action="update_film",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name=field_name,
                    old_value=old_dt.isoformat() if old_dt else None,
                    new_value=parsed.isoformat() if parsed else None,
                    session_duration_seconds=session_duration_seconds,
                    notes=notes,
                )
        else:
            old_val = getattr(film, field_name)
            if raw_val != old_val:
                setattr(film, field_name, raw_val)
                if field_name == "critic_score":
                    if raw_val is not None:
                        film.critic_score_source = "manual"
                    staged_rows = (
                        await session.execute(
                            select(FilmWeeklyStat).where(
                                FilmWeeklyStat.film_id == film.id,
                                FilmWeeklyStat.is_published.is_(False),
                            )
                        )
                    ).scalars().all()
                    for st_row in staged_rows:
                        st_row.critic_score_snapshot = raw_val
                _add_audit(
                    session,
                    actor=actor,
                    action="update_film",
                    entity_type="film",
                    entity_id=str(film.id),
                    field_name=field_name,
                    old_value=old_val,
                    new_value=raw_val,
                    session_duration_seconds=session_duration_seconds,
                    notes=notes,
                )

    career = await session.get(FilmCareerStat, film.id)
    latest_pub = (
        await session.execute(
            select(FilmWeeklyStat)
            .where(FilmWeeklyStat.film_id == film.id, FilmWeeklyStat.is_published.is_(True))
            .order_by(FilmWeeklyStat.week_start_date.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    await sync_film_to_short_catalog(
        session, film, latest_published_stat=latest_pub, career=career
    )
    return film


async def recompute_film_career_stats(session: AsyncSession, film_id: uuid.UUID) -> FilmCareerStat:
    rows = (
        await session.execute(
            select(FilmWeeklyStat).where(
                FilmWeeklyStat.film_id == film_id,
                FilmWeeklyStat.is_published.is_(True),
            )
        )
    ).scalars().all()

    ranks = [r.rank for r in rows if r.rank is not None and r.rank > 0]
    salles_list = [r.salles for r in rows if r.salles is not None and r.salles > 0]

    career = await session.get(FilmCareerStat, film_id)
    if career is None:
        career = FilmCareerStat(film_id=film_id)
        session.add(career)

    career.best_rank = min(ranks) if ranks else None
    career.total_entrees = sum(int(r.entrees or 0) for r in rows)
    career.total_seances = sum(int(r.seances or 0) for r in rows)
    career.weeks_in_theaters = len(rows)
    career.peak_salles = max(salles_list) if salles_list else None
    career.updated_at = datetime.now(timezone.utc)
    return career


async def upsert_weekly_stats_batch(
    session: AsyncSession,
    *,
    week_key: str,
    week_start_date: date,
    rows: list[dict[str, Any]],
    actor: str,
    source: str = "manual",
    session_duration_seconds: int | None = None,
    notes: str | None = None,
) -> dict[str, Any]:
    """Batch upsert Wednesday box-office rows (`entrees`, `rank`, `salles`, `seances`) with audit logs."""
    updated_count = 0
    created_count = 0
    post_publication_edits = 0
    errors: list[str] = []

    for row in rows:
        film: Film | None = None
        if row.get("film_id"):
            film = await session.get(Film, uuid.UUID(str(row["film_id"])))
        elif row.get("tmdb_id") is not None:
            film = (
                await session.execute(select(Film).where(Film.tmdb_id == int(row["tmdb_id"])))
            ).scalar_one_or_none()

        if film is None:
            errors.append(f"Film introuvable pour la ligne : {row}")
            continue

        existing = (
            await session.execute(
                select(FilmWeeklyStat).where(
                    FilmWeeklyStat.film_id == film.id,
                    FilmWeeklyStat.week_key == week_key,
                )
            )
        ).scalar_one_or_none()

        new_entrees = row.get("entrees")
        new_seances = row.get("seances")
        new_salles = row.get("salles")
        new_rank = row.get("rank")
        new_critic = row.get("critic_score")
        if new_critic is not None and film.critic_score != int(new_critic):
            old_c = film.critic_score
            film.critic_score = int(new_critic)
            film.critic_score_source = "manual"
            _add_audit(
                session,
                actor=actor,
                action="update_film",
                entity_type="film",
                entity_id=str(film.id),
                field_name="critic_score",
                old_value=old_c,
                new_value=int(new_critic),
                notes=notes,
            )

        if existing is None:
            stat = FilmWeeklyStat(
                film_id=film.id,
                week_key=week_key,
                week_start_date=week_start_date,
                entrees=int(new_entrees) if new_entrees is not None else None,
                seances=int(new_seances) if new_seances is not None else None,
                salles=int(new_salles) if new_salles is not None else None,
                rank=int(new_rank) if new_rank is not None else None,
                critic_score_snapshot=film.critic_score,
                source=source,
                is_published=False,
            )
            session.add(stat)
            await session.flush()
            created_count += 1
            _add_audit(
                session,
                actor=actor,
                action="weekly_stats_create",
                entity_type="film_weekly_stats",
                entity_id=str(stat.id),
                new_value={
                    "film_id": str(film.id),
                    "tmdb_id": film.tmdb_id,
                    "week_key": week_key,
                    "entrees": stat.entrees,
                    "seances": stat.seances,
                    "salles": stat.salles,
                    "rank": stat.rank,
                    "source": source,
                },
                after_publication=False,
                session_duration_seconds=session_duration_seconds,
                notes=notes,
            )
        else:
            is_after_pub = bool(existing.is_published)
            field_changes: dict[str, tuple[Any, Any]] = {}
            for col, incoming in (
                ("entrees", new_entrees),
                ("seances", new_seances),
                ("salles", new_salles),
                ("rank", new_rank),
            ):
                if incoming is None:
                    continue
                val_int = int(incoming)
                old_v = getattr(existing, col)
                if old_v != val_int:
                    setattr(existing, col, val_int)
                    field_changes[col] = (old_v, val_int)

            if field_changes:
                existing.source = source
                existing.critic_score_snapshot = film.critic_score
                updated_count += 1
                if is_after_pub:
                    post_publication_edits += 1
                for col, (ov, nv) in field_changes.items():
                    _add_audit(
                        session,
                        actor=actor,
                        action="weekly_stats_correction" if is_after_pub else "weekly_stats_update",
                        entity_type="film_weekly_stats",
                        entity_id=str(existing.id),
                        field_name=col,
                        old_value=ov,
                        new_value=nv,
                        after_publication=is_after_pub,
                        session_duration_seconds=session_duration_seconds,
                        notes=notes,
                    )

        # If release_copies wasn't set yet and film is S1, freeze salles as release_copies
        if film.release_copies is None and new_salles is not None and film.week_number <= 1:
            film.release_copies = int(new_salles)

        career = await recompute_film_career_stats(session, film.id)
        if existing is not None and existing.is_published:
            await sync_film_to_short_catalog(
                session, film, latest_published_stat=existing, career=career
            )

    if session_duration_seconds is not None and session_duration_seconds > 0:
        _add_audit(
            session,
            actor=actor,
            action="pool_session_recorded",
            entity_type="film_weekly_stats",
            entity_id=week_key,
            new_value={
                "created": created_count,
                "updated": updated_count,
                "post_publication_edits": post_publication_edits,
            },
            after_publication=post_publication_edits > 0,
            session_duration_seconds=session_duration_seconds,
            notes=notes,
        )

    return {
        "week_key": week_key,
        "created": created_count,
        "updated": updated_count,
        "post_publication_edits": post_publication_edits,
        "needs_recalc": post_publication_edits > 0,
        "errors": errors,
    }


async def publish_weekly_stats(
    session: AsyncSession,
    *,
    week_key: str,
    actor: str,
    is_recalc: bool = False,
    notes: str | None = None,
) -> dict[str, Any]:
    """Validate & publish weekly stats for `week_key` (or trigger Tape Report recalc post-correction)."""
    now = datetime.now(timezone.utc)
    stats = (
        await session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.week_key == week_key)
        )
    ).scalars().all()

    if not stats:
        raise HTTPException(
            status_code=404,
            detail=f"Aucune statistique saisie pour la semaine {week_key}.",
        )

    already_published = any(s.is_published for s in stats)
    top20_count = 0
    for st in stats:
        st.is_published = True
        st.published_at = now
        if st.rank is not None and 1 <= st.rank <= 20:
            top20_count += 1
        film = await session.get(Film, st.film_id)
        if film is not None:
            career = await recompute_film_career_stats(session, film.id)
            await sync_film_to_short_catalog(
                session, film, latest_published_stat=st, career=career
            )

    action = "recalc_tape_report" if (is_recalc or already_published) else "publish_week"
    _add_audit(
        session,
        actor=actor,
        action=action,
        entity_type="tape_report",
        entity_id=week_key,
        new_value={
            "published_films": len(stats),
            "top20_count": top20_count,
            "is_recalc": bool(is_recalc or already_published),
        },
        after_publication=bool(is_recalc or already_published),
        notes=notes,
    )
    await session.flush()
    return {
        "week_key": week_key,
        "published_films": len(stats),
        "top20_count": top20_count,
        "action": action,
        "published_at": now.isoformat(),
    }


def _parse_int_opt(val: str | None) -> int | None:
    if val is None:
        return None
    cleaned = str(val).strip().replace(" ", "").replace("\u202f", "")
    if not cleaned:
        return None
    return int(float(cleaned))


async def import_csv_or_tsv(
    session: AsyncSession,
    *,
    raw_text: str,
    mode: str,
    actor: str,
    week_key: str | None = None,
    week_start_date: date | None = None,
    session_duration_seconds: int | None = None,
    tmdb_payload_by_id: dict[int, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Import CSV/TSV spreadsheet data in `pool` or `weekly` mode (E1-M4)."""
    cleaned = raw_text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Contenu CSV/TSV vide.")

    sample = cleaned[:2048]
    delimiter = "\t" if "\t" in sample.splitlines()[0] else (";" if ";" in sample.splitlines()[0] else ",")
    reader = csv.DictReader(io.StringIO(cleaned), delimiter=delimiter)
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="En-têtes CSV/TSV manquants.")

    # Normalize headers
    def _norm_row(r: dict[str, Any]) -> dict[str, str]:
        return {str(k).strip().lower(): (str(v).strip() if v is not None else "") for k, v in r.items() if k}

    rows = [_norm_row(r) for r in reader if any(v for v in r.values())]

    if mode == "weekly":
        wk, wed = current_cinema_week_key()
        target_week = week_key or wk
        target_wed = week_start_date or wed
        batch_rows: list[dict[str, Any]] = []
        parse_errors: list[str] = []
        for idx, r in enumerate(rows, start=2):
            try:
                tmdb_id = _parse_int_opt(r.get("tmdb_id") or r.get("id_tmdb"))
                if tmdb_id is None:
                    parse_errors.append(f"Ligne {idx} : tmdb_id manquant")
                    continue
                batch_rows.append(
                    {
                        "tmdb_id": tmdb_id,
                        "entrees": _parse_int_opt(r.get("entrees") or r.get("entrées")),
                        "seances": _parse_int_opt(r.get("seances") or r.get("séances")),
                        "salles": _parse_int_opt(r.get("salles") or r.get("copies")),
                        "rank": _parse_int_opt(r.get("rank") or r.get("rang")),
                        "critic_score": _parse_int_opt(r.get("critic_score") or r.get("score_critique")),
                    }
                )
            except ValueError as exc:
                parse_errors.append(f"Ligne {idx} : {exc}")

        result = await upsert_weekly_stats_batch(
            session,
            week_key=target_week,
            week_start_date=target_wed,
            rows=batch_rows,
            actor=actor,
            source="csv",
            session_duration_seconds=session_duration_seconds,
            notes=f"Import CSV/TSV ({len(batch_rows)} lignes)",
        )
        result["errors"] = parse_errors + result.get("errors", [])
        return result

    if mode == "pool":
        imported = 0
        updated = 0
        errors: list[str] = []
        for idx, r in enumerate(rows, start=2):
            try:
                tmdb_id = _parse_int_opt(r.get("tmdb_id") or r.get("id_tmdb"))
                if tmdb_id is None:
                    errors.append(f"Ligne {idx} : tmdb_id manquant")
                    continue
                rarity = r.get("rarity") or r.get("rarete") or r.get("rareté") or "common"
                copies = _parse_int_opt(r.get("release_copies") or r.get("salles_s1") or r.get("copies"))
                critic = _parse_int_opt(r.get("critic_score") or r.get("score_critique"))
                st = r.get("status") or r.get("statut") or None
                wk_num = _parse_int_opt(r.get("week_number") or r.get("semaine"))
                wv_key = r.get("wave_key") or r.get("vague") or None
                wv_rank = _parse_int_opt(r.get("wave_rank") or r.get("rang_vague"))
                _, created = await import_film_from_tmdb(
                    session,
                    tmdb_id=tmdb_id,
                    actor=actor,
                    rarity=rarity,
                    release_copies=copies,
                    critic_score=critic,
                    film_status=st,
                    week_number=wk_num,
                    wave_key=wv_key,
                    wave_rank=wv_rank,
                    source="csv",
                    tmdb_payload=(tmdb_payload_by_id or {}).get(tmdb_id),
                )
                if created:
                    imported += 1
                else:
                    updated += 1
            except Exception as exc:
                errors.append(f"Ligne {idx} : {exc}")

        if session_duration_seconds is not None and session_duration_seconds > 0:
            _add_audit(
                session,
                actor=actor,
                action="pool_session_recorded",
                entity_type="film",
                entity_id="csv_import",
                new_value={"imported": imported, "updated": updated},
                session_duration_seconds=session_duration_seconds,
            )
        return {"mode": "pool", "imported": imported, "updated": updated, "errors": errors}

    raise HTTPException(status_code=400, detail="mode doit être 'pool' ou 'weekly'.")


async def get_pool_summary(session: AsyncSession) -> dict[str, Any]:
    configs = await get_all_game_configs(session)
    pool_rules = configs.get("pool_rules", {})
    weekly_cfg = configs.get("weekly_metric", {})
    sched_cfg = configs.get("schedule_and_rules", {})
    wk_key, wed_date = current_cinema_week_key()

    status_rows = (
        await session.execute(
            select(Film.status, func.count(Film.id)).group_by(Film.status)
        )
    ).all()
    by_status = {s.value: 0 for s in FilmStatus}
    for st, cnt in status_rows:
        by_status[st] = int(cnt)

    rarity_rows = (
        await session.execute(
            select(Film.current_rarity, func.count(Film.id))
            .where(Film.status.in_(DROPPABLE_FILM_STATUSES))
            .group_by(Film.current_rarity)
        )
    ).all()
    active_by_rarity = {r.value: 0 for r in Rarity}
    for rar, cnt in rarity_rows:
        active_by_rarity[rar] = int(cnt)

    active_total = by_status[FilmStatus.UPCOMING.value] + by_status[FilmStatus.IN_THEATERS.value]

    post_pub_corrections = int(
        (
            await session.execute(
                select(func.count(AdminAuditLog.id)).where(
                    AdminAuditLog.after_publication.is_(True)
                )
            )
        ).scalar()
        or 0
    )
    avg_session_sec = (
        await session.execute(
            select(func.avg(AdminAuditLog.session_duration_seconds)).where(
                AdminAuditLog.session_duration_seconds.is_not(None),
                AdminAuditLog.session_duration_seconds > 0,
            )
        )
    ).scalar()

    return {
        "current_week_key": wk_key,
        "current_week_start_date": wed_date.isoformat(),
        "weekly_metric": weekly_cfg.get("metric", "entrees"),
        "tape_report_publish_mode": sched_cfg.get("tape_report_publish_mode", "manual"),
        "top20_rank_source": sched_cfg.get("top20_rank_source", "manual"),
        "novelty_injection_timing": pool_rules.get("novelty_injection_timing", "tuesday_1701"),
        "auto_archive_min_seances": int(pool_rules.get("auto_archive_min_seances", 80)),
        "active_pool_count": active_total,
        "target_min_films": int(pool_rules.get("target_min_films", 40)),
        "target_max_films": int(pool_rules.get("target_max_films", 60)),
        "by_status": by_status,
        "active_by_rarity": active_by_rarity,
        "post_publication_corrections_count": post_pub_corrections,
        "avg_entry_session_seconds": round(float(avg_session_sec), 1) if avg_session_sec else None,
    }


async def serialize_film_for_admin(
    session: AsyncSession,
    film: Film,
    *,
    week_key: str | None = None,
) -> dict[str, Any]:
    wk = week_key or current_cinema_week_key()[0]
    stat = (
        await session.execute(
            select(FilmWeeklyStat).where(
                FilmWeeklyStat.film_id == film.id,
                FilmWeeklyStat.week_key == wk,
            )
        )
    ).scalar_one_or_none()
    career = await session.get(FilmCareerStat, film.id)
    return {
        "id": str(film.id),
        "tmdb_id": film.tmdb_id,
        "video_id": film.video_id,
        "title": film.title,
        "original_title": film.original_title,
        "tagline": film.tagline,
        "poster_path": film.poster_path,
        "trailer_youtube_key": film.trailer_youtube_key,
        "origin_country": film.origin_country,
        "genres": list(film.genres_json or []),
        "cast": list(film.cast_json or []),
        "directors": list(film.directors_json or []),
        "runtime_minutes": film.runtime_minutes,
        "certification_fr": film.certification_fr,
        "original_language": film.original_language,
        "traits_frozen_at": film.traits_frozen_at.isoformat() if film.traits_frozen_at else None,
        "release_date": film.release_date.isoformat() if film.release_date else None,
        "effective_release_date": (
            film.effective_release_date.isoformat() if film.effective_release_date else None
        ),
        "release_copies": film.release_copies,
        "status": film.status,
        "week_number": film.week_number,
        "current_rarity": film.current_rarity,
        "initial_rarity": film.initial_rarity,
        "rarity_history": list(film.rarity_history_json or []),
        "wave_key": film.wave_key,
        "wave_rank": film.wave_rank,
        "hype_signal": film.hype_signal_json,
        "critic_score": film.critic_score,
        "critic_score_source": film.critic_score_source,
        "archived_at": film.archived_at.isoformat() if film.archived_at else None,
        "last_showing_date": (
            film.last_showing_date.isoformat() if film.last_showing_date else None
        ),
        "source": film.source,
        "weekly_stat": (
            {
                "id": str(stat.id),
                "week_key": stat.week_key,
                "week_start_date": stat.week_start_date.isoformat(),
                "entrees": stat.entrees,
                "seances": stat.seances,
                "salles": stat.salles,
                "rank": stat.rank,
                "source": stat.source,
                "is_published": stat.is_published,
                "published_at": stat.published_at.isoformat() if stat.published_at else None,
            }
            if stat
            else None
        ),
        "career_stats": (
            {
                "best_rank": career.best_rank,
                "total_entrees": career.total_entrees,
                "total_seances": career.total_seances,
                "weeks_in_theaters": career.weeks_in_theaters,
                "peak_salles": career.peak_salles,
            }
            if career
            else None
        ),
    }


def film_rarity_sort_key(film: Film) -> int:
    return RARITY_RANK.get(film.current_rarity, 0)


async def _count_owned_cards_for_film(session: AsyncSession, film: Film) -> int:
    cnt = (
        await session.execute(
            select(func.count(UserCard.id)).where(
                (UserCard.film_id == film.id) | (UserCard.video_id == film.video_id)
            )
        )
    ).scalar()
    return int(cnt or 0)


async def delete_film_from_pool(
    session: AsyncSession,
    *,
    film_id: uuid.UUID,
    actor: str,
    notes: str | None = None,
) -> dict[str, Any]:
    """Hard-delete a film from the pool ONLY if zero players own a copy (otherwise raise 409)."""
    film = await session.get(Film, film_id)
    if film is None:
        raise HTTPException(status_code=404, detail="Film introuvable dans le pool.")

    owned_count = await _count_owned_cards_for_film(session, film)
    if owned_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Impossible de supprimer « {film.title} » : {owned_count} exemplaire(s) "
                "déjà possédé(s) par des joueurs. Passe-le en statut ARCHIVED à la place."
            ),
        )

    snapshot = {
        "tmdb_id": film.tmdb_id,
        "video_id": film.video_id,
        "title": film.title,
        "status": film.status,
        "runtime_minutes": film.runtime_minutes,
    }
    video_id = film.video_id
    fid_str = str(film.id)

    await session.delete(film)
    short = await session.get(ShortCatalog, video_id)
    if short is not None:
        await session.delete(short)

    _add_audit(
        session,
        actor=actor,
        action="delete_film",
        entity_type="film",
        entity_id=fid_str,
        old_value=snapshot,
        notes=notes,
    )
    return {"deleted": True, "film_id": fid_str, **snapshot}


async def bulk_delete_films_from_pool(
    session: AsyncSession,
    *,
    film_ids: list[uuid.UUID] | None,
    under_60_min: bool = False,
    max_runtime_minutes: int | None = None,
    actor: str,
    notes: str | None = None,
) -> dict[str, Any]:
    """Delete selected films or all films strictly below `max_runtime_minutes` (skipping owned films)."""
    runtime_cap = max_runtime_minutes if max_runtime_minutes is not None else (60 if under_60_min else None)
    if runtime_cap is not None:
        targets = (
            await session.execute(
                select(Film).where(
                    Film.runtime_minutes.is_not(None),
                    Film.runtime_minutes < int(runtime_cap),
                )
            )
        ).scalars().all()
    elif film_ids:
        targets = (
            await session.execute(select(Film).where(Film.id.in_(film_ids)))
        ).scalars().all()
    else:
        return {"deleted_count": 0, "skipped_owned_count": 0, "deleted_titles": [], "skipped_titles": []}

    deleted_titles: list[str] = []
    skipped_titles: list[str] = []

    for film in targets:
        owned_count = await _count_owned_cards_for_film(session, film)
        if owned_count > 0:
            skipped_titles.append(film.title)
            continue
        snapshot = {
            "tmdb_id": film.tmdb_id,
            "video_id": film.video_id,
            "title": film.title,
            "runtime_minutes": film.runtime_minutes,
        }
        fid_str = str(film.id)
        vid = film.video_id
        deleted_titles.append(film.title)
        await session.delete(film)
        short = await session.get(ShortCatalog, vid)
        if short is not None:
            await session.delete(short)
        _add_audit(
            session,
            actor=actor,
            action=f"bulk_delete_under_{runtime_cap}" if runtime_cap is not None else "bulk_delete_film",
            entity_type="film",
            entity_id=fid_str,
            old_value=snapshot,
            notes=notes,
        )

    return {
        "deleted_count": len(deleted_titles),
        "skipped_owned_count": len(skipped_titles),
        "deleted_titles": deleted_titles,
        "skipped_titles": skipped_titles,
    }


async def refresh_critic_scores_from_mdblist(
    session: AsyncSession,
    *,
    actor: str,
    only_missing: bool = True,
    film_ids: list[uuid.UUID] | None = None,
) -> dict[str, Any]:
    """Enrich `critic_score` from MDBList (M§2.4: Letterboxd + RT + TMDB over present sources only)."""
    from app.core.config import get_settings

    if not (get_settings().MDBLIST_API_KEY or "").strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MDBLIST_API_KEY est vide dans .env.",
        )

    stmt = select(Film)
    if film_ids:
        stmt = stmt.where(Film.id.in_(film_ids))
    elif only_missing:
        stmt = stmt.where(Film.critic_score.is_(None))
    films = (await session.execute(stmt)).scalars().all()
    if not films:
        return {"checked": 0, "updated": 0, "unchanged": 0, "missing_on_mdblist": 0}

    sem = asyncio.Semaphore(6)
    scores_by_tmdb: dict[int, int | None] = {}

    async def _fetch_score(tid: int) -> None:
        async with sem:
            scores_by_tmdb[tid] = await fetch_mdblist_critic_score(tid)

    await asyncio.gather(*(_fetch_score(f.tmdb_id) for f in films))

    updated = 0
    unchanged = 0
    missing = 0

    for film in films:
        score = scores_by_tmdb.get(film.tmdb_id)
        if score is None:
            missing += 1
            continue
        if film.critic_score != score:
            old_val = film.critic_score
            film.critic_score = score
            film.critic_score_source = "mdblist"
            updated += 1
            staged_rows = (
                await session.execute(
                    select(FilmWeeklyStat).where(
                        FilmWeeklyStat.film_id == film.id,
                        FilmWeeklyStat.is_published.is_(False),
                    )
                )
            ).scalars().all()
            for st_row in staged_rows:
                st_row.critic_score_snapshot = score
            _add_audit(
                session,
                actor=actor,
                action="refresh_critic_score_mdblist",
                entity_type="film",
                entity_id=str(film.id),
                field_name="critic_score",
                old_value=old_val,
                new_value=score,
            )
            career = await session.get(FilmCareerStat, film.id)
            latest_pub = (
                await session.execute(
                    select(FilmWeeklyStat)
                    .where(FilmWeeklyStat.film_id == film.id, FilmWeeklyStat.is_published.is_(True))
                    .order_by(FilmWeeklyStat.week_start_date.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            await sync_film_to_short_catalog(
                session, film, latest_published_stat=latest_pub, career=career
            )
        else:
            unchanged += 1

    return {
        "checked": len(films),
        "updated": updated,
        "unchanged": unchanged,
        "missing_on_mdblist": missing,
    }
