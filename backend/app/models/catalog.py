import uuid
from datetime import datetime
from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import (
    ChannelStatus,
    CurationBatchStatus,
    Rarity,
    ShortStatus,
    StickerPoolType,
)
from app.db.base import Base, TimestampMixin, utcnow


class CurationBatch(Base, TimestampMixin):
    __tablename__ = "curation_batches"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    theme_focus: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=CurationBatchStatus.DRAFT.value, index=True
    )
    notify_users: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notification_title: Mapped[str | None] = mapped_column(String(140), nullable=True)
    notification_body: Mapped[str | None] = mapped_column(Text, nullable=True)
    published_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    notified_users_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    published_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    shorts: Mapped[list["ShortCatalog"]] = relationship(back_populates="release_batch")


class CuratedChannel(Base, TimestampMixin):
    __tablename__ = "curated_channels"

    channel_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    uploads_playlist_id: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    default_theme: Mapped[str] = mapped_column(
        String(32), ForeignKey("theme_definitions.code"), nullable=False, index=True
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=ChannelStatus.CANDIDATE.value, index=True
    )
    last_harvested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    shorts: Mapped[list["ShortCatalog"]] = relationship(back_populates="channel")


class ShortCatalog(Base, TimestampMixin):
    __tablename__ = "shorts_catalog"
    __table_args__ = (
        Index("ix_shorts_status_rarity", "status", "current_rarity"),
        Index("ix_shorts_status_theme_rarity", "status", "theme", "current_rarity"),
    )

    video_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    channel_id: Mapped[str | None] = mapped_column(
        String(32),
        ForeignKey("curated_channels.channel_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    channel_title: Mapped[str] = mapped_column(String(255), nullable=False)
    raw_title: Mapped[str] = mapped_column(Text, nullable=False)
    clean_title: Mapped[str] = mapped_column(String(255), nullable=False)
    theme: Mapped[str] = mapped_column(
        String(32), ForeignKey("theme_definitions.code"), nullable=False
    )
    tag: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=ShortStatus.PENDING_REVIEW.value
    )
    current_rarity: Mapped[str] = mapped_column(
        String(32), nullable=False, default=Rarity.COMMON.value
    )
    view_count: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    like_count: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    comment_count: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    engagement_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    published_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    ai_quality_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    ai_verdict_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    discovered_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    release_batch_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("curation_batches.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    stats_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    catalog_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    suspended_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    suspension_reason: Mapped[str | None] = mapped_column(String(48), nullable=True)
    needs_curation_review: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    erased_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_dev_simulation: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false"), index=True
    )

    channel: Mapped["CuratedChannel | None"] = relationship(back_populates="shorts")
    release_batch: Mapped["CurationBatch | None"] = relationship(back_populates="shorts")


class CatalogRefreshRun(Base):
    __tablename__ = "catalog_refresh_runs"
    __table_args__ = (
        Index("ix_refresh_runs_sim_completed", "is_simulation", "completed_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    triggered_by: Mapped[str] = mapped_column(String(32), nullable=False, default="admin")
    is_simulation: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    checked_shorts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    stats_updated: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rarity_promotions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    newly_suspended: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    recovered_shorts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    curation_flagged: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    lost_media_marked: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cancelled_trades: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    notifications_created: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pushes_queued: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    youtube_quota_units: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class CardChangeLog(Base):
    __tablename__ = "card_change_log"
    __table_args__ = (
        UniqueConstraint("refresh_run_id", "video_id", name="uq_card_change_run_video"),
        Index("ix_card_change_video_at", "video_id", "changed_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    refresh_run_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("catalog_refresh_runs.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    video_id: Mapped[str] = mapped_column(
        String(32),
        ForeignKey("shorts_catalog.video_id", ondelete="CASCADE"),
        nullable=False,
    )
    change_type: Mapped[str] = mapped_column(String(16), nullable=False)  # upgrade | erased
    old_rarity: Mapped[str] = mapped_column(String(32), nullable=False)
    new_rarity: Mapped[str] = mapped_column(String(32), nullable=False)
    copies_at_change: Mapped[int | None] = mapped_column(Integer, nullable=True)
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False, index=True
    )


class SpecialEdition(Base, TimestampMixin):
    __tablename__ = "special_editions"
    __table_args__ = (
        CheckConstraint("max_supply > 0", name="max_supply_positive"),
        CheckConstraint("minted_count >= 0", name="minted_count_non_negative"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    sponsor_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    max_supply: Mapped[int] = mapped_column(Integer, nullable=False)
    minted_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    edition_shorts: Mapped[list["SpecialEditionShort"]] = relationship(
        back_populates="edition", cascade="all, delete-orphan"
    )


class SpecialEditionShort(Base):
    __tablename__ = "special_edition_shorts"

    edition_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("special_editions.id", ondelete="CASCADE"),
        primary_key=True,
    )
    video_id: Mapped[str] = mapped_column(
        String(32),
        ForeignKey("shorts_catalog.video_id", ondelete="CASCADE"),
        primary_key=True,
    )
    max_supply_override: Mapped[int | None] = mapped_column(Integer, nullable=True)
    minted_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    edition: Mapped["SpecialEdition"] = relationship(back_populates="edition_shorts")


class StickerDefinition(Base, TimestampMixin):
    __tablename__ = "stickers"
    __table_args__ = (
        CheckConstraint("drop_rate >= 0.0 AND drop_rate <= 1.0", name="sticker_drop_rate_range"),
        CheckConstraint("recycle_bonus >= 0.0", name="sticker_recycle_bonus_non_negative"),
        Index("ix_stickers_pool_active", "pool_type", "is_active"),
    )

    code: Mapped[str] = mapped_column(String(48), primary_key=True)
    name: Mapped[str] = mapped_column(String(96), nullable=False)
    pool_type: Mapped[str] = mapped_column(
        String(24), nullable=False, default=StickerPoolType.PERMANENT.value
    )
    drop_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    condition_code: Mapped[str | None] = mapped_column(String(48), nullable=True)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recycle_bonus: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    family: Mapped[str | None] = mapped_column(String(24), nullable=True)
    rarity: Mapped[str | None] = mapped_column(String(24), nullable=True)
    effect_params_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
