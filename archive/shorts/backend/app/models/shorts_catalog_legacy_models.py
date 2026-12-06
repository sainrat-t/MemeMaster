"""Archived snapshot of YouTube Shorts catalog & curation ORM models (Sprint 1 / E1-M2).

IMPORTANT:
- The underlying PostgreSQL tables (`shorts_catalog`, `curated_channels`, `curation_batches`,
  `catalog_refresh_runs`, `card_change_log`) are intentionally NOT dropped (zero destructive DROP).
- Active filmarena development uses the unified schema in `backend/app/models/film.py`
  (`films`, `film_weekly_stats`, `film_career_stats`, `admin_audit_logs`, `shard_ledger`).
- Compatibility classes remain bridged in `backend/app/models/catalog.py` solely while dormant
  Box Sets and pre-pivot endpoints finish transitioning in Sprints 2–4.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.constants import ChannelStatus, CurationBatchStatus, Rarity, ShortStatus
from app.db.base import Base, TimestampMixin, utcnow


class LegacyCurationBatch(Base, TimestampMixin):
    __tablename__ = "curation_batches"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    theme_focus: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=CurationBatchStatus.DRAFT.value
    )
    notify_users: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    published_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class LegacyCuratedChannel(Base, TimestampMixin):
    __tablename__ = "curated_channels"

    channel_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    uploads_playlist_id: Mapped[str] = mapped_column(String(32), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    default_theme: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=ChannelStatus.CANDIDATE.value
    )
    last_harvested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class LegacyShortCatalog(Base, TimestampMixin):
    __tablename__ = "shorts_catalog"

    video_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    channel_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    channel_title: Mapped[str] = mapped_column(String(255), nullable=False)
    raw_title: Mapped[str] = mapped_column(Text, nullable=False)
    clean_title: Mapped[str] = mapped_column(String(255), nullable=False)
    theme: Mapped[str] = mapped_column(String(32), nullable=False)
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
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ai_quality_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    ai_verdict_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    stats_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    is_dev_simulation: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
