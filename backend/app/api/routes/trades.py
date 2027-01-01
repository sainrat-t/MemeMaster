"""Direct 1v1 Trades & Mystery Swap routes (OAuth required, share code, equal rarity, atomic swap)."""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_non_guest
from app.db.session import get_db
from app.models.game import Trade
from app.models.user import User
from app.schemas import CreateTradeRequest, MysteryTradeRequest, ProposeTradeRequest, TradeOut
from app.services.trade_service import (
    accept_trade_atomic,
    cancel_trade_atomic,
    collect_trade_atomic,
    create_trade_offer,
    decline_trade_atomic,
    feature_trade_offer,
    get_trade_by_code,
    get_user_trade_status,
    list_market_offers,
    propose_trade_counterpart,
    serialize_trade_with_exemplars,
    serialize_trades_with_exemplars,
    start_mystery_trade_atomic,
    withdraw_blind_entry,
)
from app.services.trade_locks import release_expired_trades, release_my_expired_trades

router = APIRouter(prefix="/api/trades", tags=["trades"])
FRESH = [Depends(release_my_expired_trades)]


@router.get("/status", dependencies=FRESH)
async def trade_status(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_user_trade_status(db, user)


@router.post("/mystery", dependencies=FRESH)
async def mystery_trade(
    payload: MysteryTradeRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await start_mystery_trade_atomic(db, user=user, card_id=payload.card_id)


@router.delete("/mystery", status_code=status.HTTP_204_NO_CONTENT)
async def withdraw_mystery(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> None:
    await withdraw_blind_entry(db, user=user)


@router.get("/market", response_model=list[TradeOut])
async def market(
    scope: Literal["public", "club"] = "public",
    rarity: str | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> list[TradeOut]:
    offers = await list_market_offers(db, user=user, scope=scope, rarity=rarity, limit=limit)
    return await serialize_trades_with_exemplars(db, offers)


@router.get("", response_model=list[TradeOut], dependencies=FRESH)
async def list_my_trades(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> list[TradeOut]:
    rows = (
        await db.execute(
            select(Trade)
            .where(
                or_(
                    Trade.initiator_user_id == user.id,
                    Trade.recipient_user_id == user.id,
                    Trade.target_user_id == user.id,
                )
            )
            .order_by(Trade.created_at.desc())
            .limit(50)
        )
    ).scalars().all()
    return await serialize_trades_with_exemplars(db, list(rows))


@router.post("", response_model=TradeOut, status_code=status.HTTP_201_CREATED, dependencies=FRESH)
async def create_trade(
    payload: CreateTradeRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await create_trade_offer(
        db,
        initiator=user,
        initiator_card_id=payload.initiator_card_id,
        desired_video_id=payload.desired_video_id,
        is_featured=payload.is_featured,
        audience=payload.audience,
        club_id=payload.club_id,
        target_user_id=payload.target_user_id,
    )
    return await serialize_trade_with_exemplars(db, trade)


@router.get("/{share_code}", response_model=TradeOut)
async def inspect_trade(
    share_code: str,
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    await release_expired_trades(db, share_code=share_code)
    trade = await get_trade_by_code(db, share_code)
    return await serialize_trade_with_exemplars(db, trade)


@router.post("/{share_code}/feature", response_model=TradeOut)
async def feature_trade(
    share_code: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await feature_trade_offer(db, share_code=share_code, acting_user=user)
    return await serialize_trade_with_exemplars(db, trade)


@router.post("/{share_code}/propose", response_model=TradeOut)
async def propose_trade(
    share_code: str,
    payload: ProposeTradeRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await propose_trade_counterpart(
        db,
        share_code=share_code,
        recipient=user,
        recipient_card_id=payload.recipient_card_id,
    )
    return await serialize_trade_with_exemplars(db, trade)


@router.post("/{share_code}/accept", response_model=TradeOut)
async def accept_trade(
    share_code: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await accept_trade_atomic(db, share_code=share_code, acting_user=user)
    return await serialize_trade_with_exemplars(db, trade)


@router.post("/{share_code}/collect", response_model=TradeOut)
async def collect_trade(
    share_code: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await collect_trade_atomic(db, share_code=share_code, acting_user=user)
    return await serialize_trade_with_exemplars(db, trade)


@router.post("/{share_code}/decline", response_model=TradeOut)
async def decline_trade(
    share_code: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await decline_trade_atomic(db, share_code=share_code, acting_user=user)
    return await serialize_trade_with_exemplars(db, trade)


@router.post("/{share_code}/cancel", response_model=TradeOut)
async def cancel_trade(
    share_code: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await cancel_trade_atomic(db, share_code=share_code, acting_user=user)
    return await serialize_trade_with_exemplars(db, trade)
