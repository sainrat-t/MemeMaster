"""Programme de parrainage avec garde-fous anti-abus (tutoriel terminé + compte lié + plafond mensuel)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import ShardLedgerMotif
from app.core.game_config import get_game_config
from app.models.social import Notification
from app.models.user import Referral, User
from app.schemas import ReferralStatusOut
from app.services.ledger_service import record_shard_movement


async def attach_referral_code(
    session: AsyncSession,
    referee: User,
    referral_code: str,
) -> Referral:
    code = referral_code.strip().upper()
    if referee.referred_by_user_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Un code de parrainage a déjà été appliqué à ce compte.",
        )

    res = await session.execute(select(User).where(User.referral_code == code))
    referrer = res.scalar_one_or_none()
    if referrer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Code de parrainage invalide.",
        )
    if referrer.id == referee.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tu ne peux pas utiliser ton propre code de parrainage.",
        )
    if referrer.is_guest:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le parrain doit disposer d'un compte lié.",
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
    Crédite la récompense de parrainage (lue dans `game_config.social_limits`) UNIQUEMENT lorsque :
      1. Le filleul a terminé le tutoriel (`tutorial_completed == True`)
      2. Le filleul a lié un compte (`is_guest == False`)
      3. Le parrain n'a pas atteint le plafond mensuel (`monthly_referrals_limit`)
    Tout mouvement de Bobines configuré est tracé dans `shard_ledger` avec motif `parrainage`.
    """
    ref_res = await session.execute(
        select(Referral)
        .where(Referral.referee_user_id == referee_user_id, Referral.reward_granted.is_(False))
        .with_for_update()
    )
    referral = ref_res.scalar_one_or_none()
    if referral is None:
        return False

    # Verrouillage ordonné des deux utilisateurs pour éviter tout deadlock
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

    referrer_boosters = int(social_cfg.get("referral_referrer_boosters", 2))
    referee_boosters = int(social_cfg.get("referral_referee_boosters", 1))
    referrer_shards = int(social_cfg.get("referral_referrer_shards", 0))
    referee_shards = int(social_cfg.get("referral_referee_shards", 0))

    referrer.bonus_boosters += referrer_boosters
    referee.bonus_boosters += referee_boosters

    if referrer_shards > 0:
        referrer.shards_balance += referrer_shards
        record_shard_movement(
            session,
            user_id=referrer.id,
            delta=referrer_shards,
            balance_after=referrer.shards_balance,
            motif=ShardLedgerMotif.PARRAINAGE.value,
            ref_id=str(referral.id),
        )
    if referee_shards > 0:
        referee.shards_balance += referee_shards
        record_shard_movement(
            session,
            user_id=referee.id,
            delta=referee_shards,
            balance_after=referee.shards_balance,
            motif=ShardLedgerMotif.PARRAINAGE.value,
            ref_id=str(referral.id),
        )

    referral.reward_granted = True
    referral.rewarded_at = now

    referee_handle = f"@{referee.username}" if referee.username else "Ton filleul"
    parts: list[str] = []
    if referrer_boosters > 0:
        parts.append(f"+{referrer_boosters} pack{'s' if referrer_boosters > 1 else ''}")
    if referrer_shards > 0:
        parts.append(f"+{referrer_shards} Bobines")
    reward_txt = " et ".join(parts) if parts else "récompense créditée"
    session.add(
        Notification(
            user_id=referrer.id,
            kind="system",
            title="Parrainage validé !",
            body=f"{referee_handle} a terminé le tutoriel et lié son compte : {reward_txt}.",
            link_path="/me",
        )
    )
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
        referrer_boosters=int(social_cfg.get("referral_referrer_boosters", 2)),
        referee_boosters=int(social_cfg.get("referral_referee_boosters", 1)),
        first_trade_bonus_shards=int(social_cfg.get("referral_first_trade_bonus_shards", 100)),
    )
