"""EPIC-07 Social routes: Ciné-Clubs, Box-Office Hebdo & Weekly Hall of Fame."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_current_user_optional
from app.db.session import get_db
from app.models.user import User
from app.services.box_office_blog_service import claim_rewards, get_blog
from app.services.cine_club_service import (
    create_cine_club,
    create_hall_note,
    get_box_office_hebdo_summary,
    get_box_office_player_lineup,
    get_cine_club_invite_preview,
    get_cine_club_member_lineup,
    get_cine_club_state_for_user,
    get_weekly_hall_of_fame,
    join_cine_club_by_code,
    list_hall_notes,
)

router = APIRouter(prefix="/api", tags=["cine-club"])


class CreateCineClubRequest(BaseModel):
    name: str = Field(min_length=2, max_length=64)
    start_week_key: str | None = Field(default=None, max_length=16)


class JoinCineClubRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=16)


class CreateHallNoteRequest(BaseModel):
    target_user_id: uuid.UUID
    emoji: str = Field(default="🎬", max_length=16)
    message: str = Field(min_length=1, max_length=140)


@router.get("/cine-club/current")
async def read_current_cine_club(
    club_id: uuid.UUID | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_cine_club_state_for_user(db, user=user, club_id=club_id)


@router.post("/cine-club", status_code=status.HTTP_201_CREATED)
async def create_new_cine_club(
    payload: CreateCineClubRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    club = await create_cine_club(
        db,
        owner=user,
        name=payload.name,
        start_week_key=payload.start_week_key,
    )
    return await get_cine_club_state_for_user(db, user=user, club_id=club.id)


@router.get("/cine-club/invite/{invite_code}")
async def preview_cine_club_invite(
    invite_code: str,
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_cine_club_invite_preview(db, invite_code=invite_code)


@router.post("/cine-club/join")
async def join_cine_club(
    payload: JoinCineClubRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    club = await join_cine_club_by_code(db, user=user, invite_code=payload.invite_code)
    return await get_cine_club_state_for_user(db, user=user, club_id=club.id)


@router.get("/cine-club/{club_id}/members/{member_user_id}/lineup")
async def read_cine_club_member_lineup(
    club_id: uuid.UUID,
    member_user_id: uuid.UUID,
    week_key: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_cine_club_member_lineup(
        db,
        club_id=club_id,
        member_user_id=member_user_id,
        acting_user=user,
        week_key=week_key,
    )


@router.get("/cine-club/{club_id}/hall-notes")
async def read_cine_club_hall_notes(
    club_id: uuid.UUID,
    target_user_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=30, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_hall_notes(
        db,
        club_id=club_id,
        acting_user=user,
        target_user_id=target_user_id,
        limit=limit,
    )


@router.post("/cine-club/{club_id}/hall-notes", status_code=status.HTTP_201_CREATED)
async def post_cine_club_hall_note(
    club_id: uuid.UUID,
    payload: CreateHallNoteRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await create_hall_note(
        db,
        club_id=club_id,
        author=user,
        target_user_id=payload.target_user_id,
        emoji=payload.emoji,
        message=payload.message,
    )


@router.get("/box-office-hebdo")
async def read_box_office_hebdo(
    week_key: str | None = Query(default=None),
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_box_office_hebdo_summary(db, user=user, week_key=week_key)


@router.get("/box-office-hebdo/blog")
async def read_box_office_blog(
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_blog(db, user)


@router.post("/box-office-hebdo/rewards/claim")
async def claim_box_office_rewards(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await claim_rewards(db, user)


@router.get("/box-office-hebdo/lineup/{user_id}")
async def read_box_office_player_lineup(
    user_id: uuid.UUID,
    week_key: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_box_office_player_lineup(db, target_user_id=user_id, week_key=week_key)


@router.get("/hall-of-fame/weekly")
async def read_weekly_hall_of_fame(
    week_key: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_weekly_hall_of_fame(db, week_key=week_key)
