"""Booster opening, recharge status, and opening history routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.game_config import get_game_config
from app.db.session import get_db
from app.models.catalog import StickerDefinition
from app.models.game import BoosterOpening
from app.models.user import User
from app.schemas import (
    BoosterOpeningOut,
    BoosterStatusOut,
    OpenBoosterRequest,
    StickerDefinitionOut,
)
from app.services.booster_service import (
    get_booster_status,
    get_tutorial_eligible_themes,
    open_booster_atomic,
)
from app.services.sticker_service import serialize_sticker_definition

router = APIRouter(prefix="/api/boosters", tags=["boosters"])


@router.get("/status", response_model=BoosterStatusOut)
async def booster_status(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoosterStatusOut:
    return await get_booster_status(db, user)


@router.post("/open", response_model=BoosterOpeningOut)
async def open_booster(
    payload: OpenBoosterRequest | None = None,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BoosterOpeningOut:
    req = payload or OpenBoosterRequest()
    return await open_booster_atomic(
        db,
        user_id=user.id,
        booster_type=req.booster_type,
        payment_mode=req.payment_mode,
    )


@router.get("/history")
async def booster_history(
    limit: int = 20,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    rows = (
        await db.execute(
            select(BoosterOpening)
            .where(BoosterOpening.user_id == user.id)
            .order_by(BoosterOpening.opened_at.desc())
            .limit(min(limit, 100))
        )
    ).scalars().all()
    return [
        {
            "id": str(r.id),
            "booster_type": r.booster_type,
            "source": r.source,
            "is_god_pack": r.is_god_pack,
            "cards": r.cards_json,
            "opened_at": r.opened_at.isoformat(),
        }
        for r in rows
    ]


@router.get("/stickers", response_model=list[StickerDefinitionOut])
async def list_sticker_drop_table(
    db: AsyncSession = Depends(get_db),
) -> list[StickerDefinitionOut]:
    weekly_cfg = await get_game_config(db, "weekly_metric")
    metric = str(weekly_cfg.get("metric", "entrees"))
    rows = (
        await db.execute(
            select(StickerDefinition).order_by(
                StickerDefinition.pool_type.asc(), StickerDefinition.code.asc()
            )
        )
    ).scalars().all()
    return [serialize_sticker_definition(r, weekly_metric=metric) for r in rows]


@router.get("/tutorial-themes")
async def list_tutorial_eligible_themes(
    db: AsyncSession = Depends(get_db),
) -> dict[str, list[str]]:
    """Return theme codes eligible for Tutorial Pack #2 (>=5 active cards, >=1 active Epic)."""
    themes = await get_tutorial_eligible_themes(db)
    return {"themes": themes}
