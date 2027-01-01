"""FloydBook, the player's profile (M§22.8): trophies kept for good, daily visits and pokes."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class FloydbookTrophy(Base):
    """One row per tier reached. A trophy is never lost, even if the count behind it goes down."""

    __tablename__ = "floydbook_trophies"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    family: Mapped[str] = mapped_column(String(24), primary_key=True)
    tier: Mapped[str] = mapped_column(String(8), primary_key=True)
    earned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    week_key: Mapped[str | None] = mapped_column(String(16), nullable=True)


class FloydbookContact(Base):
    """Last visit and last « coup de bec » from one player to another: one of each counts per day."""

    __tablename__ = "floydbook_contacts"

    from_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    to_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    last_visit_day: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_poke_day: Mapped[date | None] = mapped_column(Date, nullable=True)
