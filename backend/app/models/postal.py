"""Postal sorting mini-game (La Poste / Floyd): daily shifts, scores, records, and Bobines."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Index, Integer, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class PostalPlayer(Base):
    """One row per player who has sorted at Floyd's post office. `shifts` refills daily at midnight Paris."""

    __tablename__ = "postal_players"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    shifts: Mapped[int] = mapped_column(Integer, nullable=False)
    refilled_on: Mapped[date] = mapped_column(Date, nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    # When Floyd handed over his stamp. Without it, no shift
    stamp_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PostalShift(Base):
    """One postal shift played at Floyd's stand. `tier` is the level reached, 0..6 (shown as 1..7), or None when 0 parcels sorted."""

    __tablename__ = "postal_shifts"
    __table_args__ = (
        Index("ix_postal_shifts_user_ended", "user_id", "ended_at"),
        Index("ix_postal_shifts_sorted", "sorted_count"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    sorted_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    errors_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    best_combo: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tier: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bobines: Mapped[int | None] = mapped_column(Integer, nullable=True)
