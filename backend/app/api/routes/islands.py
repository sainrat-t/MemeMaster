"""Island visits routes: host snapshot, read-only host collection, destinations & invitations."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_non_guest
from app.db.session import get_db
from app.models.user import User
from app.schemas import UserCardOut
from app.services.island_service import (
    create_island_invitation,
    find_guest,
    get_island_card_detail,
    get_island_inventory,
    get_island_snapshot,
    list_destinations,
    list_my_invitations,
    revoke_island_invitation,
)

router = APIRouter(prefix="/api/islands", tags=["islands"])


class IslandInvitationCreateIn(BaseModel):
    guest_username: str | None = Field(default=None, min_length=1, max_length=64)
    expires_in_hours: int | None = Field(default=None, ge=1, le=24 * 365)
    max_uses: int | None = Field(default=None, ge=1, le=1000)


# --- Host management endpoints (`/me/...` registered before `/{username}`) ----------------------


@router.get("/me/invitations")
async def read_my_invitations(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await list_my_invitations(db, user=user)


@router.post("/me/invitations", status_code=status.HTTP_201_CREATED)
async def create_my_invitation(
    payload: IslandInvitationCreateIn,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await create_island_invitation(
        db,
        host=user,
        guest_username=payload.guest_username,
        expires_in_hours=payload.expires_in_hours,
        max_uses=payload.max_uses,
    )


@router.delete("/me/invitations/{invitation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_invitation(
    invitation_id: uuid.UUID,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await revoke_island_invitation(db, host=user, invitation_id=invitation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me/guest")
async def find_my_guest(
    username: str = Query(min_length=1, max_length=40),
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict | None:
    return await find_guest(db, host=user, username=username)


@router.get("/me/destinations")
async def read_my_destinations(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await list_destinations(db, viewer=user)


# --- Visitor endpoints --------------------------------------------------------------------------


@router.get("/{username}")
async def read_island(
    username: str,
    code: str | None = Query(default=None, max_length=32),
    viewer: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_island_snapshot(db, username=username, viewer=viewer, invite_code=code)


@router.get("/{username}/inventory", response_model=list[UserCardOut])
async def read_island_inventory(
    username: str,
    code: str | None = Query(default=None, max_length=32),
    video_id: str | None = None,
    theme: str | None = None,
    rarity: str | None = None,
    holo_variant: str | None = None,
    early_pull_only: bool = False,
    lost_media_only: bool = False,
    duplicates_only: bool = False,
    limit: int = Query(default=500, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    viewer: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserCardOut]:
    return await get_island_inventory(
        db,
        username=username,
        viewer=viewer,
        invite_code=code,
        video_id=video_id,
        theme=theme,
        rarity=rarity,
        holo_variant=holo_variant,
        early_pull_only=early_pull_only,
        lost_media_only=lost_media_only,
        duplicates_only=duplicates_only,
        limit=limit,
        offset=offset,
    )


@router.get("/{username}/cards/{card_id}", response_model=UserCardOut)
async def read_island_card(
    username: str,
    card_id: uuid.UUID,
    code: str | None = Query(default=None, max_length=32),
    viewer: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserCardOut:
    return await get_island_card_detail(
        db,
        username=username,
        card_id=card_id,
        viewer=viewer,
        invite_code=code,
    )
