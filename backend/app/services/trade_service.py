"""
Atomic 1v1 Direct Trades + Mystery Swap Service (MANIFESTE §7, §10.3 + SPEC_V1 §4.2, §5.5).
- OAuth linked accounts only (no guests)
- Equal rarity strictly enforced (anti-alt-farming)
- Daily cap (5 trades / day / account)
- 24h expiration
- Deadlock-free ordered UUID SELECT ... FOR UPDATE locking on both user_cards
- Daily trade bonus: 1/day max ONLY when received Short is new in user's collection (+50 Shards + 1 fragment)
- Mention "Traded with @Pseudo" + CardTradeHistory record
- Referrer first-trade bonus when referee completes first trade
- Featured offer in Le Videoclub (50 Shards)
- Blind Mystery Swap matching same-rarity queued cards atomically
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    DEFAULT_STICKER_EFFECT_PARAMS,
    QuestActionType,
    ShardLedgerMotif,
    ShortStatus,
    TradeStatus,
)
from app.core.game_config import get_all_game_configs, get_game_config
from app.models.catalog import ShortCatalog, StickerDefinition
from app.models.game import ShowcaseSlot, Trade, UserCard
from app.models.lineup import Lineup, LineupSlot
from app.models.social import CardTradeHistory, MysteryTradeEntry, Notification
from app.models.user import User
from app.schemas import TradeOut
from app.services.box_set_service import (
    recompute_user_box_progress,
    record_box_analytics,
)
from app.services.card_presenter import serialize_user_card
from app.services.case_service import load_case_finishes, load_case_tiers
from app.services.ledger_service import record_shard_movement
from app.services.quest_service import record_quest_progress, unlock_achievement
from app.services.tape_report_service import get_copies_left_map

FROZEN_LINEUP_ERROR = (
    "Cette cassette est gelée dans une programmation verrouillée jusqu'à la publication du Tape Report."
)


async def is_card_frozen_in_locked_lineup(session: AsyncSession, card: UserCard) -> bool:
    """Atomic check against both `user_cards.locked_in_top5_week` and live `lineups.status == 'locked'`."""
    if getattr(card, "locked_in_top5_week", None) is not None:
        return True
    exists = (
        await session.execute(
            select(LineupSlot.id)
            .join(Lineup, Lineup.id == LineupSlot.lineup_id)
            .where(
                LineupSlot.user_card_id == card.id,
                Lineup.status == "locked",
            )
            .limit(1)
        )
    ).scalar_one_or_none()
    return exists is not None


async def _load_sticker_params_map(session: AsyncSession) -> dict[str, dict]:
    rows = (await session.execute(select(StickerDefinition))).scalars().all()
    out = {k: dict(v) for k, v in DEFAULT_STICKER_EFFECT_PARAMS.items()}
    for row in rows:
        if isinstance(row.effect_params_json, dict) and row.effect_params_json:
            out[row.code] = dict(row.effect_params_json)
    return out


async def serialize_trades_with_exemplars(
    session: AsyncSession,
    trades: list[Trade],
) -> list[TradeOut]:
    """Serialize trades with full exemplar details (film, boîtier + multi, bonus & decorative stickers, rules, rarity_at_pull)."""
    if not trades:
        return []

    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    weekly_metric = str(configs.get("weekly_metric", {}).get("metric", "entrees"))
    walkout_cfg = configs.get("walkout_thresholds")
    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    sticker_params = await _load_sticker_params_map(session)

    card_ids: set[uuid.UUID] = set()
    user_ids: set[uuid.UUID] = set()
    for t in trades:
        card_ids.add(t.initiator_card_id)
        if t.recipient_card_id is not None:
            card_ids.add(t.recipient_card_id)
        user_ids.add(t.initiator_user_id)
        if t.recipient_user_id is not None:
            user_ids.add(t.recipient_user_id)

    cards_map: dict[uuid.UUID, UserCard] = {}
    if card_ids:
        c_rows = (
            await session.execute(select(UserCard).where(UserCard.id.in_(list(card_ids))))
        ).scalars().unique().all()
        cards_map = {c.id: c for c in c_rows}

    users_map: dict[uuid.UUID, User] = {}
    if user_ids:
        u_rows = (
            await session.execute(select(User).where(User.id.in_(list(user_ids))))
        ).scalars().all()
        users_map = {u.id: u for u in u_rows}

    video_ids = [c.video_id for c in cards_map.values()]
    copies_map = await get_copies_left_map(session, video_ids) if video_ids else {}

    def _serialize_card(cid: uuid.UUID | None):
        if cid is None:
            return None
        card = cards_map.get(cid)
        if card is None:
            return None
        return serialize_user_card(
            card,
            economy_cfg=eco,
            copies_left=copies_map.get(card.video_id, 1),
            weekly_metric=weekly_metric,
            case_tiers=case_tiers,
            case_finishes=case_finishes,
            sticker_effect_params=sticker_params,
            walkout_cfg=walkout_cfg,
        )

    out: list[TradeOut] = []
    for t in trades:
        init_u = users_map.get(t.initiator_user_id)
        recip_u = users_map.get(t.recipient_user_id) if t.recipient_user_id else None
        out.append(
            TradeOut(
                id=t.id,
                share_code=t.share_code,
                initiator_user_id=t.initiator_user_id,
                initiator_username=init_u.username if init_u else None,
                initiator_card_id=t.initiator_card_id,
                initiator_card=_serialize_card(t.initiator_card_id),
                desired_video_id=t.desired_video_id,
                recipient_user_id=t.recipient_user_id,
                recipient_username=recip_u.username if recip_u else None,
                recipient_card_id=t.recipient_card_id,
                recipient_card=_serialize_card(t.recipient_card_id),
                required_rarity=t.required_rarity,
                status=t.status,
                is_featured=bool(t.is_featured),
                expires_at=t.expires_at,
                created_at=t.created_at,
                completed_at=t.completed_at,
            )
        )
    return out


async def serialize_trade_with_exemplars(
    session: AsyncSession,
    trade: Trade,
) -> TradeOut:
    return (await serialize_trades_with_exemplars(session, [trade]))[0]


async def _count_completed_trades_today(
    session: AsyncSession,
    user_id: uuid.UUID,
    now: datetime,
) -> int:
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    res = await session.execute(
        select(func.count(Trade.id)).where(
            Trade.status == TradeStatus.COMPLETED.value,
            Trade.completed_at >= day_start,
            or_(
                Trade.initiator_user_id == user_id,
                Trade.recipient_user_id == user_id,
            ),
        )
    )
    return int(res.scalar() or 0)


async def get_user_trade_status(session: AsyncSession, user: User) -> dict:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    social = configs["social_limits"]
    eco = configs["economy"]
    used = await _count_completed_trades_today(session, user.id, now)
    return {
        "daily_trades_used": used,
        "daily_trades_limit": int(social.get("daily_trades_limit", 5)),
        "daily_bonus_available": user.last_trade_bonus_date != now.date(),
        "daily_bonus_shards": int(eco.get("trade_daily_bonus_shards", 50)),
        "daily_bonus_fragments": int(eco.get("trade_daily_bonus_fragments", 1)),
        "feature_cost_shards": int(eco.get("trade_feature_cost_shards", 50)),
    }


async def create_trade_offer(
    session: AsyncSession,
    *,
    initiator: User,
    initiator_card_id: uuid.UUID,
    desired_video_id: str | None = None,
    is_featured: bool = False,
) -> Trade:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    social_cfg = configs["social_limits"]
    eco = configs["economy"]
    daily_limit = int(social_cfg.get("daily_trades_limit", 5))
    expiry_hours = int(social_cfg.get("trade_expiry_hours", 24))
    feature_cost = int(eco.get("trade_feature_cost_shards", 50))

    if await _count_completed_trades_today(session, initiator.id, now) >= daily_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily trade limit reached ({daily_limit}/day).",
        )

    card_res = await session.execute(
        select(UserCard).where(UserCard.id == initiator_card_id).with_for_update(of=UserCard)
    )
    card = card_res.scalar_one_or_none()
    if card is None or card.user_id != initiator.id:
        raise HTTPException(status_code=404, detail="Initiator card not found.")
    if card.is_recycled:
        raise HTTPException(status_code=400, detail="Cannot trade a recycled card.")
    if card.locked_by_trade_id is not None:
        raise HTTPException(status_code=409, detail="Card is already locked in another trade.")
    if await is_card_frozen_in_locked_lineup(session, card):
        raise HTTPException(status_code=409, detail=FROZEN_LINEUP_ERROR)

    short = await session.get(ShortCatalog, card.video_id)
    assert short is not None

    if desired_video_id:
        desired_short = await session.get(ShortCatalog, desired_video_id)
        if desired_short is None:
            raise HTTPException(status_code=404, detail="Desired Short does not exist in catalog.")
        if desired_short.current_rarity != short.current_rarity:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Equal-rarity trade rule: offered card is '{short.current_rarity}' "
                    f"but desired Short is '{desired_short.current_rarity}'."
                ),
            )

    featured_until = None
    if is_featured:
        locked_user = (
            await session.execute(select(User).where(User.id == initiator.id).with_for_update())
        ).scalar_one()
        if locked_user.shards_balance < feature_cost:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient Shards to feature offer ({locked_user.shards_balance} < {feature_cost}).",
            )
        locked_user.shards_balance -= feature_cost
        record_shard_movement(
            session,
            user_id=locked_user.id,
            delta=-feature_cost,
            balance_after=locked_user.shards_balance,
            motif=ShardLedgerMotif.ECHANGE.value,
            ref_id=str(card.id),
        )
        featured_until = now + timedelta(hours=expiry_hours)

    trade = Trade(
        initiator_user_id=initiator.id,
        initiator_card_id=card.id,
        desired_video_id=desired_video_id,
        required_rarity=short.current_rarity,
        status=TradeStatus.OPEN.value,
        is_featured=is_featured,
        featured_until=featured_until,
        expires_at=now + timedelta(hours=expiry_hours),
    )
    session.add(trade)
    await session.flush()

    card.locked_by_trade_id = trade.id
    await session.commit()
    await session.refresh(trade)
    return trade


async def feature_trade_offer(
    session: AsyncSession,
    *,
    share_code: str,
    acting_user: User,
) -> Trade:
    now = datetime.now(timezone.utc)
    eco = await get_game_config(session, "economy")
    cost = int(eco.get("trade_feature_cost_shards", 50))

    trade = (
        await session.execute(
            select(Trade).where(Trade.share_code == share_code.strip().upper()).with_for_update()
        )
    ).scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Trade offer not found.")
    if trade.initiator_user_id != acting_user.id:
        raise HTTPException(status_code=403, detail="Only the offer creator can feature it.")
    if trade.status != TradeStatus.OPEN.value:
        raise HTTPException(status_code=409, detail="Only open offers can be featured.")
    if trade.is_featured:
        return trade

    user = (
        await session.execute(select(User).where(User.id == acting_user.id).with_for_update())
    ).scalar_one()
    if user.shards_balance < cost:
        raise HTTPException(status_code=400, detail=f"Insufficient Shards ({user.shards_balance} < {cost}).")
    user.shards_balance -= cost
    record_shard_movement(
        session,
        user_id=user.id,
        delta=-cost,
        balance_after=user.shards_balance,
        motif=ShardLedgerMotif.ECHANGE.value,
        ref_id=str(trade.id),
    )
    trade.is_featured = True
    trade.featured_until = trade.expires_at
    await session.commit()
    await session.refresh(trade)
    return trade


async def get_trade_by_code(session: AsyncSession, share_code: str) -> Trade:
    res = await session.execute(
        select(Trade).where(Trade.share_code == share_code.strip().upper())
    )
    trade = res.scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Trade offer not found.")
    return trade


async def propose_trade_counterpart(
    session: AsyncSession,
    *,
    share_code: str,
    recipient: User,
    recipient_card_id: uuid.UUID,
) -> Trade:
    now = datetime.now(timezone.utc)
    social_cfg = await get_game_config(session, "social_limits")
    daily_limit = int(social_cfg.get("daily_trades_limit", 5))

    trade_res = await session.execute(
        select(Trade)
        .where(Trade.share_code == share_code.strip().upper())
        .with_for_update()
    )
    trade = trade_res.scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Trade offer not found.")
    if trade.status != TradeStatus.OPEN.value:
        raise HTTPException(status_code=409, detail=f"Trade is not open (status={trade.status}).")
    if trade.expires_at <= now:
        trade.status = TradeStatus.EXPIRED.value
        init_card = await session.get(UserCard, trade.initiator_card_id)
        if init_card and init_card.locked_by_trade_id == trade.id:
            init_card.locked_by_trade_id = None
        await session.commit()
        raise HTTPException(status_code=410, detail="Trade offer has expired.")
    if trade.initiator_user_id == recipient.id:
        raise HTTPException(status_code=400, detail="Cannot trade with yourself.")

    if await _count_completed_trades_today(session, recipient.id, now) >= daily_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily trade limit reached ({daily_limit}/day).",
        )

    # Lock both cards in deterministic UUID order to prevent race conditions with Tuesday 17h00 lock
    lock_ids = sorted([trade.initiator_card_id, recipient_card_id], key=str)
    locked_cards = (
        await session.execute(
            select(UserCard)
            .where(UserCard.id.in_(lock_ids))
            .order_by(UserCard.id)
            .with_for_update(of=UserCard)
        )
    ).scalars().all()
    cards_by_id = {c.id: c for c in locked_cards}
    init_card = cards_by_id.get(trade.initiator_card_id)
    r_card = cards_by_id.get(recipient_card_id)

    if init_card is None or init_card.is_recycled:
        raise HTTPException(status_code=409, detail="La cassette proposée n'est plus disponible.")
    if await is_card_frozen_in_locked_lineup(session, init_card):
        raise HTTPException(status_code=409, detail=FROZEN_LINEUP_ERROR)
    if r_card is None or r_card.user_id != recipient.id:
        raise HTTPException(status_code=404, detail="Recipient card not found.")
    if r_card.is_recycled:
        raise HTTPException(status_code=400, detail="Cannot trade a recycled card.")
    if r_card.locked_by_trade_id is not None:
        raise HTTPException(status_code=409, detail="Card is already locked in another trade.")
    if await is_card_frozen_in_locked_lineup(session, r_card):
        raise HTTPException(status_code=409, detail=FROZEN_LINEUP_ERROR)

    r_short = await session.get(ShortCatalog, r_card.video_id)
    assert r_short is not None

    if r_short.current_rarity != trade.required_rarity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Equal-rarity trade required: must offer a '{trade.required_rarity}' card "
                f"(got '{r_short.current_rarity}')."
            ),
        )
    if trade.desired_video_id and r_card.video_id != trade.desired_video_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Initiator specifically requested Short '{trade.desired_video_id}'.",
        )

    trade.recipient_user_id = recipient.id
    trade.recipient_card_id = r_card.id
    trade.status = TradeStatus.PENDING_CONFIRM.value
    r_card.locked_by_trade_id = trade.id

    session.add(
        Notification(
            user_id=trade.initiator_user_id,
            kind="trade_offer",
            title="Counter-offer received!",
            body=f"@{recipient.username or 'A collector'} proposed a {trade.required_rarity} tape for swap {trade.share_code}.",
            link_path=f"/swap/{trade.share_code}",
        )
    )

    await session.commit()
    await session.refresh(trade)
    return trade


async def _grant_post_trade_rewards(
    session: AsyncSession,
    *,
    user: User,
    received_video_id: str,
    received_card_id: uuid.UUID,
    now: datetime,
    eco: dict,
    social: dict,
) -> None:
    """
    Manifeste §7:
    - Daily trade bonus (1/day max): ONLY if received Short is new in user's collection -> +50 Shards + 1 fragment.
    - Referral first-trade bonus: referrer gets shards when referee completes their very first trade.
    """
    today = now.date()
    if user.last_trade_bonus_date != today:
        existing_count = await session.execute(
            select(func.count(UserCard.id)).where(
                UserCard.user_id == user.id,
                UserCard.video_id == received_video_id,
                UserCard.id != received_card_id,
                UserCard.is_recycled.is_(False),
            )
        )
        if int(existing_count.scalar() or 0) == 0:
            bonus_shards = int(eco.get("trade_daily_bonus_shards", 50))
            user.shards_balance += bonus_shards
            user.booster_fragments += int(eco.get("trade_daily_bonus_fragments", 1))
            user.last_trade_bonus_date = today
            record_shard_movement(
                session,
                user_id=user.id,
                delta=bonus_shards,
                balance_after=user.shards_balance,
                motif=ShardLedgerMotif.ECHANGE.value,
                ref_id=str(received_card_id),
            )

    if user.referred_by_user_id and not user.first_trade_referral_bonus_paid:
        user.first_trade_referral_bonus_paid = True
        referrer = (
            await session.execute(
                select(User).where(User.id == user.referred_by_user_id).with_for_update()
            )
        ).scalar_one_or_none()
        if referrer is not None:
            bonus = int(social.get("referral_first_trade_bonus_shards", 100))
            referrer.shards_balance += bonus
            record_shard_movement(
                session,
                user_id=referrer.id,
                delta=bonus,
                balance_after=referrer.shards_balance,
                motif=ShardLedgerMotif.PARRAINAGE.value,
                ref_id=str(user.id),
            )
            session.add(
                Notification(
                    user_id=referrer.id,
                    kind="system",
                    title="Bonus parrainage — premier échange !",
                    body=f"Ton filleul @{user.username or 'cinéphile'} a finalisé son premier échange : +{bonus} Bobines.",
                    link_path="/me",
                )
            )


async def accept_trade_atomic(
    session: AsyncSession,
    *,
    share_code: str,
    acting_user: User,
) -> Trade:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    social_cfg = configs["social_limits"]
    eco = configs["economy"]
    daily_limit = int(social_cfg.get("daily_trades_limit", 5))

    trade_res = await session.execute(
        select(Trade)
        .where(Trade.share_code == share_code.strip().upper())
        .with_for_update()
    )
    trade = trade_res.scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Trade offer not found.")
    if trade.initiator_user_id != acting_user.id:
        raise HTTPException(
            status_code=403,
            detail="Only the trade initiator can finalize and accept the proposed swap.",
        )
    if trade.status != TradeStatus.PENDING_CONFIRM.value:
        raise HTTPException(
            status_code=409,
            detail=f"Trade is not awaiting confirmation (status={trade.status}).",
        )
    if trade.recipient_user_id is None or trade.recipient_card_id is None:
        raise HTTPException(status_code=400, detail="Trade has no counterpart proposal yet.")
    if trade.expires_at <= now:
        await _unlock_trade_cards(session, trade)
        trade.status = TradeStatus.EXPIRED.value
        await session.commit()
        raise HTTPException(status_code=410, detail="Trade offer has expired.")

    for uid in (trade.initiator_user_id, trade.recipient_user_id):
        if await _count_completed_trades_today(session, uid, now) >= daily_limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="One of the participants has reached the daily trade limit.",
            )

    card_ids = sorted([trade.initiator_card_id, trade.recipient_card_id], key=str)
    cards_res = await session.execute(
        select(UserCard)
        .where(UserCard.id.in_(card_ids))
        .order_by(UserCard.id)
        .with_for_update(of=UserCard)
    )
    cards_map = {c.id: c for c in cards_res.scalars().all()}
    init_card = cards_map.get(trade.initiator_card_id)
    recip_card = cards_map.get(trade.recipient_card_id)

    if init_card is None or recip_card is None:
        raise HTTPException(status_code=404, detail="One of the traded cards no longer exists.")
    if init_card.locked_by_trade_id != trade.id or recip_card.locked_by_trade_id != trade.id:
        raise HTTPException(status_code=409, detail="Trade card lock mismatch.")
    if init_card.is_recycled or recip_card.is_recycled:
        raise HTTPException(status_code=409, detail="One of the cards was recycled.")
    if await is_card_frozen_in_locked_lineup(session, init_card) or await is_card_frozen_in_locked_lineup(session, recip_card):
        raise HTTPException(status_code=409, detail=FROZEN_LINEUP_ERROR)

    init_short = await session.get(ShortCatalog, init_card.video_id)
    recip_short = await session.get(ShortCatalog, recip_card.video_id)
    assert init_short is not None and recip_short is not None
    if init_short.current_rarity != recip_short.current_rarity:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Card rarities diverged ({init_short.current_rarity} vs {recip_short.current_rarity}). "
                "Equal rarity is required."
            ),
        )

    user_ids = sorted([trade.initiator_user_id, trade.recipient_user_id], key=str)
    users_res = await session.execute(
        select(User).where(User.id.in_(user_ids)).order_by(User.id).with_for_update()
    )
    users_map = {u.id: u for u in users_res.scalars().all()}
    init_user = users_map[trade.initiator_user_id]
    recip_user = users_map[trade.recipient_user_id]
    init_name = init_user.username or f"player_{str(init_user.id)[:6]}"
    recip_name = recip_user.username or f"player_{str(recip_user.id)[:6]}"

    # Snapshot whether received video was new to each participant before swapping ownership
    init_had_recip_video = int(
        (
            await session.execute(
                select(func.count(UserCard.id)).where(
                    UserCard.user_id == init_user.id,
                    UserCard.video_id == recip_card.video_id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalar()
        or 0
    ) > 0
    recip_had_init_video = int(
        (
            await session.execute(
                select(func.count(UserCard.id)).where(
                    UserCard.user_id == recip_user.id,
                    UserCard.video_id == init_card.video_id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalar()
        or 0
    ) > 0

    # Atomic ownership swap + provenance history + unlock + remove from stale showcases
    init_card.user_id = trade.recipient_user_id
    recip_card.user_id = trade.initiator_user_id
    init_card.traded_from_username = init_name
    recip_card.traded_from_username = recip_name
    init_card.acquisition_source = "trade"
    recip_card.acquisition_source = "trade"
    init_card.locked_by_trade_id = None
    recip_card.locked_by_trade_id = None

    session.add(
        CardTradeHistory(
            user_card_id=init_card.id,
            from_username=init_name,
            to_username=recip_name,
            traded_at=now,
        )
    )
    session.add(
        CardTradeHistory(
            user_card_id=recip_card.id,
            from_username=recip_name,
            to_username=init_name,
            traded_at=now,
        )
    )

    await session.execute(
        delete(ShowcaseSlot).where(
            ShowcaseSlot.user_card_id.in_([init_card.id, recip_card.id])
        )
    )

    trade.status = TradeStatus.COMPLETED.value
    trade.completed_at = now

    # Daily trade bonus (only if new Short) + referral first-trade bonus + quests
    await _grant_post_trade_rewards(
        session,
        user=init_user,
        received_video_id=recip_card.video_id,
        received_card_id=recip_card.id,
        now=now,
        eco=eco,
        social=social_cfg,
    )
    await _grant_post_trade_rewards(
        session,
        user=recip_user,
        received_video_id=init_card.video_id,
        received_card_id=init_card.id,
        now=now,
        eco=eco,
        social=social_cfg,
    )

    for participant in (init_user, recip_user):
        await record_quest_progress(
            session, participant.id, QuestActionType.COMPLETE_TRADE.value, amount=1, now=now
        )
        await unlock_achievement(session, participant, "first_trade")

    # Box Sets (§1.2 & §2.4): recompute progress & milestones for BOTH participants in the same transaction
    await session.flush()
    for participant, received_vid, already_owned in (
        (init_user, recip_card.video_id, init_had_recip_video),
        (recip_user, init_card.video_id, recip_had_init_video),
    ):
        prog_map, _ = await recompute_user_box_progress(
            session,
            user=participant,
            trigger_source="trade",
            allow_rewards=True,
            now=now,
        )
        if not already_owned:
            for b_id, info in prog_map.items():
                for t in info["tracks"]:
                    if t.video_id == received_vid:
                        await record_box_analytics(
                            session,
                            user_id=participant.id,
                            box_set_id=b_id,
                            event_name="box_track_acquired",
                            payload={
                                "slug": info["box"].slug,
                                "position": t.position,
                                "video_id": received_vid,
                                "source": "trade",
                                "owned": info["owned"],
                                "counted": info["counted"],
                            },
                            now=now,
                        )

    await session.commit()
    await session.refresh(trade)
    return trade


async def start_mystery_trade_atomic(
    session: AsyncSession,
    *,
    user: User,
    card_id: uuid.UUID,
) -> dict:
    """Blind 1v1 equal-rarity Mystery Swap (Manifeste §7)."""
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    social_cfg = configs["social_limits"]

    card_res = await session.execute(
        select(UserCard).where(UserCard.id == card_id, UserCard.user_id == user.id).with_for_update(of=UserCard)
    )
    my_card = card_res.scalar_one_or_none()
    if my_card is None or my_card.is_recycled:
        raise HTTPException(status_code=404, detail="Card not found.")
    if my_card.locked_by_trade_id is not None:
        raise HTTPException(status_code=409, detail="Card is already locked in a trade.")
    if await is_card_frozen_in_locked_lineup(session, my_card):
        raise HTTPException(status_code=409, detail=FROZEN_LINEUP_ERROR)

    my_short = await session.get(ShortCatalog, my_card.video_id)
    assert my_short is not None
    rarity = my_short.current_rarity

    # Try to find an open mystery pool entry of the same rarity from another user
    match_res = await session.execute(
        select(MysteryTradeEntry)
        .where(
            MysteryTradeEntry.rarity == rarity,
            MysteryTradeEntry.matched_at.is_(None),
            MysteryTradeEntry.user_id != user.id,
        )
        .order_by(MysteryTradeEntry.created_at.asc())
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    match = match_res.scalar_one_or_none()

    if match is None:
        entry = MysteryTradeEntry(user_id=user.id, user_card_id=my_card.id, rarity=rarity)
        session.add(entry)
        await session.flush()
        my_card.locked_by_trade_id = entry.id
        await session.commit()
        return {
            "status": "queued",
            "message": f"Your {rarity} tape is queued in Mystery Swap! You will be notified once matched.",
        }

    # Instant atomic match!
    other_card = (
        await session.execute(
            select(UserCard).where(UserCard.id == match.user_card_id).with_for_update(of=UserCard)
        )
    ).scalar_one()
    if await is_card_frozen_in_locked_lineup(session, other_card):
        raise HTTPException(status_code=409, detail=FROZEN_LINEUP_ERROR)
    user_ids = sorted([user.id, match.user_id], key=str)
    users_map = {
        u.id: u
        for u in (
            await session.execute(select(User).where(User.id.in_(user_ids)).order_by(User.id).with_for_update())
        ).scalars().all()
    }
    me = users_map[user.id]
    other = users_map[match.user_id]
    me_name = me.username or f"player_{str(me.id)[:6]}"
    other_name = other.username or f"player_{str(other.id)[:6]}"

    me_had_other_video = int(
        (
            await session.execute(
                select(func.count(UserCard.id)).where(
                    UserCard.user_id == me.id,
                    UserCard.video_id == other_card.video_id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalar()
        or 0
    ) > 0
    other_had_my_video = int(
        (
            await session.execute(
                select(func.count(UserCard.id)).where(
                    UserCard.user_id == other.id,
                    UserCard.video_id == my_card.video_id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalar()
        or 0
    ) > 0

    my_card.user_id = other.id
    other_card.user_id = me.id
    my_card.traded_from_username = me_name
    other_card.traded_from_username = other_name
    my_card.acquisition_source = "trade"
    other_card.acquisition_source = "trade"
    my_card.locked_by_trade_id = None
    other_card.locked_by_trade_id = None
    match.matched_at = now

    session.add(CardTradeHistory(user_card_id=my_card.id, from_username=me_name, to_username=other_name, traded_at=now))
    session.add(CardTradeHistory(user_card_id=other_card.id, from_username=other_name, to_username=me_name, traded_at=now))

    await _grant_post_trade_rewards(session, user=me, received_video_id=other_card.video_id, received_card_id=other_card.id, now=now, eco=eco, social=social_cfg)
    await _grant_post_trade_rewards(session, user=other, received_video_id=my_card.video_id, received_card_id=my_card.id, now=now, eco=eco, social=social_cfg)

    other_short = await session.get(ShortCatalog, other_card.video_id)

    session.add(
        Notification(
            user_id=other.id,
            kind="trade_offer",
            title="Mystery Swap matched!",
            body=f"Your blind {rarity} tape swapped with @{me_name}!",
            link_path=f"/tape/{my_card.id}",
        )
    )

    await session.flush()
    for participant, received_vid, already_owned in (
        (me, other_card.video_id, me_had_other_video),
        (other, my_card.video_id, other_had_my_video),
    ):
        prog_map, _ = await recompute_user_box_progress(
            session,
            user=participant,
            trigger_source="trade",
            allow_rewards=True,
            now=now,
        )
        if not already_owned:
            for b_id, info in prog_map.items():
                for t in info["tracks"]:
                    if t.video_id == received_vid:
                        await record_box_analytics(
                            session,
                            user_id=participant.id,
                            box_set_id=b_id,
                            event_name="box_track_acquired",
                            payload={
                                "slug": info["box"].slug,
                                "position": t.position,
                                "video_id": received_vid,
                                "source": "trade",
                                "owned": info["owned"],
                                "counted": info["counted"],
                            },
                            now=now,
                        )

    await session.commit()
    await session.refresh(other_card)
    copies_map = await get_copies_left_map(session, [other_card.video_id])
    weekly_metric = str(configs.get("weekly_metric", {}).get("metric", "entrees"))
    walkout_cfg = configs.get("walkout_thresholds")
    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    sticker_params = await _load_sticker_params_map(session)
    return {
        "status": "matched",
        "received_card": serialize_user_card(
            other_card,
            other_short,
            eco,
            copies_left=copies_map.get(other_card.video_id, 1),
            weekly_metric=weekly_metric,
            case_tiers=case_tiers,
            case_finishes=case_finishes,
            sticker_effect_params=sticker_params,
            walkout_cfg=walkout_cfg,
        ).model_dump(mode="json"),
        "message": f"Échange à l'aveugle validé avec @{other_name} !",
    }


async def _unlock_trade_cards(session: AsyncSession, trade: Trade) -> None:
    ids = [cid for cid in (trade.initiator_card_id, trade.recipient_card_id) if cid is not None]
    if not ids:
        return
    ordered = sorted(ids, key=str)
    cards = (
        await session.execute(
            select(UserCard)
            .where(UserCard.id.in_(ordered))
            .order_by(UserCard.id)
            .with_for_update(of=UserCard)
        )
    ).scalars().all()
    for c in cards:
        if c.locked_by_trade_id == trade.id:
            c.locked_by_trade_id = None


async def cancel_trade_atomic(
    session: AsyncSession,
    *,
    share_code: str,
    acting_user: User,
) -> Trade:
    trade_res = await session.execute(
        select(Trade)
        .where(Trade.share_code == share_code.strip().upper())
        .with_for_update()
    )
    trade = trade_res.scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Trade offer not found.")
    if acting_user.id not in (trade.initiator_user_id, trade.recipient_user_id):
        raise HTTPException(status_code=403, detail="Not a participant in this trade.")
    if trade.status not in (TradeStatus.OPEN.value, TradeStatus.PENDING_CONFIRM.value):
        raise HTTPException(status_code=409, detail=f"Trade cannot be cancelled (status={trade.status}).")

    await _unlock_trade_cards(session, trade)
    trade.status = TradeStatus.CANCELLED.value
    await session.commit()
    await session.refresh(trade)
    return trade
