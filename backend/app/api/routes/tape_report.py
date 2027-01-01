"""
Player-facing Tape Report & Web Push Subscription routes (MANIFESTE_GAME_DESIGN.md §19),
plus a dev-only simulation endpoint (`APP_ENV != 'production'`) for testing on a test account
without touching the real catalog.
"""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas import (
    DevSimulateRefreshRequest,
    MarkTapeReportSeenRequest,
    PushNotificationOut,
    PushSubscriptionIn,
    TapeReportOut,
)
from app.services.catalog_refresh_service import simulate_dev_tape_report
from app.services.cinema_tape_report_service import (
    get_player_weekly_tape_report,
    list_published_tape_report_weeks,
)
from app.services.tape_report_share_service import build_published_tape_report_share_png
from app.services.tape_report_service import (
    delete_push_subscription,
    get_pending_tape_report,
    list_user_push_outbox,
    mark_tape_report_seen,
    upsert_push_subscription,
)

router = APIRouter(prefix="/api", tags=["tape-report"])


@router.get("/tape-report/pending", response_model=TapeReportOut)
async def read_pending_tape_report(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TapeReportOut:
    return await get_pending_tape_report(db, user=user)


@router.post("/tape-report/seen")
async def acknowledge_tape_report(
    payload: MarkTapeReportSeenRequest | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    seen_at = await mark_tape_report_seen(
        db,
        user_id=user.id,
        up_to=payload.up_to if payload else None,
    )
    return {"seen_at": seen_at}


@router.post("/tape-report/dev-simulate")
async def dev_simulate_my_tape_report(
    payload: DevSimulateRefreshRequest | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    req = payload or DevSimulateRefreshRequest()
    return await simulate_dev_tape_report(db, payload=req, fallback_user=user)


@router.post("/push/subscribe")
async def subscribe_push(
    payload: PushSubscriptionIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await upsert_push_subscription(db, user=user, payload=payload)


@router.delete("/push/subscribe")
async def unsubscribe_push(
    endpoint: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    removed = await delete_push_subscription(db, user_id=user.id, endpoint=endpoint)
    return {"unsubscribed": removed}


@router.get("/push/outbox", response_model=list[PushNotificationOut])
async def get_my_push_outbox(
    limit: int = Query(default=20, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[PushNotificationOut]:
    return await list_user_push_outbox(db, user_id=user.id, limit=limit)


# --- Cinema Weekly Tape Report Player Routes (EPIC-05 E5-S4 · Air-tight before publication) ---
@router.get("/tape-report/weeks")
async def read_published_tape_report_weeks(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_published_tape_report_weeks(db, user=user)


@router.get("/tape-report/weeks/latest")
async def read_latest_weekly_tape_report(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_player_weekly_tape_report(db, user=user, week_key=None)


@router.get("/tape-report/weeks/latest/share.png")
async def export_latest_tape_report_share_png(
    format: Literal["story", "og"] = Query(default="story"),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    png_bytes, resolved_wk = await build_published_tape_report_share_png(
        db, user=user, week_key=None, fmt=format
    )
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={
            "Content-Disposition": f'inline; filename="filmisland-tape-report-{resolved_wk}-{format}.png"',
            "Cache-Control": "private, max-age=60",
        },
    )


@router.get("/tape-report/weeks/{week_key}/share.png")
async def export_tape_report_share_png_by_key(
    week_key: str,
    format: Literal["story", "og"] = Query(default="story"),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    png_bytes, resolved_wk = await build_published_tape_report_share_png(
        db, user=user, week_key=week_key, fmt=format
    )
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={
            "Content-Disposition": f'inline; filename="filmisland-tape-report-{resolved_wk}-{format}.png"',
            "Cache-Control": "private, max-age=60",
        },
    )


@router.get("/tape-report/weeks/{week_key}")
async def read_weekly_tape_report_by_key(
    week_key: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_player_weekly_tape_report(db, user=user, week_key=week_key)
