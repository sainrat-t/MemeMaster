"""Quests & Achievements routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas import AchievementOut, ClaimQuestResponse, QuestsListResponse
from app.services.quest_service import (
    claim_quest_reward,
    list_user_achievements,
    list_user_quests,
    reroll_daily_quest,
)

router = APIRouter(prefix="/api", tags=["quests"])


@router.get("/quests", response_model=QuestsListResponse)
async def get_quests(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuestsListResponse:
    return await list_user_quests(db, user.id)


@router.post("/quests/{quest_code}/claim", response_model=ClaimQuestResponse)
async def claim_quest(
    quest_code: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ClaimQuestResponse:
    return await claim_quest_reward(db, user.id, quest_code)


@router.post("/quests/{quest_code}/reroll")
async def reroll_quest(
    quest_code: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    quests_res, new_balance = await reroll_daily_quest(db, user.id, quest_code)
    return {
        "quests": quests_res.quests,
        "daily_bonus": quests_res.daily_bonus,
        "new_shards_balance": new_balance,
    }


@router.get("/achievements", response_model=list[AchievementOut])
async def get_achievements(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[AchievementOut]:
    return await list_user_achievements(db, user.id)
