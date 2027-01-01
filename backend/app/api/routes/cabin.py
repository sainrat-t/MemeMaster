"""« En cabine ! » routes (Émile's projection booth): headphones, daily sessions, results."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.services import cabin_service as cabin

router = APIRouter(prefix="/api/cabin", tags=["cabin"])


class StartSessionRequest(BaseModel):
    machine: int = Field(ge=1, le=5)


class EndSessionRequest(BaseModel):
    passed: list[Annotated[int, Field(ge=0, le=3)]] = Field(min_length=7, max_length=7)
    perfect: int = Field(ge=0, le=200)
    excellent: int = Field(ge=0, le=200)
    good: int = Field(ge=0, le=200)
    misses: int = Field(ge=0, le=5)
    best_streak: int = Field(default=0, ge=0, le=200)
    finished: bool


@router.get("")
async def read_cabin(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await cabin.read_cabin(db, user=user)


@router.get("/logbook")
async def read_logbook(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await cabin.read_logbook(db, user=user)


@router.post("/headphones")
async def post_headphones(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await cabin.take_headphones(db, user=user)


@router.post("/sessions")
async def post_session(
    payload: StartSessionRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    return await cabin.start_session(db, user=user, machine=payload.machine)


@router.post("/sessions/{session_id}")
async def post_session_end(
    session_id: uuid.UUID,
    payload: EndSessionRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await cabin.end_session(db, user=user, session_id=session_id, **payload.model_dump())
