"""Fishing (M§22.9): who has Joseph's rod, how many worms are left, and every cast."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Index, Integer, String, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FishingPlayer(Base):
    """One row per player who has met Joseph. `baits` may exceed the daily amount: a refill never takes any back."""

    __tablename__ = "fishing_players"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    baits: Mapped[int] = mapped_column(Integer, nullable=False)
    refilled_on: Mapped[date] = mapped_column(Date, nullable=False)
    rod_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class FishingCast(Base):
    """One worm spent. `species` stays empty when the line broke or the game was closed.

    `rares`: the exceptional fish drawn for this cast. `bobines`: what the catch paid.
    """

    __tablename__ = "fishing_casts"
    __table_args__ = (Index("ix_fishing_casts_user_species", "user_id", "species"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    cast_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    depth: Mapped[int | None] = mapped_column(Integer, nullable=True)
    species: Mapped[str | None] = mapped_column(String(24), nullable=True)
    size_cm: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rares: Mapped[list[str] | None] = mapped_column(JSONB, nullable=True)
    bobines: Mapped[int | None] = mapped_column(Integer, nullable=True)
