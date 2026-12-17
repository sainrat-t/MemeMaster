"""Direct 1v1 Trades & Mystery Swap routes (OAuth required, share code, equal rarity, atomic swap)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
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
    create_trade_offer,
    feature_trade_offer,
    get_trade_by_code,
    get_user_trade_status,
    propose_trade_counterpart,
    serialize_trade_with_exemplars,
    serialize_trades_with_exemplars,
    start_mystery_trade_atomic,
)

router = APIRouter(prefix="/api/trades", tags=["trades"])


@router.get("/status")
async def trade_status(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_user_trade_status(db, user)


@router.post("/mystery")
async def mystery_trade(
    payload: MysteryTradeRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await start_mystery_trade_atomic(db, user=user, card_id=payload.card_id)


@router.get("", response_model=list[TradeOut])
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
                )
            )
            .order_by(Trade.created_at.desc())
            .limit(50)
        )
    ).scalars().all()
    return await serialize_trades_with_exemplars(db, list(rows))


@router.post("", response_model=TradeOut, status_code=status.HTTP_201_CREATED)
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
    )
    return await serialize_trade_with_exemplars(db, trade)


@router.get("/{share_code}", response_model=TradeOut)
async def inspect_trade(
    share_code: str,
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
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


@router.post("/{share_code}/cancel", response_model=TradeOut)
async def cancel_trade(
    share_code: str,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> TradeOut:
    trade = await cancel_trade_atomic(db, share_code=share_code, acting_user=user)
    return await serialize_trade_with_exemplars(db, trade)
