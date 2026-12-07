"""Quests (Daily & Weekly) & Achievements service."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    OBSOLETE_SHORTS_ACHIEVEMENT_CODES,
    QuestFrequency,
    ShardLedgerMotif,
)
from app.core.game_config import get_game_config
from app.models.game import Achievement, Quest, UserAchievement, UserDailyQuestBonus, UserQuest
from app.models.user import User
from app.schemas import (
    AchievementOut,
    ClaimQuestResponse,
    DailyQuestBonusOut,
    QuestsListResponse,
    UserQuestOut,
)
from app.services.ledger_service import record_shard_movement


def period_key_for_frequency(frequency: str, now: datetime | None = None) -> str:
    ref = now or datetime.now(timezone.utc)
    if frequency == QuestFrequency.DAILY.value:
        return ref.strftime("%Y-%m-%d")
    iso_year, iso_week, _ = ref.isocalendar()
    return f"{iso_year}-W{iso_week:02d}"


async def record_quest_progress(
    session: AsyncSession,
    user_id: uuid.UUID,
    action_type: str,
    amount: int = 1,
    action_param: str | None = None,
    now: datetime | None = None,
) -> None:
    """Increment matching active quests for the current daily/weekly period (caller manages commit)."""
    if amount <= 0:
        return
    ref = now or datetime.now(timezone.utc)
    q_res = await session.execute(
        select(Quest).where(Quest.is_active.is_(True), Quest.action_type == action_type)
    )
    quests = q_res.scalars().all()
    for quest in quests:
        if quest.action_param is not None and quest.action_param != action_param:
            continue
        pkey = period_key_for_frequency(quest.frequency, ref)
        uq_res = await session.execute(
            select(UserQuest).where(
                UserQuest.user_id == user_id,
                UserQuest.quest_id == quest.id,
                UserQuest.period_key == pkey,
            )
        )
        uq = uq_res.scalar_one_or_none()
        if uq is None:
            uq = UserQuest(
                user_id=user_id,
                quest_id=quest.id,
                period_key=pkey,
                progress=min(quest.target, amount),
                target=quest.target,
            )
            session.add(uq)
        else:
            uq.progress = min(uq.target, uq.progress + amount)


async def unlock_achievement(
    session: AsyncSession,
    user: User,
    achievement_code: str,
) -> bool:
    """Idempotently unlocks an achievement and credits its rewards (caller manages commit)."""
    if achievement_code in OBSOLETE_SHORTS_ACHIEVEMENT_CODES:
        return False
    existing = await session.get(UserAchievement, (user.id, achievement_code))
    if existing is not None:
        return False
    ach = await session.get(Achievement, achievement_code)
    if ach is None:
        return False

    session.add(UserAchievement(user_id=user.id, achievement_code=achievement_code))
    if ach.reward_shards > 0:
        user.shards_balance += ach.reward_shards
        record_shard_movement(
            session,
            user_id=user.id,
            delta=ach.reward_shards,
            balance_after=user.shards_balance,
            motif=ShardLedgerMotif.QUETE.value,
            ref_id=f"achievement:{achievement_code}",
        )
    if ach.reward_boosters > 0:
        user.bonus_boosters += ach.reward_boosters
    return True


async def list_user_quests(
    session: AsyncSession,
    user_id: uuid.UUID,
    now: datetime | None = None,
) -> QuestsListResponse:
    ref = now or datetime.now(timezone.utc)
    q_res = await session.execute(select(Quest).where(Quest.is_active.is_(True)))
    quests = q_res.scalars().all()

    out: list[UserQuestOut] = []
    for quest in quests:
        pkey = period_key_for_frequency(quest.frequency, ref)
        uq_res = await session.execute(
            select(UserQuest).where(
                UserQuest.user_id == user_id,
                UserQuest.quest_id == quest.id,
                UserQuest.period_key == pkey,
            )
        )
        uq = uq_res.scalar_one_or_none()
        progress = uq.progress if uq else 0
        claimed = bool(uq and uq.claimed_at is not None)
        out.append(
            UserQuestOut(
                code=quest.code,
                title=quest.title,
                description=quest.description,
                frequency=quest.frequency,
                period_key=pkey,
                progress=progress,
                target=quest.target,
                completed=progress >= quest.target,
                claimed=claimed,
                reward_shards=quest.reward_shards,
                reward_boosters=quest.reward_boosters,
            )
        )

    daily_quests = [q for q in out if q.frequency == QuestFrequency.DAILY.value]
    daily_pkey = period_key_for_frequency(QuestFrequency.DAILY.value, ref)
    eco = await get_game_config(session, "economy")
    bonus_reward = int(eco.get("daily_set_bonus_shards", 50))
    bonus_row = (
        await session.execute(
            select(UserDailyQuestBonus.id).where(
                UserDailyQuestBonus.user_id == user_id,
                UserDailyQuestBonus.period_key == daily_pkey,
            )
        )
    ).scalar_one_or_none()

    return QuestsListResponse(
        quests=out,
        daily_bonus=DailyQuestBonusOut(
            claimed=sum(1 for q in daily_quests if q.claimed),
            target=len(daily_quests),
            reward_shards=bonus_reward,
            granted=bonus_row is not None,
        ),
    )


async def claim_quest_reward(
    session: AsyncSession,
    user_id: uuid.UUID,
    quest_code: str,
    now: datetime | None = None,
) -> ClaimQuestResponse:
    ref = now or datetime.now(timezone.utc)
    q_res = await session.execute(
        select(Quest).where(Quest.code == quest_code, Quest.is_active.is_(True))
    )
    quest = q_res.scalar_one_or_none()
    if quest is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quête introuvable.")

    pkey = period_key_for_frequency(quest.frequency, ref)
    user_res = await session.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = user_res.scalar_one()

    uq_res = await session.execute(
        select(UserQuest)
        .where(
            UserQuest.user_id == user_id,
            UserQuest.quest_id == quest.id,
            UserQuest.period_key == pkey,
        )
        .with_for_update(of=UserQuest)
    )
    uq = uq_res.scalar_one_or_none()
    if uq is None or uq.progress < uq.target:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="L'objectif de la quête n'est pas encore atteint.",
        )
    if uq.claimed_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Récompense déjà réclamée pour cette période.",
        )

    uq.claimed_at = ref
    if quest.reward_shards > 0:
        user.shards_balance += quest.reward_shards
        record_shard_movement(
            session,
            user_id=user.id,
            delta=quest.reward_shards,
            balance_after=user.shards_balance,
            motif=ShardLedgerMotif.QUETE.value,
            ref_id=f"{quest.code}:{pkey}",
        )
    user.bonus_boosters += quest.reward_boosters
    await session.flush()

    bonus_shards = 0
    if quest.frequency == QuestFrequency.DAILY.value:
        active_daily_ids = (
            await session.execute(
                select(Quest.id).where(
                    Quest.is_active.is_(True),
                    Quest.frequency == QuestFrequency.DAILY.value,
                )
            )
        ).scalars().all()
        if active_daily_ids:
            claimed_daily_count = (
                await session.execute(
                    select(func.count(UserQuest.id)).where(
                        UserQuest.user_id == user_id,
                        UserQuest.period_key == pkey,
                        UserQuest.quest_id.in_(active_daily_ids),
                        UserQuest.claimed_at.is_not(None),
                    )
                )
            ).scalar() or 0
            if claimed_daily_count >= len(active_daily_ids):
                eco = await get_game_config(session, "economy")
                configured_bonus = int(eco.get("daily_set_bonus_shards", 50))
                if configured_bonus > 0:
                    inserted_bonus_id = (
                        await session.execute(
                            pg_insert(UserDailyQuestBonus)
                            .values(
                                id=uuid.uuid4(),
                                user_id=user_id,
                                period_key=pkey,
                                reward_shards=configured_bonus,
                                granted_at=ref,
                            )
                            .on_conflict_do_nothing(
                                constraint="uq_user_daily_quest_bonus_period"
                            )
                            .returning(UserDailyQuestBonus.id)
                        )
                    ).scalar_one_or_none()
                    if inserted_bonus_id is not None:
                        bonus_shards = configured_bonus
                        user.shards_balance += bonus_shards
                        record_shard_movement(
                            session,
                            user_id=user.id,
                            delta=bonus_shards,
                            balance_after=user.shards_balance,
                            motif=ShardLedgerMotif.QUETE.value,
                            ref_id=f"daily_bonus:{pkey}",
                        )

    await session.commit()

    return ClaimQuestResponse(
        quest_code=quest.code,
        reward_shards=quest.reward_shards,
        bonus_shards=bonus_shards,
        reward_boosters=quest.reward_boosters,
        new_shards_balance=user.shards_balance,
        new_bonus_boosters=user.bonus_boosters,
    )


async def list_user_achievements(
    session: AsyncSession, user_id: uuid.UUID
) -> list[AchievementOut]:
    all_ach = (
        await session.execute(
            select(Achievement).where(
                Achievement.code.notin_(OBSOLETE_SHORTS_ACHIEVEMENT_CODES)
            )
        )
    ).scalars().all()
    unlocked_rows = (
        await session.execute(
            select(UserAchievement).where(UserAchievement.user_id == user_id)
        )
    ).scalars().all()
    unlocked_map = {ua.achievement_code: ua.unlocked_at for ua in unlocked_rows}

    return [
        AchievementOut(
            code=a.code,
            title=a.title,
            description=a.description,
            reward_shards=a.reward_shards,
            reward_boosters=a.reward_boosters,
            unlocked=a.code in unlocked_map,
            unlocked_at=unlocked_map.get(a.code),
        )
        for a in all_ach
    ]


async def reroll_daily_quest(
    session: AsyncSession,
    user_id: uuid.UUID,
    quest_code: str,
) -> tuple[QuestsListResponse, int]:
    """Reroll one unclaimed daily quest once per day for 20 Shards (Manifeste §10.3)."""
    now = datetime.now(timezone.utc)
    today = now.date()
    eco = await get_game_config(session, "economy")
    cost = int(eco.get("quest_reroll_cost_shards", 20))

    user_res = await session.execute(select(User).where(User.id == user_id).with_for_update())
    user = user_res.scalar_one()
    if user.last_quest_reroll_date == today:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Relance quotidienne déjà utilisée aujourd'hui (1/jour).",
        )
    if user.shards_balance < cost:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bobines insuffisantes ({user.shards_balance} < {cost}).",
        )

    q_res = await session.execute(
        select(Quest).where(
            Quest.code == quest_code,
            Quest.frequency == QuestFrequency.DAILY.value,
            Quest.is_active.is_(True),
        )
    )
    quest = q_res.scalar_one_or_none()
    if quest is None:
        raise HTTPException(status_code=404, detail="Quête du jour introuvable.")

    pkey = period_key_for_frequency(QuestFrequency.DAILY.value, now)
    uq_res = await session.execute(
        select(UserQuest).where(
            UserQuest.user_id == user_id,
            UserQuest.quest_id == quest.id,
            UserQuest.period_key == pkey,
        )
    )
    uq = uq_res.scalar_one_or_none()
    if uq and uq.claimed_at is not None:
        raise HTTPException(status_code=409, detail="Impossible de relancer une quête déjà réclamée.")

    # Reset target slightly easier / refresh progress as a clean V1 reroll while debiting Bobines
    user.shards_balance -= cost
    user.last_quest_reroll_date = today
    if cost > 0:
        record_shard_movement(
            session,
            user_id=user.id,
            delta=-cost,
            balance_after=user.shards_balance,
            motif=ShardLedgerMotif.QUETE.value,
            ref_id=f"reroll:{quest.code}:{pkey}",
        )
    if uq is None:
        session.add(
            UserQuest(
                user_id=user_id,
                quest_id=quest.id,
                period_key=pkey,
                progress=0,
                target=max(1, quest.target - 1),
            )
        )
    else:
        uq.target = max(1, uq.target - 1)
        uq.progress = min(uq.progress, uq.target)

    await session.commit()
    quests = await list_user_quests(session, user_id)
    return quests, user.shards_balance
