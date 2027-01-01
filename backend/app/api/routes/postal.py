"""Postal sorting routes (La Poste / Floyd): daily shifts, score submission, Hall of Fame."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.services import postal_service as postal

router = APIRouter(prefix="/api/postal", tags=["postal"])


class EndShiftRequest(BaseModel):
    sorted_count: int = Field(ge=0, le=200)
    errors_count: int = Field(default=0, ge=0, le=200)
    best_combo: int = Field(default=0, ge=0, le=200)


@router.get("")
async def read_postal(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await postal.read_postal(db, user=user)


@router.post("/stamp")
async def post_stamp(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await postal.take_stamp(db, user=user)


@router.post("/shifts")
async def post_shift(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await postal.start_shift(db, user=user)


@router.post("/shifts/{shift_id}")
async def post_shift_end(
    shift_id: uuid.UUID,
    payload: EndShiftRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await postal.end_shift(
        db,
        user=user,
        shift_id=shift_id,
        sorted_count=payload.sorted_count,
        errors_count=payload.errors_count,
        best_combo=payload.best_combo,
    )
