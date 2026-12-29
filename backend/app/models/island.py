"""Island visits: access policy and invitations (shareable codes or nominative invites)."""

from __future__ import annotations

import secrets
import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin

ISLAND_ACCESS_MODES: tuple[str, ...] = ("invite_only", "club_only", "open")


def generate_island_invite_code() -> str:
    return secrets.token_urlsafe(6).replace("-", "").replace("_", "").upper()[:8]


class IslandInvitation(Base, TimestampMixin):
    """An invitation allowing a player (or anyone holding `code`) to visit `host_user_id`'s island."""

    __tablename__ = "island_invitations"
    __table_args__ = (
        CheckConstraint(
            "max_uses IS NULL OR max_uses >= 1",
            name="island_invitation_max_uses_positive",
        ),
        CheckConstraint(
            "use_count >= 0",
            name="island_invitation_use_count_non_negative",
        ),
        CheckConstraint(
            "guest_user_id IS NULL OR guest_user_id != host_user_id",
            name="island_invitation_not_self",
        ),
        Index("ix_island_invitations_host_guest", "host_user_id", "guest_user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    host_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    guest_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    code: Mapped[str] = mapped_column(
        String(16), unique=True, nullable=False, default=generate_island_invite_code, index=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    max_uses: Mapped[int | None] = mapped_column(Integer, nullable=True)
    use_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )


class IslandInvitationUse(Base):
    """Tracks which visitors redeemed a shareable invitation so `max_uses` is idempotent per visitor."""

    __tablename__ = "island_invitation_uses"

    invitation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("island_invitations.id", ondelete="CASCADE"),
        primary_key=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        primary_key=True,
    )
    first_used_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
