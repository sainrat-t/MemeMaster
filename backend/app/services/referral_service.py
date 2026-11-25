"""Referral program with anti-abuse gating (tutorial + OAuth required + monthly cap of 20)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.game_config import get_game_config
from app.models.user import Referral, User
from app.schemas import ReferralStatusOut


async def attach_referral_code(
    session: AsyncSession,
    referee: User,
    referral_code: str,
) -> Referral:
    code = referral_code.strip().upper()
    if referee.referred_by_user_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A referral code has already been applied to this account.",
        )

    res = await session.execute(select(User).where(User.referral_code == code))
    referrer = res.scalar_one_or_none()
    if referrer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid referral code.",
        )
    if referrer.id == referee.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot use your own referral code.",
        )
    if referrer.is_guest:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Referrer must have a linked OAuth2 account.",
        )

    referee.referred_by_user_id = referrer.id
    referral = Referral(
        referrer_user_id=referrer.id,
        referee_user_id=referee.id,
        reward_granted=False,
    )
    session.add(referral)
    await session.flush()

    await try_settle_referral_reward(session, referee.id)
    return referral


async def try_settle_referral_reward(
    session: AsyncSession,
    referee_user_id: uuid.UUID,
) -> bool:
    """
    Credits +2 bonus boosters to referrer and +1 bonus booster to referee ONLY when:
      1. Referee has completed tutorial (tutorial_completed == True)
      2. Referee has linked an OAuth2 account (is_guest == False)
      3. Referrer has not exceeded monthly cap (20 rewarded referrals / month)
    Uses ordered SELECT ... FOR UPDATE on referrer & referee rows.
    """
    ref_res = await session.execute(
        select(Referral)
        .where(Referral.referee_user_id == referee_user_id, Referral.reward_granted.is_(False))
        .with_for_update()
    )
    referral = ref_res.scalar_one_or_none()
    if referral is None:
        return False

    # Lock both users in deterministic UUID order to prevent deadlocks
    ordered_ids = sorted([referral.referrer_user_id, referral.referee_user_id], key=str)
    users_res = await session.execute(
        select(User).where(User.id.in_(ordered_ids)).order_by(User.id).with_for_update()
    )
    users_map = {u.id: u for u in users_res.scalars().all()}
    referrer = users_map.get(referral.referrer_user_id)
    referee = users_map.get(referral.referee_user_id)
    if referrer is None or referee is None:
        return False

    if referee.is_guest or not referee.tutorial_completed:
        return False

    social_cfg = await get_game_config(session, "social_limits")
    monthly_limit = int(social_cfg.get("monthly_referrals_limit", 20))
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    count_res = await session.execute(
        select(func.count(Referral.id)).where(
            Referral.referrer_user_id == referrer.id,
            Referral.reward_granted.is_(True),
            Referral.rewarded_at >= month_start,
        )
    )
    rewarded_this_month = int(count_res.scalar() or 0)
    if rewarded_this_month >= monthly_limit:
        return False

    referrer.bonus_boosters += int(social_cfg.get("referral_referrer_boosters", 2))
    referee.bonus_boosters += int(social_cfg.get("referral_referee_boosters", 1))
    referral.reward_granted = True
    referral.rewarded_at = now
    return True


async def get_referral_status(session: AsyncSession, user: User) -> ReferralStatusOut:
    settings = get_settings()
    social_cfg = await get_game_config(session, "social_limits")
    monthly_limit = int(social_cfg.get("monthly_referrals_limit", 20))
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    total_res = await session.execute(
        select(func.count(Referral.id)).where(Referral.referrer_user_id == user.id)
    )
    month_res = await session.execute(
        select(func.count(Referral.id)).where(
            Referral.referrer_user_id == user.id,
            Referral.reward_granted.is_(True),
            Referral.rewarded_at >= month_start,
        )
    )
    return ReferralStatusOut(
        referral_code=user.referral_code,
        invite_url=f"{settings.FRONTEND_URL.rstrip('/')}/?ref={user.referral_code}",
        referred_by_user_id=user.referred_by_user_id,
        total_referrals=int(total_res.scalar() or 0),
        rewarded_referrals_this_month=int(month_res.scalar() or 0),
        monthly_limit=monthly_limit,
    )
