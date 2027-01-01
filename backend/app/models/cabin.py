"""Projection booth mini-game (« En cabine ! », Émile): daily sessions, notes, records, and Bobines."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Index, Integer, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class CabinPlayer(Base):
    """One row per player who met Émile. `sessions` refills daily at midnight Paris."""

    __tablename__ = "cabin_players"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    sessions: Mapped[int] = mapped_column(Integer, nullable=False)
    refilled_on: Mapped[date] = mapped_column(Date, nullable=False)
    # When Émile handed over the headphones. Without them, no session
    headphones_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CabinSession(Base):
    """One session. `machine` (1..5) is the player's pick: it only changes the scenery."""

    __tablename__ = "cabin_sessions"
    __table_args__ = (Index("ix_cabin_sessions_user_ended", "user_id", "ended_at"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    machine: Mapped[int] = mapped_column(Integer, nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # Exchanges passed at each level, 0..3
    passed: Mapped[list[int] | None] = mapped_column(JSONB, nullable=True)
    perfect: Mapped[int | None] = mapped_column(Integer, nullable=True)
    excellent: Mapped[int | None] = mapped_column(Integer, nullable=True)
    good: Mapped[int | None] = mapped_column(Integer, nullable=True)
    misses: Mapped[int | None] = mapped_column(Integer, nullable=True)
    best_streak: Mapped[int | None] = mapped_column(Integer, nullable=True)
    finished: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    bobines: Mapped[int | None] = mapped_column(Integer, nullable=True)
