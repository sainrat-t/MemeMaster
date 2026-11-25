"""Public Trainer Showcase routes (/@username, /@username/export.png & /api/showcase)."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_non_guest
from app.db.session import get_db
from app.models.user import User
from app.schemas import ShowcaseOut, UpdateShowcaseRequest
from app.services.showcase_service import (
    buy_showcase_slot_atomic,
    get_public_showcase,
    render_showcase_png,
    update_user_showcase,
)

router = APIRouter(tags=["showcase"])


@router.post("/api/showcase/slots/buy")
async def buy_showcase_slot(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await buy_showcase_slot_atomic(db, user.id)


@router.put("/api/showcase", response_model=ShowcaseOut)
async def set_showcase(
    payload: UpdateShowcaseRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> ShowcaseOut:
    return await update_user_showcase(db, user, payload.card_ids)


@router.get("/@{username}", response_model=ShowcaseOut)
@router.get("/api/showcase/{username}", response_model=ShowcaseOut)
async def public_showcase_json(
    username: str,
    db: AsyncSession = Depends(get_db),
) -> ShowcaseOut:
    return await get_public_showcase(db, username)


@router.get("/@{username}/export.png")
@router.get("/api/showcase/{username}/export.png")
async def public_showcase_png(
    username: str,
    format: Literal["story", "og"] = Query(default="og"),
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    showcase = await get_public_showcase(db, username)
    png_path = render_showcase_png(showcase, fmt=format)
    return FileResponse(png_path, media_type="image/png")
