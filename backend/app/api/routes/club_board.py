"""Ciné-Club board routes (M§11.3): my clubs, post-its, leaving."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.services import club_board_service as board

router = APIRouter(prefix="/api/cine-club", tags=["cine-club"])


class PinNoteRequest(BaseModel):
    x: int
    y: int
    message: str = Field(min_length=1, max_length=140)


@router.get("/mine")
async def read_my_clubs(
    week_key: str | None = Query(default=None, max_length=16),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await board.list_my_clubs(db, user=user, week_key=week_key)


@router.get("/{club_id}/board")
async def read_board(
    club_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await board.get_club_board(db, user=user, club_id=club_id)


@router.post("/{club_id}/board/seen", status_code=status.HTTP_204_NO_CONTENT)
async def post_board_seen(
    club_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await board.mark_board_seen(db, user=user, club_id=club_id)


@router.post("/{club_id}/board", status_code=status.HTTP_201_CREATED)
async def post_note(
    club_id: uuid.UUID,
    payload: PinNoteRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await board.pin_note(
        db, user=user, club_id=club_id, x=payload.x, y=payload.y, message=payload.message
    )


@router.delete("/{club_id}/board/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(
    club_id: uuid.UUID,
    note_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await board.remove_note(db, user=user, club_id=club_id, note_id=note_id)


@router.post("/{club_id}/leave", status_code=status.HTTP_204_NO_CONTENT)
async def leave(
    club_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await board.leave_club(db, user=user, club_id=club_id)
