"""Admin Back-Office Pool & Case Config routes (EPIC-01 Phase 1 E1-M3/M4/M5 & EPIC-02 E2-S5)."""

from __future__ import annotations

import asyncio
import uuid
from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_admin
from app.core.constants import CASE_MAX_TIER
from app.db.session import get_db
from app.models.cine_club import MonthlyEvent
from app.models.film import AdminAuditLog, CaseFinish, CaseTier, Film
from app.models.social import Notification
from app.models.user import User
from app.services.auto_pipeline_service import (
    apply_auto_archival_for_week,
    detect_postponed_and_activate_releases,
    ingest_daily_showtimes_for_date,
    ingest_french_release_wave,
    run_auto_lock_tick,
    run_auto_tape_report_tick,
    update_automation_config,
)
from app.services.case_service import (
    compute_effective_case_distribution,
    load_case_finishes,
    load_case_tiers,
    validate_tier_number,
)
from app.services.cinema_tape_report_service import (
    preview_staged_tape_report,
    publish_cinema_tape_report,
)
from app.services.film_pool_service import (
    bulk_delete_films_from_pool,
    current_cinema_week_key,
    delete_film_from_pool,
    get_pool_summary,
    import_csv_or_tsv,
    import_film_from_tmdb,
    preview_tmdb_film,
    publish_weekly_stats,
    refresh_critic_scores_from_mdblist,
    serialize_film_for_admin,
    update_film_pool_fields,
    upsert_weekly_stats_batch,
)
from app.services.lineup_service import lock_week_lineups, prev_cinema_week_key
from app.services.monthly_event_service import create_monthly_event, get_monthly_event_detail
from app.services.playtest_metrics_service import (
    bump_config_version,
    get_current_config_version,
    get_playtest_dashboard,
)
from app.services.tmdb_service import fetch_mdblist_critic_score, fetch_tmdb_movie

router = APIRouter(
    prefix="/api/admin",
    tags=["admin-pool"],
)


def _actor_label(admin_user: User | None) -> str:
    if admin_user is None:
        return "admin_token"
    return admin_user.username or f"admin:{str(admin_user.id)[:8]}"


# --- Pydantic request payloads ---
class ImportFilmItemIn(BaseModel):
    tmdb_id: int = Field(ge=1)
    rarity: str = "common"
    release_copies: int | None = Field(default=None, ge=0)
    critic_score: int | None = Field(default=None, ge=0, le=100)
    status: str | None = None
    week_number: int | None = Field(default=None, ge=0)
    wave_key: str | None = None
    wave_rank: int | None = Field(default=None, ge=1)


class ImportFilmsBatchRequest(BaseModel):
    items: list[ImportFilmItemIn] = Field(min_length=1, max_length=500)


class UpdateFilmPoolRequest(BaseModel):
    current_rarity: str | None = None
    release_copies: int | None = Field(default=None, ge=0)
    critic_score: int | None = Field(default=None, ge=0, le=100)
    status: str | None = None
    effective_release_date: date | None = None
    week_number: int | None = Field(default=None, ge=0)
    wave_key: str | None = None
    wave_rank: int | None = Field(default=None, ge=1)
    last_showing_date: date | None = None
    notes: str | None = Field(default=None, max_length=500)
    session_duration_seconds: int | None = Field(default=None, ge=0)


class BulkDeleteFilmsRequest(BaseModel):
    film_ids: list[uuid.UUID] | None = None
    under_60_min: bool = False
    max_runtime_minutes: int | None = Field(default=None, ge=1, le=240)
    notes: str | None = Field(default=None, max_length=500)


class BulkStatusFilmsRequest(BaseModel):
    film_ids: list[uuid.UUID] = Field(min_length=1, max_length=500)
    status: str
    notes: str | None = Field(default=None, max_length=500)


class RefreshCriticScoresRequest(BaseModel):
    only_missing: bool = True
    film_ids: list[uuid.UUID] | None = None


class WeeklyStatRowIn(BaseModel):
    film_id: uuid.UUID | None = None
    tmdb_id: int | None = Field(default=None, ge=1)
    entrees: int | None = Field(default=None, ge=0)
    seances: int | None = Field(default=None, ge=0)
    salles: int | None = Field(default=None, ge=0)
    rank: int | None = Field(default=None, ge=1)
    critic_score: int | None = Field(default=None, ge=0, le=100)


class WeeklyStatsBatchRequest(BaseModel):
    week_key: str | None = Field(default=None, max_length=16)
    week_start_date: date | None = None
    rows: list[WeeklyStatRowIn] = Field(min_length=1, max_length=300)
    session_duration_seconds: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=500)


class ImportTableRequest(BaseModel):
    mode: Literal["pool", "weekly"]
    raw_text: str = Field(min_length=1)
    week_key: str | None = Field(default=None, max_length=16)
    week_start_date: date | None = None
    session_duration_seconds: int | None = Field(default=None, ge=0)


class PublishWeekRequest(BaseModel):
    is_recalc: bool = False
    notes: str | None = Field(default=None, max_length=500)


class LockWeekRequest(BaseModel):
    lift_fog_immediately: bool = False


class UpdateCaseTierRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=64)
    multi_add: float | None = Field(default=None, ge=0.0, le=10.0)
    multi_times: float | None = Field(default=None, ge=1.0, le=10.0)
    recycle_multiplier: float | None = Field(default=None, ge=1.0, le=100.0)
    drop_budget: float | None = Field(default=None, ge=0.0, le=1.0)


class CreateCaseFinishRequest(BaseModel):
    code: str = Field(min_length=2, max_length=48, pattern=r"^[a-z0-9_]+$")
    tier: int
    display_name: str = Field(min_length=1, max_length=64)
    visual_code: str = Field(min_length=1, max_length=48)
    drop_rate: float = Field(ge=0.0, le=1.0)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True
    is_default_for_tier: bool = False


class UpdateCaseFinishRequest(BaseModel):
    tier: int | None = None
    display_name: str | None = Field(default=None, min_length=1, max_length=64)
    visual_code: str | None = Field(default=None, min_length=1, max_length=48)
    drop_rate: float | None = Field(default=None, ge=0.0, le=1.0)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool | None = None
    is_default_for_tier: bool | None = None


class AutomationConfigPatchRequest(BaseModel):
    weekly_metric: Literal["entrees", "seances"] | None = None
    tape_report_publish_mode: Literal["manual", "auto"] | None = None
    top20_rank_source: Literal["manual", "seances"] | None = None
    novelty_injection_timing: Literal["tuesday_1701", "wednesday_1500"] | None = None
    auto_archive_min_seances: int | None = Field(default=None, ge=0, le=10000)


class AutoIngestWaveRequest(BaseModel):
    target_wednesday: date | None = None


class AutoDailyShowtimesRequest(BaseModel):
    target_date: date | None = None


class AutoMaintenanceRequest(BaseModel):
    week_key: str | None = Field(default=None, max_length=16)
    run_postponed_check: bool = True
    run_archival: bool = True


class AutoTapeReportTickRequest(BaseModel):
    week_key: str | None = Field(default=None, max_length=16)


# --- Pool Back-Office Routes ---
@router.get("/pool/summary")
async def admin_pool_summary(
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_pool_summary(db)


@router.get("/pool/films")
async def admin_pool_list_films(
    film_status: str | None = Query(default=None, alias="status"),
    rarity: str | None = None,
    q: str | None = None,
    week_key: str | None = None,
    limit: int = Query(default=300, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    stmt = select(Film)
    if film_status:
        stmt = stmt.where(Film.status == film_status.upper())
    if rarity:
        stmt = stmt.where(Film.current_rarity == rarity.lower())
    if q and q.strip():
        pat = f"%{q.strip()}%"
        stmt = stmt.where(Film.title.ilike(pat) | Film.original_title.ilike(pat))
    stmt = stmt.order_by(Film.status.asc(), Film.release_date.desc().nullslast(), Film.title.asc())
    films = (await db.execute(stmt.offset(offset).limit(limit))).scalars().all()
    return [await serialize_film_for_admin(db, f, week_key=week_key) for f in films]


@router.get("/pool/tmdb-preview/{tmdb_id}")
async def admin_pool_tmdb_preview(
    tmdb_id: int,
    _admin: User | None = Depends(require_admin),
) -> dict:
    return await preview_tmdb_film(tmdb_id)


@router.post("/pool/films/import", status_code=status.HTTP_201_CREATED)
async def admin_pool_import_films(
    payload: ImportFilmsBatchRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    actor = _actor_label(admin)
    results: list[dict] = []
    errors: list[dict] = []

    # Deduplicate incoming TMDB IDs while preserving order
    unique_items: list[ImportFilmItemIn] = []
    seen_ids: set[int] = set()
    for item in payload.items:
        if item.tmdb_id not in seen_ids:
            seen_ids.add(item.tmdb_id)
            unique_items.append(item)

    # Identify which TMDB IDs are not yet in DB and fetch them in bounded parallel batches
    existing_ids = set(
        (
            await db.execute(
                select(Film.tmdb_id).where(Film.tmdb_id.in_(list(seen_ids)))
            )
        ).scalars().all()
    )
    to_fetch = [item.tmdb_id for item in unique_items if item.tmdb_id not in existing_ids]

    tmdb_payloads: dict[int, dict] = {}
    mdblist_scores: dict[int, int | None] = {}
    fetch_errors: dict[int, str] = {}
    if to_fetch:
        sem = asyncio.Semaphore(6)

        async def _fetch_one(tid: int) -> None:
            async with sem:
                try:
                    tmdb_payloads[tid] = await fetch_tmdb_movie(tid)
                    mdblist_scores[tid] = await fetch_mdblist_critic_score(tid)
                except LookupError as exc:
                    fetch_errors[tid] = str(exc)
                except Exception as exc:
                    fetch_errors[tid] = f"Erreur TMDB : {exc}"

        await asyncio.gather(*(_fetch_one(tid) for tid in to_fetch))

    for item in unique_items:
        if item.tmdb_id in fetch_errors:
            errors.append({"tmdb_id": item.tmdb_id, "error": fetch_errors[item.tmdb_id]})
            continue
        try:
            resolved_critic = (
                item.critic_score
                if item.critic_score is not None
                else mdblist_scores.get(item.tmdb_id)
            )
            film, created = await import_film_from_tmdb(
                db,
                tmdb_id=item.tmdb_id,
                actor=actor,
                rarity=item.rarity,
                release_copies=item.release_copies,
                critic_score=resolved_critic,
                film_status=item.status,
                week_number=item.week_number,
                wave_key=item.wave_key,
                wave_rank=item.wave_rank,
                source="manual",
                tmdb_payload=tmdb_payloads.get(item.tmdb_id),
                fetch_mdblist=False,
            )
            if created and item.critic_score is None and resolved_critic is not None:
                film.critic_score_source = "mdblist"
            results.append(
                {
                    "created": created,
                    "film": await serialize_film_for_admin(db, film),
                }
            )
        except HTTPException as exc:
            errors.append({"tmdb_id": item.tmdb_id, "error": str(exc.detail)})
        except Exception as exc:
            errors.append({"tmdb_id": item.tmdb_id, "error": str(exc)})

    await db.commit()
    return {
        "imported_count": sum(1 for r in results if r["created"]),
        "updated_count": sum(1 for r in results if not r["created"]),
        "results": results,
        "errors": errors,
    }


@router.patch("/pool/films/{film_id}")
async def admin_pool_update_film(
    film_id: uuid.UUID,
    request: Request,
    payload: UpdateFilmPoolRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    # Also inspect raw JSON keys so attempts to mutate frozen traits are explicitly rejected
    raw_body = await request.json()
    updates = payload.model_dump(exclude_unset=True)
    notes = updates.pop("notes", None)
    session_dur = updates.pop("session_duration_seconds", None)
    if isinstance(raw_body, dict):
        for forbidden in (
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
        ):
            if forbidden in raw_body:
                updates[forbidden] = raw_body[forbidden]

    film = await update_film_pool_fields(
        db,
        film_id=film_id,
        updates=updates,
        actor=_actor_label(admin),
        notes=notes,
        session_duration_seconds=session_dur,
    )
    await db.commit()
    return await serialize_film_for_admin(db, film)


@router.delete("/pool/films/{film_id}")
async def admin_pool_delete_film(
    film_id: uuid.UUID,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    res = await delete_film_from_pool(db, film_id=film_id, actor=_actor_label(admin))
    await db.commit()
    return res


@router.post("/pool/films/bulk-delete")
async def admin_pool_bulk_delete_films(
    payload: BulkDeleteFilmsRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    res = await bulk_delete_films_from_pool(
        db,
        film_ids=payload.film_ids,
        under_60_min=payload.under_60_min,
        max_runtime_minutes=payload.max_runtime_minutes,
        actor=_actor_label(admin),
        notes=payload.notes,
    )
    await db.commit()
    return res


@router.post("/pool/films/bulk-status")
async def admin_pool_bulk_status_films(
    payload: BulkStatusFilmsRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    actor = _actor_label(admin)
    updated = 0
    for fid in payload.film_ids:
        await update_film_pool_fields(
            db,
            film_id=fid,
            updates={"status": payload.status},
            actor=actor,
            notes=payload.notes,
        )
        updated += 1
    await db.commit()
    return {"updated_count": updated, "status": payload.status}


@router.post("/pool/films/refresh-critic-scores")
async def admin_pool_refresh_critic_scores(
    payload: RefreshCriticScoresRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or RefreshCriticScoresRequest()
    res = await refresh_critic_scores_from_mdblist(
        db,
        actor=_actor_label(admin),
        only_missing=req.only_missing,
        film_ids=req.film_ids,
    )
    await db.commit()
    return res


@router.post("/pool/weekly-stats")
async def admin_pool_upsert_weekly_stats(
    payload: WeeklyStatsBatchRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    default_wk, default_wed = current_cinema_week_key()
    wk = payload.week_key or default_wk
    wed = payload.week_start_date or default_wed
    res = await upsert_weekly_stats_batch(
        db,
        week_key=wk,
        week_start_date=wed,
        rows=[r.model_dump() for r in payload.rows],
        actor=_actor_label(admin),
        source="manual",
        session_duration_seconds=payload.session_duration_seconds,
        notes=payload.notes,
    )
    await db.commit()
    return res


@router.post("/pool/import-table")
async def admin_pool_import_table(
    payload: ImportTableRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    res = await import_csv_or_tsv(
        db,
        raw_text=payload.raw_text,
        mode=payload.mode,
        actor=_actor_label(admin),
        week_key=payload.week_key,
        week_start_date=payload.week_start_date,
        session_duration_seconds=payload.session_duration_seconds,
    )
    await db.commit()
    return res


@router.post("/pool/weeks/{week_key}/publish")
async def admin_pool_publish_week(
    week_key: str,
    payload: PublishWeekRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or PublishWeekRequest()
    res = await publish_cinema_tape_report(
        db,
        week_key=week_key,
        actor=_actor_label(admin),
        is_recalc=req.is_recalc,
        notes=req.notes,
    )
    await db.commit()
    return res


# --- Sprint 2: Lock Tuesday 17h00, Staged Tape Report, Publish, Recalc & Playtest M§20 (E4-S3, E5-S1..S3, E9-S1) ---
@router.post("/lineups/weeks/{week_key}/lock")
async def admin_lock_week_lineups(
    week_key: str,
    payload: LockWeekRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or LockWeekRequest()
    res = await lock_week_lineups(
        db,
        week_key=week_key,
        actor=_actor_label(admin),
        lift_fog_immediately=req.lift_fog_immediately,
    )
    await db.commit()
    return res


@router.get("/tape-report/weeks/{week_key}/preview")
async def admin_preview_staged_tape_report(
    week_key: str,
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await preview_staged_tape_report(db, week_key=week_key)


@router.post("/tape-report/weeks/{week_key}/publish")
async def admin_publish_tape_report(
    week_key: str,
    payload: PublishWeekRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or PublishWeekRequest()
    res = await publish_cinema_tape_report(
        db,
        week_key=week_key,
        actor=_actor_label(admin),
        is_recalc=req.is_recalc,
        notes=req.notes,
    )
    await db.commit()
    return res


@router.post("/tape-report/weeks/{week_key}/recalculate")
async def admin_recalculate_tape_report(
    week_key: str,
    payload: PublishWeekRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or PublishWeekRequest(is_recalc=True)
    res = await publish_cinema_tape_report(
        db,
        week_key=week_key,
        actor=_actor_label(admin),
        is_recalc=True,
        notes=req.notes or "Recalcul post-correction",
    )
    await db.commit()
    return res


@router.get("/playtest/metrics")
async def admin_playtest_metrics(
    week_key: str | None = None,
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_playtest_dashboard(db, week_key=week_key)


@router.get("/playtest/config-version")
async def admin_playtest_config_version(
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    ver = await get_current_config_version(db)
    return {"config_version": ver}


@router.get("/pool/audit-logs")
async def admin_pool_audit_logs(
    after_publication: bool | None = None,
    entity_type: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    stmt = select(AdminAuditLog)
    if after_publication is not None:
        stmt = stmt.where(AdminAuditLog.after_publication.is_(after_publication))
    if entity_type:
        stmt = stmt.where(AdminAuditLog.entity_type == entity_type)
    stmt = stmt.order_by(AdminAuditLog.created_at.desc()).offset(offset).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": str(r.id),
            "actor": r.actor,
            "action": r.action,
            "entity_type": r.entity_type,
            "entity_id": r.entity_id,
            "field_name": r.field_name,
            "old_value": r.old_value_json,
            "new_value": r.new_value_json,
            "after_publication": r.after_publication,
            "session_duration_seconds": r.session_duration_seconds,
            "notes": r.notes,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


# --- Decoupled Case Tiers & Finishes Admin Config (EPIC-02 E2-S5) ---
@router.get("/cases/tiers")
async def admin_list_case_tiers(
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    tiers = await load_case_tiers(db)
    return [
        {
            "tier": t.tier,
            "code": t.code,
            "display_name": t.display_name,
            "multi_add": t.multi_add,
            "multi_times": t.multi_times,
            "recycle_multiplier": t.recycle_multiplier,
            "drop_budget": t.drop_budget,
        }
        for _, t in sorted(tiers.items())
    ]


@router.put("/cases/tiers/{tier}")
async def admin_update_case_tier(
    tier: int,
    payload: UpdateCaseTierRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    validate_tier_number(tier)
    row = await db.get(CaseTier, tier)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Palier {tier} introuvable.")
    updates = payload.model_dump(exclude_unset=True)
    actor = _actor_label(admin)
    for k, v in updates.items():
        old_v = getattr(row, k)
        if old_v != v:
            setattr(row, k, v)
            db.add(
                AdminAuditLog(
                    actor=actor,
                    action="update_case_tier",
                    entity_type="case_tier",
                    entity_id=str(tier),
                    field_name=k,
                    old_value_json=old_v,
                    new_value_json=v,
                )
            )
    if updates:
        await bump_config_version(
            db, actor=actor, updated_key=f"case_tier:{tier}", new_value=updates
        )
    await db.commit()
    await db.refresh(row)
    return {
        "tier": row.tier,
        "code": row.code,
        "display_name": row.display_name,
        "multi_add": row.multi_add,
        "multi_times": row.multi_times,
        "recycle_multiplier": row.recycle_multiplier,
        "drop_budget": row.drop_budget,
    }


@router.get("/cases/finishes")
async def admin_list_case_finishes(
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    tiers = await load_case_tiers(db)
    finishes = await load_case_finishes(db)
    eff = dict((spec.code, round(prob, 6)) for spec, prob in compute_effective_case_distribution(tiers, finishes))
    return {
        "max_tier": CASE_MAX_TIER,
        "finishes": [
            {
                "code": f.code,
                "tier": f.tier,
                "display_name": f.display_name,
                "visual_code": f.visual_code,
                "drop_rate": f.drop_rate,
                "effective_drop_rate": eff.get(f.code, 0.0),
                "starts_at": f.starts_at.isoformat() if f.starts_at else None,
                "ends_at": f.ends_at.isoformat() if f.ends_at else None,
                "is_active": f.is_active,
                "is_default_for_tier": f.is_default_for_tier,
            }
            for f in finishes
        ],
    }


@router.post("/cases/finishes", status_code=status.HTTP_201_CREATED)
async def admin_create_case_finish(
    payload: CreateCaseFinishRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    validate_tier_number(payload.tier)
    if await db.get(CaseFinish, payload.code) is not None:
        raise HTTPException(status_code=409, detail=f"Le boîtier '{payload.code}' existe déjà.")
    tier_row = await db.get(CaseTier, payload.tier)
    if tier_row is None:
        raise HTTPException(status_code=404, detail=f"Palier {payload.tier} introuvable.")

    finish = CaseFinish(
        code=payload.code,
        tier=payload.tier,
        display_name=payload.display_name,
        visual_code=payload.visual_code,
        drop_rate=payload.drop_rate,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        is_active=payload.is_active,
        is_default_for_tier=payload.is_default_for_tier,
    )
    db.add(finish)
    db.add(
        AdminAuditLog(
            actor=_actor_label(admin),
            action="create_case_finish",
            entity_type="case_finish",
            entity_id=payload.code,
            new_value_json=payload.model_dump(mode="json"),
        )
    )
    await db.commit()
    return {
        "code": finish.code,
        "tier": finish.tier,
        "display_name": finish.display_name,
        "visual_code": finish.visual_code,
        "drop_rate": finish.drop_rate,
        "is_active": finish.is_active,
        "is_default_for_tier": finish.is_default_for_tier,
    }


@router.patch("/cases/finishes/{code}")
async def admin_update_case_finish(
    code: str,
    payload: UpdateCaseFinishRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    finish = await db.get(CaseFinish, code)
    if finish is None:
        raise HTTPException(status_code=404, detail=f"Boîtier '{code}' introuvable.")
    updates = payload.model_dump(exclude_unset=True)
    if "tier" in updates and updates["tier"] is not None:
        validate_tier_number(int(updates["tier"]))
    actor = _actor_label(admin)
    for k, v in updates.items():
        old_v = getattr(finish, k)
        if old_v != v:
            setattr(finish, k, v)
            db.add(
                AdminAuditLog(
                    actor=actor,
                    action="update_case_finish",
                    entity_type="case_finish",
                    entity_id=code,
                    field_name=k,
                    old_value_json=old_v.isoformat() if isinstance(old_v, datetime) else old_v,
                    new_value_json=v.isoformat() if isinstance(v, datetime) else v,
                )
            )
    if updates:
        await bump_config_version(
            db,
            actor=actor,
            updated_key=f"case_finish:{code}",
            new_value=payload.model_dump(exclude_unset=True, mode="json"),
        )
    await db.commit()
    await db.refresh(finish)
    return {
        "code": finish.code,
        "tier": finish.tier,
        "display_name": finish.display_name,
        "visual_code": finish.visual_code,
        "drop_rate": finish.drop_rate,
        "is_active": finish.is_active,
        "is_default_for_tier": finish.is_default_for_tier,
    }


# --- Sprint 6: Phase 2 Automation Config & Jobs (EPIC-01 E1-A3/A4 & EPIC-05 E5-S7) ---
@router.get("/pool/automation-config")
async def admin_get_automation_config(
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await update_automation_config(db, actor="read")


@router.patch("/pool/automation-config")
async def admin_patch_automation_config(
    payload: AutomationConfigPatchRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    res = await update_automation_config(
        db,
        actor=_actor_label(admin),
        weekly_metric=payload.weekly_metric,
        tape_report_publish_mode=payload.tape_report_publish_mode,
        top20_rank_source=payload.top20_rank_source,
        novelty_injection_timing=payload.novelty_injection_timing,
        auto_archive_min_seances=payload.auto_archive_min_seances,
    )
    await db.commit()
    return res


@router.post("/pool/auto/ingest-wave")
async def admin_auto_ingest_wave(
    payload: AutoIngestWaveRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or AutoIngestWaveRequest()
    res = await ingest_french_release_wave(
        db,
        target_wednesday=req.target_wednesday,
        actor=_actor_label(admin),
    )
    await db.commit()
    return res


@router.post("/pool/auto/daily-showtimes")
async def admin_auto_daily_showtimes(
    payload: AutoDailyShowtimesRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    from zoneinfo import ZoneInfo

    req = payload or AutoDailyShowtimesRequest()
    target_d = req.target_date or datetime.now(ZoneInfo("Europe/Paris")).date()
    res = await ingest_daily_showtimes_for_date(
        db,
        target_date=target_d,
        actor=_actor_label(admin),
    )
    await db.commit()
    return res


@router.post("/pool/auto/maintenance")
async def admin_auto_maintenance(
    payload: AutoMaintenanceRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or AutoMaintenanceRequest()
    actor = _actor_label(admin)
    out: dict = {}
    if req.run_postponed_check:
        out["releases"] = await detect_postponed_and_activate_releases(db, actor=actor)
    if req.run_archival:
        curr_wk, _ = current_cinema_week_key()
        prev_wk, _ = prev_cinema_week_key(curr_wk)
        wk = req.week_key or prev_wk
        out["archival"] = await apply_auto_archival_for_week(db, week_key=wk, actor=actor)
    await db.commit()
    return out


@router.post("/tape-report/auto-tick")
async def admin_auto_tape_report_tick(
    payload: AutoTapeReportTickRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or AutoTapeReportTickRequest()
    res = await run_auto_tape_report_tick(
        db,
        week_key=req.week_key,
        actor=_actor_label(admin),
    )
    await db.commit()
    return res


@router.post("/lineups/auto-lock-tick")
async def admin_auto_lock_tick(
    payload: AutoTapeReportTickRequest | None = None,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or AutoTapeReportTickRequest()
    res = await run_auto_lock_tick(
        db,
        week_key=req.week_key,
        actor=_actor_label(admin),
    )
    await db.commit()
    return res


# --- Admin Gifts & Players Management ---
class GrantBonusBoostersRequest(BaseModel):
    scope: Literal["selected", "all_registered", "all"] = "selected"
    user_ids: list[uuid.UUID] = Field(default_factory=list, max_length=500)
    amount: int = Field(ge=1, le=50)
    title: str | None = Field(default=None, max_length=120)
    message: str = Field(min_length=1, max_length=500)


class CreateMonthlyEventRequest(BaseModel):
    slug: str = Field(min_length=2, max_length=64)
    title: str = Field(min_length=2, max_length=120)
    theme_code: str = Field(default="festival", max_length=32)
    subtitle: str = Field(default="", max_length=240)
    description: str = Field(default="", max_length=1000)
    accent_color: str = Field(default="#D49A3A", max_length=16)
    week_keys: list[str] = Field(min_length=1, max_length=5)
    reward_title: str = Field(default="", max_length=120)
    reward_cosmetic_code: str | None = Field(default=None, max_length=64)
    is_active: bool = True


class PatchMonthlyEventRequest(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    subtitle: str | None = Field(default=None, max_length=240)
    description: str | None = Field(default=None, max_length=1000)
    accent_color: str | None = Field(default=None, max_length=16)
    week_keys: list[str] | None = Field(default=None, min_length=1, max_length=5)
    reward_title: str | None = Field(default=None, max_length=120)
    reward_cosmetic_code: str | None = Field(default=None, max_length=64)
    is_active: bool | None = None


@router.get("/players")
async def admin_list_players(
    q: str | None = Query(default=None, max_length=120),
    include_guests: bool = Query(default=True),
    limit: int = Query(default=150, ge=1, le=500),
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    total_players = int((await db.execute(select(func.count(User.id)))).scalar() or 0)
    registered_players = int(
        (await db.execute(select(func.count(User.id)).where(User.is_guest.is_(False)))).scalar()
        or 0
    )
    guest_players = max(0, total_players - registered_players)

    stmt = select(User)
    if not include_guests:
        stmt = stmt.where(User.is_guest.is_(False))
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.username.ilike(pattern),
                User.email.ilike(pattern),
                cast(User.id, String).ilike(pattern),
            )
        )
    stmt = stmt.order_by(
        User.last_seen_at.desc().nullslast(),
        User.created_at.desc(),
    ).limit(limit)

    rows = (await db.execute(stmt)).scalars().all()
    return {
        "total_players": total_players,
        "registered_players": registered_players,
        "guest_players": guest_players,
        "players": [
            {
                "id": str(u.id),
                "username": u.username,
                "email": u.email,
                "is_guest": u.is_guest,
                "role": u.role,
                "bonus_boosters": u.bonus_boosters,
                "booster_charges": u.booster_charges,
                "shards_balance": u.shards_balance,
                "tutorial_completed": u.tutorial_completed,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "last_seen_at": u.last_seen_at.isoformat() if u.last_seen_at else None,
            }
            for u in rows
        ],
    }


@router.post("/gifts/boosters")
async def admin_grant_bonus_boosters(
    payload: GrantBonusBoostersRequest,
    admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    clean_message = payload.message.strip()
    if not clean_message:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Écris un petit message à afficher aux joueurs.",
        )

    clean_title = (payload.title or "").strip()
    if not clean_title:
        plural = "s" if payload.amount > 1 else ""
        clean_title = f"+{payload.amount} pack{plural} bonus offert{plural} !"

    stmt = select(User)
    if payload.scope == "selected":
        unique_ids = list(dict.fromkeys(payload.user_ids))
        if not unique_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Sélectionne au moins un joueur ou choisis un envoi groupé.",
            )
        stmt = stmt.where(User.id.in_(unique_ids))
    elif payload.scope == "all_registered":
        stmt = stmt.where(User.is_guest.is_(False))

    users = (await db.execute(stmt.with_for_update())).scalars().all()
    if not users:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucun joueur correspondant trouvé.",
        )

    recipients: list[dict] = []
    for u in users:
        u.bonus_boosters += payload.amount
        db.add(
            Notification(
                user_id=u.id,
                kind="admin_gift",
                title=clean_title,
                body=clean_message,
                link_path="/open",
                is_read=False,
            )
        )
        recipients.append(
            {
                "id": str(u.id),
                "username": u.username,
                "is_guest": u.is_guest,
                "bonus_boosters": u.bonus_boosters,
            }
        )

    actor = _actor_label(admin)
    db.add(
        AdminAuditLog(
            actor=actor,
            action="grant_bonus_boosters",
            entity_type="gift",
            entity_id=payload.scope,
            field_name="bonus_boosters",
            new_value_json={
                "scope": payload.scope,
                "amount": payload.amount,
                "recipients_count": len(users),
                "total_boosters_granted": len(users) * payload.amount,
                "title": clean_title,
                "message": clean_message,
                "recipient_labels": [
                    u.username or f"Invité #{str(u.id)[:6]}" for u in users[:15]
                ],
            },
            notes=clean_message[:255],
        )
    )

    await db.commit()
    return {
        "granted_count": len(users),
        "amount_per_player": payload.amount,
        "total_boosters_granted": len(users) * payload.amount,
        "title": clean_title,
        "message": clean_message,
        "recipients": recipients,
    }


@router.get("/gifts/history")
async def admin_list_gift_history(
    limit: int = Query(default=25, ge=1, le=100),
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    rows = (
        await db.execute(
            select(AdminAuditLog)
            .where(AdminAuditLog.action == "grant_bonus_boosters")
            .order_by(AdminAuditLog.created_at.desc())
            .limit(limit)
        )
    ).scalars().all()
    out: list[dict] = []
    for row in rows:
        meta = row.new_value_json if isinstance(row.new_value_json, dict) else {}
        out.append(
            {
                "id": str(row.id),
                "created_at": row.created_at.isoformat() if row.created_at else None,
                "actor": row.actor,
                "scope": meta.get("scope", row.entity_id or "selected"),
                "amount": int(meta.get("amount", 0)),
                "recipients_count": int(meta.get("recipients_count", 0)),
                "total_boosters_granted": int(meta.get("total_boosters_granted", 0)),
                "title": str(meta.get("title", "")),
                "message": str(meta.get("message", row.notes or "")),
                "recipient_labels": list(meta.get("recipient_labels", [])),
            }
        )
    return out


@router.post("/monthly-events", status_code=status.HTTP_201_CREATED)
async def admin_create_monthly_event(
    payload: CreateMonthlyEventRequest,
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    ev = await create_monthly_event(
        db,
        slug=payload.slug,
        title=payload.title,
        theme_code=payload.theme_code,
        subtitle=payload.subtitle,
        description=payload.description,
        accent_color=payload.accent_color,
        week_keys=payload.week_keys,
        reward_title=payload.reward_title,
        reward_cosmetic_code=payload.reward_cosmetic_code,
        is_active=payload.is_active,
    )
    return await get_monthly_event_detail(db, slug=ev.slug)


@router.patch("/monthly-events/{slug}")
async def admin_update_monthly_event(
    slug: str,
    payload: PatchMonthlyEventRequest,
    _admin: User | None = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    clean_slug = slug.strip().lower()
    ev = (
        await db.execute(select(MonthlyEvent).where(MonthlyEvent.slug == clean_slug))
    ).scalar_one_or_none()
    if ev is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Événement mensuel introuvable.",
        )
    if payload.title is not None:
        ev.title = payload.title.strip()
    if payload.subtitle is not None:
        ev.subtitle = payload.subtitle.strip()
    if payload.description is not None:
        ev.description = payload.description.strip()
    if payload.accent_color is not None:
        ev.accent_color = payload.accent_color.strip()
    if payload.week_keys is not None:
        clean_weeks = [str(w).strip().upper() for w in payload.week_keys if str(w).strip()]
        ev.week_keys_json = clean_weeks
        ev.start_week_key = clean_weeks[0]
        ev.end_week_key = clean_weeks[-1]
    if payload.reward_title is not None:
        ev.reward_title = payload.reward_title.strip()
    if payload.reward_cosmetic_code is not None:
        ev.reward_cosmetic_code = payload.reward_cosmetic_code
    if payload.is_active is not None:
        ev.is_active = payload.is_active
    await db.commit()
    return await get_monthly_event_detail(db, slug=clean_slug)
