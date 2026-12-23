"""
Atomic 1v1 Direct Trades + Mystery Swap Service (MANIFESTE §7, §10.3 + SPEC_V1 §4.2, §5.5).
- OAuth linked accounts only (no guests)
- Equal rarity strictly enforced (anti-alt-farming)
- Daily cap (5 trades / day / account)
- 24h expiration; a reply opens a new 24h window to confirm it
- One live offer for everyone (public or blind) + one live offer in the Ciné-Club per player
- The received tape waits at the counter: each player collects it on the next visit (animation, bonus, quests)
- A programmed tape cannot be exchanged, a tape in an exchange cannot be programmed
- Deadlock-free ordered UUID SELECT ... FOR UPDATE locking on both user_cards
- Daily trade bonus: 1/day max ONLY when received Short is new in user's collection (+50 Bobines)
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
    TradeAudience,
    TradeStatus,
)
from app.core.game_config import get_all_game_configs, get_game_config
from app.models.catalog import ShortCatalog, StickerDefinition
from app.models.cine_club import CineClub, CineClubMember
from app.models.game import ShowcaseSlot, Trade, UserCard
from app.models.social import CardTradeHistory, MysteryTradeEntry, Notification, WishlistEntry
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
from app.services.trade_locks import (
    ACTIVE_TRADE_STATUSES,
    ALBUM_TRADE_ERROR,
    drop_blind_entry,
    ensure_card_not_programmed,
    ensure_not_in_album,
    notify_trade,
    unlock_trade_cards,
)
from app.services.wishlist_service import fulfil_wishes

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
        if t.target_user_id is not None:
            user_ids.add(t.target_user_id)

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
        target_u = users_map.get(t.target_user_id) if t.target_user_id else None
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
                audience=t.audience,
                club_id=t.club_id,
                target_user_id=t.target_user_id,
                target_username=target_u.username if target_u else None,
                expires_at=t.expires_at,
                created_at=t.created_at,
                completed_at=t.completed_at,
                initiator_collected_at=t.initiator_collected_at,
                recipient_collected_at=t.recipient_collected_at,
                initiator_avatar=init_u.avatar_json if init_u else None,
                recipient_avatar=recip_u.avatar_json if recip_u else None,
                target_avatar=target_u.avatar_json if target_u else None,
                bonus_shards=getattr(t, "granted_bonus", 0),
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


async def _blind_entry(session: AsyncSession, user_id: uuid.UUID, *, lock: bool = False) -> MysteryTradeEntry | None:
    q = select(MysteryTradeEntry).where(
        MysteryTradeEntry.user_id == user_id, MysteryTradeEntry.matched_at.is_(None)
    )
    return (await session.execute(q.limit(1).with_for_update() if lock else q.limit(1))).scalar_one_or_none()


async def find_live_offer(session: AsyncSession, user_id: uuid.UUID, audience: str) -> Trade | None:
    return (
        await session.execute(
            select(Trade)
            .where(
                Trade.initiator_user_id == user_id,
                Trade.audience == audience,
                Trade.status.in_(ACTIVE_TRADE_STATUSES),
            )
            .limit(1)
        )
    ).scalar_one_or_none()


async def _ensure_offer_slot_free(session: AsyncSession, user_id: uuid.UUID, audience: str) -> None:
    """One live offer for everyone (public or blind), one in the club. The user row lock serializes creations."""
    await session.execute(select(User.id).where(User.id == user_id).with_for_update())
    if audience == TradeAudience.CLUB.value:
        if await find_live_offer(session, user_id, audience) is not None:
            raise HTTPException(
                status_code=409, detail="Tu as déjà une offre dans ton Ciné-Club. Retire-la pour en faire une autre."
            )
        return
    if (
        await find_live_offer(session, user_id, TradeAudience.PUBLIC.value) is not None
        or await _blind_entry(session, user_id) is not None
    ):
        raise HTTPException(
            status_code=409, detail="Tu as déjà une offre pour tout le monde. Retire-la pour en faire une autre."
        )


async def _ensure_daily_room(
    session: AsyncSession, user_id: uuid.UUID, now: datetime, daily_limit: int, *, with_replies: bool = False
) -> None:
    """5 exchanges a day. A new reply also counts the replies still waiting, so tapes cannot pile up."""
    used = await _count_completed_trades_today(session, user_id, now)
    if with_replies:
        used += int(
            (
                await session.execute(
                    select(func.count(Trade.id)).where(
                        Trade.recipient_user_id == user_id,
                        Trade.status == TradeStatus.PENDING_CONFIRM.value,
                    )
                )
            ).scalar()
            or 0
        )
    if used >= daily_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Limite atteinte : {daily_limit} échanges par jour.",
        )


async def _shared_club_id(session: AsyncSession, user_id: uuid.UUID, other_id: uuid.UUID | None, club_id: uuid.UUID | None) -> uuid.UUID:
    """Active club of `user_id` (shared with `other_id` when given), restricted to `club_id` when given."""
    q = (
        select(CineClub.id)
        .join(CineClubMember, CineClubMember.club_id == CineClub.id)
        .where(CineClubMember.user_id == user_id, CineClub.is_active.is_(True))
        .order_by(CineClubMember.joined_at.desc())
    )
    if club_id is not None:
        q = q.where(CineClub.id == club_id)
    if other_id is not None:
        q = q.where(
            CineClub.id.in_(select(CineClubMember.club_id).where(CineClubMember.user_id == other_id))
        )
    found = (await session.execute(q.limit(1))).scalar_one_or_none()
    if found is None:
        raise HTTPException(status_code=403, detail="Cette offre est réservée aux membres du Ciné-Club.")
    return found


def _awaits_pickup_by(user_id: uuid.UUID):
    return (Trade.status == TradeStatus.COMPLETED.value) & or_(
        (Trade.initiator_user_id == user_id) & Trade.initiator_collected_at.is_(None),
        (Trade.recipient_user_id == user_id) & Trade.recipient_collected_at.is_(None),
    )


async def get_user_trade_status(session: AsyncSession, user: User) -> dict:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    social = configs["social_limits"]
    eco = configs["economy"]
    used = await _count_completed_trades_today(session, user.id, now)
    public = await find_live_offer(session, user.id, TradeAudience.PUBLIC.value)
    club = await find_live_offer(session, user.id, TradeAudience.CLUB.value)
    blind = await _blind_entry(session, user.id)
    pickups = (
        await session.execute(
            select(Trade.share_code).where(_awaits_pickup_by(user.id)).order_by(Trade.completed_at)
        )
    ).scalars().all()
    return {
        "daily_trades_used": used,
        "daily_trades_limit": int(social.get("daily_trades_limit", 5)),
        "daily_bonus_available": user.last_trade_bonus_date != now.date(),
        "daily_bonus_shards": int(eco.get("trade_daily_bonus_shards", 50)),
        "public_offer_code": public.share_code if public else None,
        "pickup_codes": list(pickups),
        "club_offer_code": club.share_code if club else None,
        "blind_offer": (
            {"card_id": str(blind.user_card_id), "rarity": blind.rarity, "expires_at": blind.expires_at}
            if blind
            else None
        ),
        "feature_cost_shards": int(eco.get("trade_feature_cost_shards", 50)),
    }


async def create_trade_offer(
    session: AsyncSession,
    *,
    initiator: User,
    initiator_card_id: uuid.UUID,
    desired_video_id: str | None = None,
    is_featured: bool = False,
    audience: str = TradeAudience.PUBLIC.value,
    club_id: uuid.UUID | None = None,
    target_user_id: uuid.UUID | None = None,
) -> Trade:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    social_cfg = configs["social_limits"]
    eco = configs["economy"]
    daily_limit = int(social_cfg.get("daily_trades_limit", 5))
    expiry_hours = int(social_cfg.get("trade_expiry_hours", 24))
    feature_cost = int(eco.get("trade_feature_cost_shards", 50))

    await _ensure_daily_room(session, initiator.id, now, daily_limit)
    if audience == TradeAudience.CLUB.value:
        if target_user_id == initiator.id:
            raise HTTPException(status_code=400, detail="Choisis un autre membre du Ciné-Club.")
        club_id = await _shared_club_id(session, initiator.id, target_user_id, club_id)
    else:
        club_id = target_user_id = None
    await _ensure_offer_slot_free(session, initiator.id, audience)

    card_res = await session.execute(
        select(UserCard).where(UserCard.id == initiator_card_id).with_for_update(of=UserCard)
    )
    card = card_res.scalar_one_or_none()
    if card is None or card.user_id != initiator.id:
        raise HTTPException(status_code=404, detail="Cassette introuvable.")
    if card.is_recycled:
        raise HTTPException(status_code=400, detail="Cette cassette a été recyclée.")
    if card.locked_by_trade_id is not None:
        raise HTTPException(status_code=409, detail="Cette cassette est déjà dans un échange.")
    await ensure_card_not_programmed(session, card)
    await ensure_not_in_album(session, [card.id], ALBUM_TRADE_ERROR)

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
        audience=audience,
        club_id=club_id,
        target_user_id=target_user_id,
        is_featured=is_featured,
        featured_until=featured_until,
        expires_at=now + timedelta(hours=expiry_hours),
    )
    session.add(trade)
    await session.flush()

    card.locked_by_trade_id = trade.id
    if target_user_id is not None:
        notify_trade(
            session,
            user_id=target_user_id,
            title=f"@{initiator.username or 'Un membre'} te propose un échange",
            body=f"« {short.clean_title} » contre une de tes cassettes.",
            link_path=f"/swap/{trade.share_code}",
        )
    await session.commit()
    await session.refresh(trade)
    return trade


async def list_market_offers(
    session: AsyncSession,
    *,
    user: User,
    scope: str,
    rarity: str | None = None,
    limit: int = 50,
) -> list[Trade]:
    """Le rayon des échanges : offers of the others still waiting for a reply, wished films first."""
    wished = select(WishlistEntry.video_id).where(WishlistEntry.user_id == user.id)
    q = (
        select(Trade)
        .join(UserCard, UserCard.id == Trade.initiator_card_id)
        .where(
            Trade.status == TradeStatus.OPEN.value,
            Trade.expires_at > datetime.now(timezone.utc),
            Trade.initiator_user_id != user.id,
            Trade.audience == scope,
        )
        .order_by(
            Trade.is_featured.desc(), UserCard.video_id.in_(wished).desc(), Trade.created_at.desc()
        )
        .limit(limit)
    )
    if scope == TradeAudience.CLUB.value:
        q = q.where(
            Trade.club_id.in_(select(CineClubMember.club_id).where(CineClubMember.user_id == user.id)),
            or_(Trade.target_user_id.is_(None), Trade.target_user_id == user.id),
        )
    if rarity:
        q = q.where(Trade.required_rarity == rarity)
    return list((await session.execute(q)).scalars().all())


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
        raise HTTPException(status_code=404, detail="Offre introuvable.")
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
        raise HTTPException(status_code=404, detail="Offre introuvable.")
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
        raise HTTPException(status_code=404, detail="Offre introuvable.")
    if trade.status != TradeStatus.OPEN.value:
        raise HTTPException(status_code=409, detail="Un autre joueur a déjà répondu, ou l'offre est terminée.")
    if trade.expires_at <= now:
        await unlock_trade_cards(session, trade)
        trade.status = TradeStatus.EXPIRED.value
        await session.commit()
        raise HTTPException(status_code=410, detail="Cette offre a expiré.")
    if trade.initiator_user_id == recipient.id:
        raise HTTPException(status_code=400, detail="C'est ta propre offre.")

    if trade.target_user_id is not None and trade.target_user_id != recipient.id:
        raise HTTPException(status_code=403, detail="Cette offre est adressée à un autre joueur.")
    if trade.audience == TradeAudience.CLUB.value and trade.club_id is not None:
        await _shared_club_id(session, recipient.id, None, trade.club_id)

    # Serializes the recipient's own replies, so the daily cap holds under concurrent requests
    await session.execute(select(User.id).where(User.id == recipient.id).with_for_update())
    await _ensure_daily_room(session, recipient.id, now, daily_limit, with_replies=True)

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
    await ensure_card_not_programmed(session, init_card)
    if r_card is None or r_card.user_id != recipient.id:
        raise HTTPException(status_code=404, detail="Cassette introuvable.")
    if r_card.is_recycled:
        raise HTTPException(status_code=400, detail="Cette cassette a été recyclée.")
    if r_card.locked_by_trade_id is not None:
        raise HTTPException(status_code=409, detail="Cette cassette est déjà dans un échange.")
    await ensure_card_not_programmed(session, r_card)
    await ensure_not_in_album(session, [r_card.id], ALBUM_TRADE_ERROR)

    r_short = await session.get(ShortCatalog, r_card.video_id)
    assert r_short is not None

    if r_short.current_rarity != trade.required_rarity:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Il faut une cassette {trade.required_rarity.capitalize()}.",
        )
    if trade.desired_video_id and r_card.video_id != trade.desired_video_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ce joueur attend un autre film.",
        )

    trade.recipient_user_id = recipient.id
    trade.recipient_card_id = r_card.id
    trade.status = TradeStatus.PENDING_CONFIRM.value
    r_card.locked_by_trade_id = trade.id
    # A reply near the end must not be lost: the initiator gets a full window to confirm it
    trade.expires_at = max(
        trade.expires_at, now + timedelta(hours=int(social_cfg.get("trade_expiry_hours", 24)))
    )

    notify_trade(
        session,
        user_id=trade.initiator_user_id,
        title=f"@{recipient.username or 'Un joueur'} a répondu à ton offre",
        body=f"« {r_short.clean_title} » contre ta cassette. À toi de valider.",
        link_path=f"/swap/{trade.share_code}",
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
) -> int:
    """
    Returns the Bobines won by `user`. Manifeste §12:
    - Daily trade bonus (1/day max): ONLY if the received film is new in the collection -> +50 Bobines.
    - Referral first-trade bonus: referrer gets shards when referee completes their very first trade.
    """
    today = now.date()
    won = 0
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
            won = bonus_shards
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
    return won


async def _hand_over_card(
    session: AsyncSession, *, trade: Trade, user: User, card: UserCard, now: datetime, configs: dict
) -> None:
    """
    The player takes the received tape from the counter: it joins the Vidéothèque, and only then come the bonus,
    quests and box sets. `user` and `card` must be locked by the caller.
    """
    card.locked_by_trade_id = None
    if user.id == trade.initiator_user_id:
        trade.initiator_collected_at = now
    else:
        trade.recipient_collected_at = now
    await fulfil_wishes(session, user.id, [card.video_id])
    already_owned = (
        await session.execute(
            select(UserCard.id)
            .where(
                UserCard.user_id == user.id,
                UserCard.video_id == card.video_id,
                UserCard.id != card.id,
                UserCard.is_recycled.is_(False),
            )
            .limit(1)
        )
    ).scalar_one_or_none() is not None

    trade.granted_bonus = await _grant_post_trade_rewards(
        session,
        user=user,
        received_video_id=card.video_id,
        received_card_id=card.id,
        now=now,
        eco=configs["economy"],
        social=configs["social_limits"],
    )
    if trade.audience != TradeAudience.BLIND.value:
        await record_quest_progress(
            session, user.id, QuestActionType.COMPLETE_TRADE.value, amount=1, now=now
        )
        await unlock_achievement(session, user, "first_trade")

    # Box Sets (§1.2 & §2.4): progress & milestones in the same transaction
    await session.flush()
    prog_map, _ = await recompute_user_box_progress(
        session, user=user, trigger_source="trade", allow_rewards=True, now=now
    )
    if already_owned:
        return
    for b_id, info in prog_map.items():
        for t in info["tracks"]:
            if t.video_id == card.video_id:
                await record_box_analytics(
                    session,
                    user_id=user.id,
                    box_set_id=b_id,
                    event_name="box_track_acquired",
                    payload={
                        "slug": info["box"].slug,
                        "position": t.position,
                        "video_id": card.video_id,
                        "source": "trade",
                        "owned": info["owned"],
                        "counted": info["counted"],
                    },
                    now=now,
                )


async def collect_trade_atomic(session: AsyncSession, *, share_code: str, acting_user: User) -> Trade:
    """Back at Erickson's counter: take the tape of an exchange concluded while the player was away."""
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    trade = (
        await session.execute(
            select(Trade).where(Trade.share_code == share_code.strip().upper()).with_for_update()
        )
    ).scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Offre introuvable.")
    if acting_user.id == trade.initiator_user_id:
        card_id, collected_at = trade.recipient_card_id, trade.initiator_collected_at
    elif acting_user.id == trade.recipient_user_id:
        card_id, collected_at = trade.initiator_card_id, trade.recipient_collected_at
    else:
        raise HTTPException(status_code=403, detail="Cet échange ne te concerne pas.")
    if trade.status != TradeStatus.COMPLETED.value:
        raise HTTPException(status_code=409, detail="Cet échange n'est pas encore validé.")
    if collected_at is not None:
        return trade  # a second tap or a replay changes nothing

    card = (
        await session.execute(select(UserCard).where(UserCard.id == card_id).with_for_update(of=UserCard))
    ).scalar_one_or_none()
    if card is None or card.user_id != acting_user.id:
        raise HTTPException(status_code=404, detail="Cassette introuvable.")
    user = (
        await session.execute(select(User).where(User.id == acting_user.id).with_for_update())
    ).scalar_one()
    await _hand_over_card(session, trade=trade, user=user, card=card, now=now, configs=configs)
    await session.commit()
    await session.refresh(trade)
    return trade


async def accept_trade_atomic(
    session: AsyncSession,
    *,
    share_code: str,
    acting_user: User,
) -> Trade:
    now = datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    social_cfg = configs["social_limits"]
    daily_limit = int(social_cfg.get("daily_trades_limit", 5))

    trade_res = await session.execute(
        select(Trade)
        .where(Trade.share_code == share_code.strip().upper())
        .with_for_update()
    )
    trade = trade_res.scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Offre introuvable.")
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
        await unlock_trade_cards(session, trade)
        trade.status = TradeStatus.EXPIRED.value
        await session.commit()
        raise HTTPException(status_code=410, detail="Cette offre a expiré.")

    for uid in (trade.initiator_user_id, trade.recipient_user_id):
        if await _count_completed_trades_today(session, uid, now) >= daily_limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="L'un de vous deux a déjà fait ses échanges du jour.",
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
    await ensure_card_not_programmed(session, init_card)
    await ensure_card_not_programmed(session, recip_card)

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

    # Atomic ownership swap + provenance history + remove from stale showcases
    init_card.user_id = trade.recipient_user_id
    recip_card.user_id = trade.initiator_user_id
    init_card.traded_from_username = init_name
    recip_card.traded_from_username = recip_name
    init_card.acquisition_source = "trade"
    recip_card.acquisition_source = "trade"
    # Both tapes stay locked by the trade until collected; the initiator is at the counter and collects below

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
    notify_trade(
        session,
        user_id=recip_user.id,
        title=f"@{init_name} a validé l'échange",
        body=f"« {init_short.clean_title} » t'attend chez Erickson.",
        link_path=f"/swap/{trade.share_code}",
    )

    await _hand_over_card(session, trade=trade, user=init_user, card=recip_card, now=now, configs=configs)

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
    await _ensure_daily_room(session, user.id, now, int(social_cfg.get("daily_trades_limit", 5)))
    await _ensure_offer_slot_free(session, user.id, TradeAudience.BLIND.value)

    card_res = await session.execute(
        select(UserCard).where(UserCard.id == card_id, UserCard.user_id == user.id).with_for_update(of=UserCard)
    )
    my_card = card_res.scalar_one_or_none()
    if my_card is None or my_card.is_recycled:
        raise HTTPException(status_code=404, detail="Cassette introuvable.")
    if my_card.locked_by_trade_id is not None:
        raise HTTPException(status_code=409, detail="Cette cassette est déjà dans un échange.")
    await ensure_card_not_programmed(session, my_card)
    await ensure_not_in_album(session, [my_card.id], ALBUM_TRADE_ERROR)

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
            or_(MysteryTradeEntry.expires_at.is_(None), MysteryTradeEntry.expires_at > now),
        )
        .order_by(MysteryTradeEntry.created_at.asc())
        .limit(1)
        .with_for_update(skip_locked=True)
    )
    match = match_res.scalar_one_or_none()

    if match is None:
        # The tape may have gone through a past blind exchange (one row per tape)
        await session.execute(
            delete(MysteryTradeEntry).where(
                MysteryTradeEntry.user_card_id == my_card.id, MysteryTradeEntry.matched_at.is_not(None)
            )
        )
        entry = MysteryTradeEntry(
            user_id=user.id,
            user_card_id=my_card.id,
            rarity=rarity,
            expires_at=now + timedelta(hours=int(social_cfg.get("trade_expiry_hours", 24))),
        )
        session.add(entry)
        await session.flush()
        my_card.locked_by_trade_id = entry.id
        await session.commit()
        return {
            "status": "queued",
            "expires_at": entry.expires_at,
            "message": "Ta cassette attend au comptoir. Tu seras prévenu dès qu'elle est échangée.",
        }

    # Instant atomic match!
    other_card = (
        await session.execute(
            select(UserCard).where(UserCard.id == match.user_card_id).with_for_update(of=UserCard)
        )
    ).scalar_one()
    await ensure_card_not_programmed(session, other_card)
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

    my_card.user_id = other.id
    other_card.user_id = me.id
    my_card.traded_from_username = me_name
    other_card.traded_from_username = other_name
    my_card.acquisition_source = "trade"
    other_card.acquisition_source = "trade"
    match.matched_at = now
    # Kept as a completed exchange: it counts in the daily cap and shows in the history
    blind_trade = Trade(
        initiator_user_id=other.id,
        initiator_card_id=other_card.id,
        recipient_user_id=me.id,
        recipient_card_id=my_card.id,
        required_rarity=rarity,
        audience=TradeAudience.BLIND.value,
        status=TradeStatus.COMPLETED.value,
        expires_at=now,
        completed_at=now,
    )
    session.add(blind_trade)
    await session.flush()
    my_card.locked_by_trade_id = blind_trade.id  # waits at the counter for the other player

    session.add(CardTradeHistory(user_card_id=my_card.id, from_username=me_name, to_username=other_name, traded_at=now))
    session.add(CardTradeHistory(user_card_id=other_card.id, from_username=other_name, to_username=me_name, traded_at=now))

    await _hand_over_card(session, trade=blind_trade, user=me, card=other_card, now=now, configs=configs)

    other_short = await session.get(ShortCatalog, other_card.video_id)

    notify_trade(
        session,
        user_id=other.id,
        title="Échange à l'aveugle réussi",
        body="Une cassette t'attend chez Erickson.",
        link_path=f"/swap/{blind_trade.share_code}",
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
        "share_code": blind_trade.share_code,
        "bonus_shards": blind_trade.granted_bonus,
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


async def withdraw_blind_entry(session: AsyncSession, *, user: User) -> None:
    entry = await _blind_entry(session, user.id, lock=True)
    if entry is None:
        raise HTTPException(status_code=404, detail="Tu n'as pas de cassette à l'aveugle.")
    await drop_blind_entry(session, entry)
    await session.commit()


async def _lock_live_trade(session: AsyncSession, share_code: str, acting_user: User) -> Trade:
    trade = (
        await session.execute(
            select(Trade).where(Trade.share_code == share_code.strip().upper()).with_for_update()
        )
    ).scalar_one_or_none()
    if trade is None:
        raise HTTPException(status_code=404, detail="Offre introuvable.")
    if acting_user.id not in (trade.initiator_user_id, trade.recipient_user_id, trade.target_user_id):
        raise HTTPException(status_code=403, detail="Cet échange ne te concerne pas.")
    if trade.status not in ACTIVE_TRADE_STATUSES:
        raise HTTPException(status_code=409, detail="Cet échange est déjà terminé.")
    return trade


async def decline_trade_atomic(
    session: AsyncSession,
    *,
    share_code: str,
    acting_user: User,
) -> Trade:
    """
    Says no without killing the offer:
    - initiator refuses a reply, or the other player takes it back -> the offer returns to the counter;
    - the member an offer was addressed to refuses it -> the offer is closed.
    """
    trade = await _lock_live_trade(session, share_code, acting_user)
    name = f"@{acting_user.username or 'Un joueur'}"

    if trade.status == TradeStatus.OPEN.value:
        if acting_user.id == trade.initiator_user_id:
            raise HTTPException(status_code=409, detail="Personne n'a encore répondu à ton offre.")
        await unlock_trade_cards(session, trade)
        trade.status = TradeStatus.CANCELLED.value
        notify_trade(
            session,
            user_id=trade.initiator_user_id,
            title=f"{name} a refusé ton offre",
            body="Ta cassette est revenue dans ta Vidéothèque.",
        )
    else:
        by_initiator = acting_user.id == trade.initiator_user_id
        other_id = trade.recipient_user_id if by_initiator else trade.initiator_user_id
        reply_card = (
            await session.execute(
                select(UserCard).where(UserCard.id == trade.recipient_card_id).with_for_update(of=UserCard)
            )
        ).scalar_one_or_none()
        if reply_card is not None and reply_card.locked_by_trade_id == trade.id:
            reply_card.locked_by_trade_id = None
        trade.recipient_user_id = None
        trade.recipient_card_id = None
        trade.status = TradeStatus.OPEN.value
        if other_id is not None:
            notify_trade(
                session,
                user_id=other_id,
                title=f"{name} a refusé ta cassette" if by_initiator else f"{name} a repris sa cassette",
                body=(
                    "Elle est revenue dans ta Vidéothèque."
                    if by_initiator
                    else "Ton offre est de nouveau ouverte."
                ),
                link_path="/swap" if by_initiator else f"/swap/{trade.share_code}",
            )
    await session.commit()
    await session.refresh(trade)
    return trade


async def cancel_trade_atomic(
    session: AsyncSession,
    *,
    share_code: str,
    acting_user: User,
) -> Trade:
    """The initiator takes the offer off the counter. Anybody else can only decline."""
    trade = await _lock_live_trade(session, share_code, acting_user)
    if acting_user.id != trade.initiator_user_id:
        return await decline_trade_atomic(session, share_code=share_code, acting_user=acting_user)

    await unlock_trade_cards(session, trade)
    trade.status = TradeStatus.CANCELLED.value
    other_id = trade.recipient_user_id or trade.target_user_id
    if other_id is not None:
        notify_trade(
            session,
            user_id=other_id,
            title=f"@{acting_user.username or 'Un joueur'} a retiré son offre",
            body=(
                "Ta cassette est revenue dans ta Vidéothèque."
                if trade.recipient_user_id
                else "Il n'y a plus rien à répondre."
            ),
        )
    await session.commit()
    await session.refresh(trade)
    return trade
