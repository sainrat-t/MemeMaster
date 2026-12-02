"""Box Set models, user pin, progression, one-time milestones, and DB immutability triggers."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DDL,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    event,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import BOX_SET_ALL_POSITIONS, BoxSetStatus
from app.db.base import Base, TimestampMixin, utcnow

_POSITIONS_SQL = ", ".join(f"'{p}'" for p in BOX_SET_ALL_POSITIONS)


class BoxSet(Base, TimestampMixin):
    __tablename__ = "box_sets"
    __table_args__ = (
        CheckConstraint("char_length(name) >= 1 AND char_length(name) <= 24", name="box_set_name_max_24"),
        CheckConstraint("status IN ('draft', 'published')", name="box_set_status_valid"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(24), nullable=False)
    subtitle: Mapped[str] = mapped_column(String(160), nullable=False, default="")
    promise: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default=BoxSetStatus.DRAFT.value, index=True
    )
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    tracks: Mapped[list["BoxSetTrack"]] = relationship(
        back_populates="box_set", cascade="all, delete-orphan"
    )


class BoxSetTrack(Base):
    __tablename__ = "box_set_tracks"
    __table_args__ = (
        UniqueConstraint("box_set_id", "position", name="uq_box_set_track_position"),
        UniqueConstraint("box_set_id", "video_id", name="uq_box_set_track_video"),
        CheckConstraint(f"position IN ({_POSITIONS_SQL})", name="box_set_track_position_valid"),
        CheckConstraint("(position = 'BONUS') = is_bonus", name="box_set_track_bonus_position_match"),
        Index("ix_box_set_tracks_box_set_id", "box_set_id"),
        Index("ix_box_set_tracks_video_id", "video_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    box_set_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("box_sets.id", ondelete="CASCADE"), nullable=False
    )
    position: Mapped[str] = mapped_column(String(8), nullable=False)
    video_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("shorts_catalog.video_id", ondelete="RESTRICT"), nullable=False
    )
    is_bonus: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_keystone: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    rarity_at_publish: Mapped[str] = mapped_column(String(32), nullable=False)

    box_set: Mapped["BoxSet"] = relationship(back_populates="tracks")
    short = relationship("ShortCatalog", lazy="joined")


class UserBoxPin(Base):
    __tablename__ = "user_box_pins"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    box_set_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("box_sets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    pinned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    packs_opened_since_pin: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    box_set: Mapped["BoxSet"] = relationship()


class UserBoxProgress(Base):
    __tablename__ = "user_box_progress"
    __table_args__ = (
        Index("ix_user_box_progress_box_set_id", "box_set_id"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    box_set_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("box_sets.id", ondelete="CASCADE"), primary_key=True
    )
    owned_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    counted_count: Mapped[int] = mapped_column(Integer, nullable=False, default=12)
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


class UserBoxMilestoneReward(Base):
    __tablename__ = "user_box_milestone_rewards"
    __table_args__ = (
        UniqueConstraint("user_id", "box_set_id", "milestone", name="uq_user_box_milestone"),
        CheckConstraint("milestone IN ('half', 'complete')", name="user_box_milestone_valid"),
        Index("ix_user_box_milestone_user_box", "user_id", "box_set_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    box_set_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("box_sets.id", ondelete="CASCADE"), nullable=False
    )
    milestone: Mapped[str] = mapped_column(String(16), nullable=False)
    shards_awarded: Mapped[int] = mapped_column(Integer, nullable=False)
    trigger_source: Mapped[str] = mapped_column(String(32), nullable=False, default="pack")
    packs_since_pin: Mapped[int | None] = mapped_column(Integer, nullable=True)
    awarded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class BoxAnalyticsEvent(Base):
    __tablename__ = "box_analytics_events"
    __table_args__ = (
        Index("ix_box_analytics_event_name_at", "event_name", "created_at"),
        Index("ix_box_analytics_user_at", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    box_set_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("box_sets.id", ondelete="SET NULL"), nullable=True
    )
    event_name: Mapped[str] = mapped_column(String(48), nullable=False)
    payload_json: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


# ---------------- PostgreSQL Immutability Triggers (§1.4) ----------------
# Note: SQLAlchemy DDL() applies Python `%` interpolation, so literal `%` in PL/pgSQL must be `%%`,
# and asyncpg executes one statement per DDL call.
BOX_SET_IMMUTABILITY_FN_DDL = """
CREATE OR REPLACE FUNCTION prevent_published_box_set_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status = 'published' THEN
        RAISE EXCEPTION 'Published box set %% is immutable and cannot be modified or deleted.', OLD.slug;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql
"""

BOX_SET_IMMUTABILITY_DROP_TRG_DDL = "DROP TRIGGER IF EXISTS trg_box_sets_immutable ON box_sets"

BOX_SET_IMMUTABILITY_TRG_DDL = """
CREATE TRIGGER trg_box_sets_immutable
BEFORE UPDATE OR DELETE ON box_sets
FOR EACH ROW
EXECUTE FUNCTION prevent_published_box_set_mutation()
"""

BOX_SET_TRACKS_IMMUTABILITY_FN_DDL = """
CREATE OR REPLACE FUNCTION prevent_published_box_set_track_mutation()
RETURNS TRIGGER AS $$
DECLARE
    target_box_id UUID;
    box_status VARCHAR(16);
BEGIN
    IF TG_OP = 'DELETE' THEN
        target_box_id := OLD.box_set_id;
    ELSE
        target_box_id := NEW.box_set_id;
    END IF;

    SELECT status INTO box_status FROM box_sets WHERE id = target_box_id;
    IF box_status = 'published' THEN
        RAISE EXCEPTION 'Tracks of published box set %% cannot be inserted, modified, or deleted.', target_box_id;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.box_set_id <> NEW.box_set_id THEN
        SELECT status INTO box_status FROM box_sets WHERE id = OLD.box_set_id;
        IF box_status = 'published' THEN
            RAISE EXCEPTION 'Tracks of published box set %% cannot be moved.', OLD.box_set_id;
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql
"""

BOX_SET_TRACKS_IMMUTABILITY_DROP_TRG_DDL = "DROP TRIGGER IF EXISTS trg_box_set_tracks_immutable ON box_set_tracks"

BOX_SET_TRACKS_IMMUTABILITY_TRG_DDL = """
CREATE TRIGGER trg_box_set_tracks_immutable
BEFORE INSERT OR UPDATE OR DELETE ON box_set_tracks
FOR EACH ROW
EXECUTE FUNCTION prevent_published_box_set_track_mutation()
"""

for _stmt in (
    BOX_SET_IMMUTABILITY_FN_DDL,
    BOX_SET_IMMUTABILITY_DROP_TRG_DDL,
    BOX_SET_IMMUTABILITY_TRG_DDL,
):
    event.listen(
        BoxSet.__table__,
        "after_create",
        DDL(_stmt).execute_if(dialect="postgresql"),
    )

for _stmt in (
    BOX_SET_TRACKS_IMMUTABILITY_FN_DDL,
    BOX_SET_TRACKS_IMMUTABILITY_DROP_TRG_DDL,
    BOX_SET_TRACKS_IMMUTABILITY_TRG_DDL,
):
    event.listen(
        BoxSetTrack.__table__,
        "after_create",
        DDL(_stmt).execute_if(dialect="postgresql"),
    )
