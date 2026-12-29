"""Fishing routes (M§22.9): Joseph's rod, casting, what came up."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.services import fishing_service as fishing

router = APIRouter(prefix="/api/fishing", tags=["fishing"])


class EndCastRequest(BaseModel):
    species: str | None = Field(default=None, max_length=24)
    depth: int = Field(ge=0, lt=fishing.FLOORS * fishing.FLOOR_METERS)


@router.get("")
async def read_fishing(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await fishing.read_fishing(db, user=user)


@router.get("/catches")
async def read_catches(
    species: str | None = None, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> list[dict]:
    return await fishing.read_catches(db, user=user, species=species)


@router.post("/rod")
async def post_rod(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await fishing.take_rod(db, user=user)


@router.post("/casts")
async def post_cast(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await fishing.cast_line(db, user=user)


@router.post("/casts/{cast_id}")
async def post_cast_end(
    cast_id: uuid.UUID,
    payload: EndCastRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await fishing.end_cast(db, user=user, cast_id=cast_id, species=payload.species, depth=payload.depth)
