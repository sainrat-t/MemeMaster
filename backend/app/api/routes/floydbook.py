"""FloydBook, the player's profile (M§22.8)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_current_user_optional, require_non_guest
from app.db.session import get_db
from app.models.user import User
from app.schemas import UpdateShowcaseRequest
from app.services.floydbook_service import find_player, get_profile, poke, set_mood
from app.services.showcase_service import update_user_showcase

router = APIRouter(prefix="/api/floydbook", tags=["floydbook"])


class MoodIn(BaseModel):
    mood: str | None = None


@router.get("/me")
async def my_profile(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return await get_profile(db, user, user)


@router.put("/me/album", status_code=status.HTTP_204_NO_CONTENT)
async def set_album(
    payload: UpdateShowcaseRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await update_user_showcase(db, user, payload.card_ids)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/me/mood", status_code=status.HTTP_204_NO_CONTENT)
async def change_mood(
    payload: MoodIn, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> Response:
    await set_mood(db, user, payload.mood)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/players/{username}")
async def player_profile(
    username: str,
    viewer: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_profile(db, await find_player(db, username), viewer)


@router.post("/players/{username}/coup-de-bec", status_code=status.HTTP_204_NO_CONTENT)
async def coup_de_bec(
    username: str, user: User = Depends(require_non_guest), db: AsyncSession = Depends(get_db)
) -> Response:
    await poke(db, user, username)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
