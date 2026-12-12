"""Routes Mon Villageois : GET /api/me/avatar et PUT /api/me/avatar."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas import AvatarConfigIn, AvatarConfigOut, AvatarResponse
from app.services.avatar_service import validate_and_normalize_avatar

router = APIRouter(prefix="/api/me", tags=["avatar"])


@router.get("/avatar", response_model=AvatarResponse)
async def get_my_avatar(user: User = Depends(get_current_user)) -> AvatarResponse:
    """Retourne la configuration persistée du villageois du joueur (ou null si non choisi)."""
    if not user.avatar_json:
        return AvatarResponse(avatar=None)
    return AvatarResponse(avatar=AvatarConfigOut(**user.avatar_json))


@router.put("/avatar", response_model=AvatarResponse)
async def update_my_avatar(
    payload: AvatarConfigIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AvatarResponse:
    """Valide et persiste le personnage du joueur (10 espèces, identité verrouillée après 1er choix, Boby bloqué)."""
    normalized = validate_and_normalize_avatar(
        payload.model_dump(exclude_unset=True),
        existing_avatar=user.avatar_json,
    )
    user.avatar_json = normalized
    await db.commit()
    await db.refresh(user)
    return AvatarResponse(avatar=AvatarConfigOut(**normalized))
