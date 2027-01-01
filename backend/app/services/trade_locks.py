"""
Exchange counter locks (M§12), shared by trades, programmation, inventory and hub:
- a tape in an exchange cannot be programmed, and a programmed tape cannot be exchanged;
- a tape received in an exchange waits at the counter, out of the Vidéothèque, until its new owner collects it;
- an expired offer frees its tapes as soon as anybody concerned comes back, and tells them.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.constants import TradeStatus
from app.db.session import get_db
from app.models.game import ShowcaseSlot, Trade, UserCard
from app.models.lineup import Lineup, LineupSlot
from app.models.social import MysteryTradeEntry, Notification
from app.models.user import User

ACTIVE_TRADE_STATUSES = (TradeStatus.OPEN.value, TradeStatus.PENDING_CONFIRM.value)

FROZEN_LINEUP_ERROR = (
    "Cette cassette est gelée dans une programmation verrouillée jusqu'à la publication du Tape Report."
)
DRAFT_LINEUP_ERROR = (
    "Cette cassette est dans ta programmation. Retire-la de sa salle pour l'échanger."
)


ALBUM_TRADE_ERROR = "Cette cassette est dans ton Album FloydBook. Retire-la de l'Album pour l'échanger."
ALBUM_RECYCLE_ERROR = "Cette cassette est dans ton Album FloydBook. Retire-la de l'Album pour la recycler."


def waiting_at_counter():
    """SQL condition on `UserCard`: received in a completed exchange, not collected yet."""
    return (
        select(Trade.id)
        .where(Trade.id == UserCard.locked_by_trade_id, Trade.status == TradeStatus.COMPLETED.value)
        .exists()
    )


def notify_trade(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    title: str,
    body: str,
    link_path: str = "/swap",
) -> None:
    session.add(
        Notification(user_id=user_id, kind="trade_offer", title=title, body=body, link_path=link_path)
    )


async def unlock_trade_cards(session: AsyncSession, trade: Trade) -> None:
    ids = sorted((c for c in (trade.initiator_card_id, trade.recipient_card_id) if c is not None), key=str)
    if not ids:
        return
    cards = (
        await session.execute(
            select(UserCard).where(UserCard.id.in_(ids)).order_by(UserCard.id).with_for_update(of=UserCard)
        )
    ).scalars().all()
    for card in cards:
        if card.locked_by_trade_id == trade.id:
            card.locked_by_trade_id = None


async def ensure_card_not_programmed(session: AsyncSession, card: UserCard) -> None:
    """409 when the tape sits in a locked programmation or in the draft being prepared (M§8, M§12)."""
    if card.locked_in_top5_week is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=FROZEN_LINEUP_ERROR)
    # A draft whose week is over was never locked: it no longer holds anything.
    oldest_live_week = datetime.now(timezone.utc).date() - timedelta(days=7)
    statuses = (
        await session.execute(
            select(Lineup.status)
            .join(LineupSlot, LineupSlot.lineup_id == Lineup.id)
            .where(
                LineupSlot.user_card_id == card.id,
                Lineup.user_id == card.user_id,
                or_(
                    Lineup.status == "locked",
                    (Lineup.status == "draft") & (Lineup.week_start_date >= oldest_live_week),
                ),
            )
        )
    ).scalars().all()
    if "locked" in statuses:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=FROZEN_LINEUP_ERROR)
    if statuses:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=DRAFT_LINEUP_ERROR)


async def ensure_not_in_album(session: AsyncSession, card_ids: list[uuid.UUID], detail: str) -> None:
    """409 when a tape is on show in the FloydBook Album (M§22.8)."""
    exposed = (
        await session.execute(select(ShowcaseSlot.user_card_id).where(ShowcaseSlot.user_card_id.in_(card_ids)).limit(1))
    ).scalar_one_or_none()
    if exposed is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


async def release_expired_trades(
    session: AsyncSession,
    *,
    user_id: uuid.UUID | None = None,
    share_code: str | None = None,
    now: datetime | None = None,
) -> int:
    """Close expired offers and blind entries, free their tapes, notify. Commits when something changed."""
    ref_now = now or datetime.now(timezone.utc)
    trades_q = select(Trade).where(Trade.status.in_(ACTIVE_TRADE_STATUSES), Trade.expires_at <= ref_now)
    if user_id is not None:
        trades_q = trades_q.where(or_(Trade.initiator_user_id == user_id, Trade.recipient_user_id == user_id))
    if share_code is not None:
        trades_q = trades_q.where(Trade.share_code == share_code.strip().upper())
    trades = (
        await session.execute(trades_q.order_by(Trade.id).limit(200).with_for_update(skip_locked=True))
    ).scalars().all()
    for trade in trades:
        await unlock_trade_cards(session, trade)
        trade.status = TradeStatus.EXPIRED.value
        for uid in {trade.initiator_user_id, trade.recipient_user_id} - {None}:
            notify_trade(
                session,
                user_id=uid,
                title="Échange expiré",
                body="Ta cassette est revenue dans ta Vidéothèque.",
            )

    entries = []
    if share_code is None:
        entries_q = select(MysteryTradeEntry).where(
            MysteryTradeEntry.matched_at.is_(None), MysteryTradeEntry.expires_at <= ref_now
        )
        if user_id is not None:
            entries_q = entries_q.where(MysteryTradeEntry.user_id == user_id)
        entries = (
            await session.execute(entries_q.limit(200).with_for_update(skip_locked=True))
        ).scalars().all()
        for entry in entries:
            await drop_blind_entry(session, entry)
            notify_trade(
                session,
                user_id=entry.user_id,
                title="Échange à l'aveugle expiré",
                body="Ta cassette est revenue dans ta Vidéothèque.",
            )

    released = len(trades) + len(entries)
    if released:
        await session.commit()
    return released


async def drop_blind_entry(session: AsyncSession, entry: MysteryTradeEntry) -> None:
    card = (
        await session.execute(
            select(UserCard).where(UserCard.id == entry.user_card_id).with_for_update(of=UserCard)
        )
    ).scalar_one_or_none()
    if card is not None and card.locked_by_trade_id == entry.id:
        card.locked_by_trade_id = None
    await session.delete(entry)


async def release_my_expired_trades(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Route dependency: the player never meets a tape held by an expired offer."""
    await release_expired_trades(db, user_id=user.id)
