"""Admin Back-Office routes: Curation Supervision, Channels, Special Editions & Game Config."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_admin
from app.core.game_config import get_all_game_configs
from app.db.session import get_db
from app.models.catalog import CurationBatch, StickerDefinition
from app.models.user import User
from app.schemas import (
    AssignBatchShortsRequest,
    BatchReviewShortsRequest,
    CatalogRefreshRunOut,
    CatalogRefreshStatusOut,
    CreateAdminShortRequest,
    CreateChannelRequest,
    CreateCurationBatchRequest,
    CreateSpecialEditionRequest,
    DevSimulateRefreshRequest,
    PublishCurationBatchRequest,
    ReviewShortRequest,
    ReviewSubmissionAdminRequest,
    RunCatalogRefreshRequest,
    ShortMetaOut,
    SpecialEditionOut,
    StickerDefinitionOut,
    UpdateChannelStatusRequest,
    UpdateCurationBatchRequest,
    UpdateGameConfigRequest,
    UpdateStickerRequest,
)
from app.services.sticker_service import serialize_sticker_definition
from app.services.catalog_refresh_service import (
    get_catalog_refresh_status,
    run_catalog_refresh,
    simulate_dev_tape_report,
)
from app.services.tape_report_service import get_copies_left_map
from app.services.admin_service import (
    assign_shorts_to_batch,
    batch_review_shorts_admin,
    create_channel_admin,
    create_curation_batch,
    create_short_admin,
    create_special_edition_admin,
    delete_curation_batch,
    get_curation_stats,
    list_curation_batches,
    list_curation_channels,
    list_curation_shorts,
    list_curation_submissions,
    list_special_editions_admin,
    publish_curation_batch,
    review_short_admin,
    review_submission_admin,
    update_channel_status_admin,
    update_curation_batch,
    update_game_config_admin,
)
from app.services.card_presenter import serialize_short

router = APIRouter(
    prefix="/api/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


@router.get("/curation/stats")
async def admin_curation_stats(db: AsyncSession = Depends(get_db)) -> dict:
    return await get_curation_stats(db)


@router.get("/curation/shorts")
async def admin_list_shorts(
    short_status: str | None = Query(default="pending_review", alias="status"),
    theme: str | None = None,
    rarity: str | None = None,
    channel_id: str | None = None,
    release_batch_id: str | None = None,
    q: str | None = None,
    min_score: float | None = None,
    max_score: float | None = None,
    sort: str = Query(default="newest"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    shorts = await list_curation_shorts(
        db,
        short_status=short_status,
        theme=theme,
        rarity=rarity,
        channel_id=channel_id,
        release_batch_id=release_batch_id,
        q=q,
        min_score=min_score,
        max_score=max_score,
        sort=sort,
        limit=limit,
        offset=offset,
    )
    discoverer_ids = list({s.discovered_by_user_id for s in shorts if s.discovered_by_user_id})
    discoverer_map: dict[uuid.UUID, str | None] = {}
    if discoverer_ids:
        u_rows = (
            await db.execute(select(User).where(User.id.in_(discoverer_ids)))
        ).scalars().all()
        discoverer_map = {u.id: u.username for u in u_rows}

    batch_ids = list({s.release_batch_id for s in shorts if s.release_batch_id})
    batch_map: dict[uuid.UUID, str] = {}
    if batch_ids:
        b_rows = (
            await db.execute(select(CurationBatch).where(CurationBatch.id.in_(batch_ids)))
        ).scalars().all()
        batch_map = {b.id: b.name for b in b_rows}

    copies_map = await get_copies_left_map(db, (s.video_id for s in shorts))

    return [
        {
            **serialize_short(
                s,
                proposed_by_username=discoverer_map.get(s.discovered_by_user_id)
                if s.discovered_by_user_id
                else None,
                copies_left=copies_map.get(s.video_id, 0),
            ).model_dump(mode="json"),
            "raw_title": "" if s.status == "lost_media" else s.raw_title,
            "ai_quality_score": s.ai_quality_score,
            "ai_verdict_json": None if s.status == "lost_media" else s.ai_verdict_json,
            "discovered_by_user_id": str(s.discovered_by_user_id)
            if s.discovered_by_user_id
            else None,
            "release_batch_id": str(s.release_batch_id) if s.release_batch_id else None,
            "release_batch_name": batch_map.get(s.release_batch_id) if s.release_batch_id else None,
            "created_at": s.created_at.isoformat() if s.created_at else None,
            "stats_updated_at": s.stats_updated_at.isoformat() if s.stats_updated_at else None,
        }
        for s in shorts
    ]


@router.post("/curation/shorts", status_code=status.HTTP_201_CREATED)
async def admin_create_short(
    payload: CreateAdminShortRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    s = await create_short_admin(db, payload)
    batch_name = None
    if s.release_batch_id:
        b = await db.get(CurationBatch, s.release_batch_id)
        batch_name = b.name if b else None
    return {
        **serialize_short(s).model_dump(mode="json"),
        "raw_title": s.raw_title,
        "ai_quality_score": s.ai_quality_score,
        "ai_verdict_json": s.ai_verdict_json,
        "discovered_by_user_id": None,
        "release_batch_id": str(s.release_batch_id) if s.release_batch_id else None,
        "release_batch_name": batch_name,
        "created_at": s.created_at.isoformat() if s.created_at else None,
        "stats_updated_at": s.stats_updated_at.isoformat() if s.stats_updated_at else None,
    }


@router.post("/curation/shorts/batch-review")
async def admin_batch_review_shorts(
    payload: BatchReviewShortsRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await batch_review_shorts_admin(
        db,
        video_ids=payload.video_ids,
        decision=payload.decision,
        theme=payload.theme,
        rejection_reason=payload.rejection_reason,
        release_batch_id=payload.release_batch_id,
        clear_release_batch=payload.clear_release_batch,
    )


@router.post("/curation/shorts/{video_id}/review", response_model=ShortMetaOut)
async def admin_review_short(
    video_id: str,
    payload: ReviewShortRequest,
    db: AsyncSession = Depends(get_db),
) -> ShortMetaOut:
    short = await review_short_admin(
        db,
        video_id=video_id,
        decision=payload.decision,
        clean_title=payload.clean_title,
        theme=payload.theme,
        tag=payload.tag,
        current_rarity=payload.current_rarity,
        rejection_reason=payload.rejection_reason,
        release_batch_id=payload.release_batch_id,
        clear_release_batch=payload.clear_release_batch,
    )
    return serialize_short(short)


@router.get("/curation/batches")
async def admin_list_batches(
    batch_status: str | None = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_curation_batches(db, batch_status=batch_status)


@router.post("/curation/batches", status_code=status.HTTP_201_CREATED)
async def admin_create_batch(
    payload: CreateCurationBatchRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await create_curation_batch(db, payload)


@router.patch("/curation/batches/{batch_id}")
async def admin_update_batch(
    batch_id: uuid.UUID,
    payload: UpdateCurationBatchRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await update_curation_batch(db, batch_id, payload)


@router.post("/curation/batches/{batch_id}/shorts")
async def admin_assign_batch_shorts(
    batch_id: uuid.UUID,
    payload: AssignBatchShortsRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await assign_shorts_to_batch(db, batch_id, payload)


@router.post("/curation/batches/{batch_id}/publish")
async def admin_publish_batch(
    batch_id: uuid.UUID,
    payload: PublishCurationBatchRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await publish_curation_batch(db, batch_id, payload)


@router.delete("/curation/batches/{batch_id}")
async def admin_delete_batch(
    batch_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await delete_curation_batch(db, batch_id)


@router.get("/curation/channels")
async def admin_list_channels(
    channel_status: str | None = Query(default=None, alias="status"),
    theme: str | None = None,
    q: str | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_curation_channels(
        db,
        channel_status=channel_status,
        theme=theme,
        q=q,
        limit=limit,
    )


@router.post("/curation/channels", status_code=status.HTTP_201_CREATED)
async def admin_create_channel(
    payload: CreateChannelRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await create_channel_admin(db, payload)


@router.post("/curation/channels/{channel_id}/status")
async def admin_update_channel_status(
    channel_id: str,
    payload: UpdateChannelStatusRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await update_channel_status_admin(
        db,
        channel_id=channel_id,
        new_status=payload.status,
        approve_pending_shorts=payload.approve_pending_shorts,
    )


@router.get("/curation/submissions")
async def admin_list_submissions(
    submission_status: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_curation_submissions(
        db,
        submission_status=submission_status,
        limit=limit,
    )


@router.post("/curation/submissions/{submission_id}/review")
async def admin_review_submission(
    submission_id: uuid.UUID,
    payload: ReviewSubmissionAdminRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await review_submission_admin(
        db,
        submission_id=submission_id,
        decision=payload.decision,
        clean_title=payload.clean_title,
        channel_title=payload.channel_title,
        theme=payload.theme,
        tag=payload.tag,
        rejection_reason=payload.rejection_reason,
    )


@router.post(
    "/special-editions",
    response_model=SpecialEditionOut,
    status_code=status.HTTP_201_CREATED,
)
async def admin_create_special_edition(
    payload: CreateSpecialEditionRequest,
    db: AsyncSession = Depends(get_db),
) -> SpecialEditionOut:
    return await create_special_edition_admin(db, payload)


@router.get("/special-editions", response_model=list[SpecialEditionOut])
async def admin_list_special_editions(
    db: AsyncSession = Depends(get_db),
) -> list[SpecialEditionOut]:
    return await list_special_editions_admin(db)


@router.get("/config")
async def admin_get_config(db: AsyncSession = Depends(get_db)) -> dict[str, dict]:
    return await get_all_game_configs(db)


@router.put("/config/{key}")
async def admin_update_config(
    key: str,
    payload: UpdateGameConfigRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await update_game_config_admin(
        db,
        key=key,
        value_json=payload.value_json,
        description=payload.description,
    )


@router.get("/stickers", response_model=list[StickerDefinitionOut])
async def admin_list_stickers(
    db: AsyncSession = Depends(get_db),
) -> list[StickerDefinitionOut]:
    rows = (
        await db.execute(
            select(StickerDefinition).order_by(
                StickerDefinition.pool_type.asc(), StickerDefinition.code.asc()
            )
        )
    ).scalars().all()
    return [serialize_sticker_definition(r) for r in rows]


@router.patch("/stickers/{code}", response_model=StickerDefinitionOut)
async def admin_update_sticker(
    code: str,
    payload: UpdateStickerRequest,
    db: AsyncSession = Depends(get_db),
) -> StickerDefinitionOut:
    sticker = await db.get(StickerDefinition, code)
    if sticker is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sticker not found")
    updates = payload.model_dump(exclude_unset=True)
    for field_name, val in updates.items():
        setattr(sticker, field_name, val)
    await db.commit()
    await db.refresh(sticker)
    return serialize_sticker_definition(sticker)


# ---------------- Catalog Refresh & Tape Report Admin Controls (§19.1) ----------------
@router.get("/catalog-refresh/status", response_model=CatalogRefreshStatusOut)
async def admin_catalog_refresh_status(
    db: AsyncSession = Depends(get_db),
) -> CatalogRefreshStatusOut:
    return await get_catalog_refresh_status(db)


@router.post("/catalog-refresh/run", response_model=CatalogRefreshRunOut)
async def admin_run_catalog_refresh(
    payload: RunCatalogRefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> CatalogRefreshRunOut:
    req = payload or RunCatalogRefreshRequest()
    return await run_catalog_refresh(
        db,
        triggered_by="admin",
        is_simulation=False,
        offline_mock=req.offline_mock,
    )


@router.post("/catalog-refresh/simulate")
async def admin_simulate_catalog_refresh(
    payload: DevSimulateRefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or DevSimulateRefreshRequest()
    return await simulate_dev_tape_report(db, payload=req)
