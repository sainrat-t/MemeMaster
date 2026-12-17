"""Opt-in Monthly Events API routes (3–4 week thematic leaderboards)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_current_user_optional
from app.db.session import get_db
from app.models.user import User
from app.services.monthly_event_service import (
    get_monthly_event_detail,
    join_monthly_event,
    list_monthly_events,
)

router = APIRouter(prefix="/api/monthly-events", tags=["monthly-events"])


@router.get("")
async def read_monthly_events(
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_monthly_events(db, user=user)


@router.get("/{slug}")
async def read_monthly_event_detail(
    slug: str,
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_monthly_event_detail(db, slug=slug, user=user)


@router.post("/{slug}/join")
async def opt_in_monthly_event(
    slug: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await join_monthly_event(db, slug=slug, user=user)
