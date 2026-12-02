"""Box Sets API routes (§2.5) and box analytics ingestion (§2.6)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_current_user_optional
from app.db.session import get_db
from app.models.box_set import BoxSet
from app.models.user import User
from app.schemas import (
    BoxAnalyticsEventIn,
    BoxPinResponse,
    BoxSetDetailOut,
    BoxSetSummaryOut,
    BoxUnpinResponse,
)
from app.services.box_set_service import (
    get_box_set_detail,
    list_published_box_sets,
    pin_box_set,
    record_box_analytics,
    unpin_box_set,
)

router = APIRouter(prefix="/api", tags=["box-sets"])


@router.get("/box-sets", response_model=list[BoxSetSummaryOut])
async def list_box_sets(
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> list[BoxSetSummaryOut]:
    return await list_published_box_sets(db, user_id=user.id if user else None)


@router.delete("/box-sets/pin", response_model=BoxUnpinResponse)
async def unpin_current_box_set(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoxUnpinResponse:
    return await unpin_box_set(db, user_id=user.id)


@router.get("/box-sets/{slug}", response_model=BoxSetDetailOut)
async def get_box_set(
    slug: str,
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> BoxSetDetailOut:
    return await get_box_set_detail(db, slug=slug, user_id=user.id if user else None)


@router.put("/box-sets/{slug}/pin", response_model=BoxPinResponse)
async def pin_user_box_set(
    slug: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoxPinResponse:
    return await pin_box_set(db, user_id=user.id, slug=slug)


@router.post("/analytics/box-event")
async def ingest_box_analytics_event(
    payload: BoxAnalyticsEventIn,
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> dict:
    box_set_id = None
    if payload.box_slug:
        box = (
            await db.execute(select(BoxSet).where(BoxSet.slug == payload.box_slug))
        ).scalar_one_or_none()
        if box is not None:
            box_set_id = box.id

    await record_box_analytics(
        db,
        user_id=user.id if user else None,
        box_set_id=box_set_id,
        event_name=payload.event,
        payload={**payload.props, **({"slug": payload.box_slug} if payload.box_slug else {})},
    )
    await db.commit()
    return {"ok": True}
