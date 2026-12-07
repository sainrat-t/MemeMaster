"""Sprint 2 filmarena models: Lineups (5 fixed rooms 1..5), immutable lock snapshots, LineupScores, WeeklyTapeReportRun & PlaytestWeeklyMetric (EPIC-04, EPIC-05, E9-S1)."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, utcnow


class Lineup(Base, TimestampMixin):
    """Player weekly Top 5 (`Mon prochain Top 5` in draft, `Mon Top 5 en salle` once locked)."""

    __tablename__ = "lineups"
    __table_args__ = (
        UniqueConstraint("user_id", "week_key", name="uq_lineups_user_week"),
        CheckConstraint(
            "status IN ('draft', 'locked', 'scored')",
            name="lineup_status_valid",
        ),
        Index("ix_lineups_week_status", "week_key", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    week_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="draft", server_default="draft"
    )
    is_auto_renewed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    scored_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    slots: Mapped[list["LineupSlot"]] = relationship(
        back_populates="lineup",
        cascade="all, delete-orphan",
        order_by="LineupSlot.room_number.asc()",
        lazy="selectin",
    )
    score: Mapped["LineupScore | None"] = relationship(
        back_populates="lineup",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class LineupSlot(Base):
    """Fixed numbered cinema room (`room_number` 1..5) with immutable lock snapshot (E4-S1, brief B3 rule 5)."""

    __tablename__ = "lineup_slots"
    __table_args__ = (
        UniqueConstraint("lineup_id", "room_number", name="uq_lineup_slots_lineup_room"),
        UniqueConstraint("lineup_id", "video_id", name="uq_lineup_slots_lineup_video"),
        CheckConstraint("room_number >= 1 AND room_number <= 5", name="lineup_slot_room_1_5"),
        Index("ix_lineup_slots_lineup", "lineup_id"),
        Index("ix_lineup_slots_card", "user_card_id"),
        Index("ix_lineup_slots_film", "film_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    lineup_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lineups.id", ondelete="CASCADE"), nullable=False
    )
    room_number: Mapped[int] = mapped_column(Integer, nullable=False)
    user_card_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_cards.id", ondelete="SET NULL"), nullable=True
    )
    film_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("films.id", ondelete="SET NULL"), nullable=True
    )
    video_id: Mapped[str] = mapped_column(String(32), nullable=False)
    # Immutable JSON snapshot frozen at Tuesday 17h00 lock (traits, case tier, bonus stickers & params)
    snapshot_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    lineup: Mapped["Lineup"] = relationship(back_populates="slots")


class LineupScore(Base, TimestampMixin):
    """Auditable line-by-line Balatro score for a locked Lineup (E4-S1 & E5-S1/S3)."""

    __tablename__ = "lineup_scores"
    __table_args__ = (
        UniqueConstraint("lineup_id", name="uq_lineup_scores_lineup_id"),
        CheckConstraint("metric_used IN ('entrees', 'seances')", name="lineup_score_metric_valid"),
        Index("ix_lineup_scores_week_pub", "week_key", "is_published"),
        Index("ix_lineup_scores_user_week", "user_id", "week_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    lineup_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lineups.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    metric_used: Mapped[str] = mapped_column(String(16), nullable=False, default="entrees")
    config_version: Mapped[str] = mapped_column(String(64), nullable=False, default="v1")

    total_chips: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    base_multi: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    times_multi: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    total_multi: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    final_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    combos_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    breakdown_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )

    percentile_rank: Mapped[float | None] = mapped_column(Float, nullable=True)
    rank_position: Mapped[int | None] = mapped_column(Integer, nullable=True)
    active_players_count: Mapped[int | None] = mapped_column(Integer, nullable=True)

    is_published: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recalc_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    lineup: Mapped["Lineup"] = relationship(back_populates="score")


class WeeklyTapeReportRun(Base, TimestampMixin):
    """Authoritative weekly lifecycle state: lock (Tuesday 17h00), fog lift (17h01), staged & published Tape Report (E4-S3 & E5-S1)."""

    __tablename__ = "weekly_tape_report_runs"
    __table_args__ = (
        CheckConstraint(
            "status IN ('open', 'locked', 'staged', 'published')",
            name="weekly_tape_report_run_status_valid",
        ),
    )

    week_key: Mapped[str] = mapped_column(String(16), primary_key=True)
    week_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="open")

    locked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    fog_lifted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    published_by: Mapped[str | None] = mapped_column(String(64), nullable=True)

    metric_used: Mapped[str | None] = mapped_column(String(16), nullable=True)
    config_version: Mapped[str | None] = mapped_column(String(64), nullable=True)

    recalc_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    last_recalc_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    upgrades_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    archives_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    alignment_stats_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )


class PlaytestWeeklyMetric(Base):
    """Weekly playtest KPIs & Phase 1 operational workload tracker (M§20, E9-S1)."""

    __tablename__ = "playtest_weekly_metrics"

    week_key: Mapped[str] = mapped_column(String(16), primary_key=True)
    week_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    metric_used: Mapped[str] = mapped_column(String(16), nullable=False, default="entrees")
    config_version: Mapped[str] = mapped_column(String(64), nullable=False, default="v1")

    active_pool_size: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_lineups: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    active_lineups: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    auto_renewed_lineups: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    auto_renewed_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    combo_multi_share_median: Mapped[float | None] = mapped_column(Float, nullable=True)
    small_film_top5_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    score_p10: Mapped[float | None] = mapped_column(Float, nullable=True)
    score_p50: Mapped[float | None] = mapped_column(Float, nullable=True)
    score_p90: Mapped[float | None] = mapped_column(Float, nullable=True)
    score_p90_p10_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)
    top_combo_code: Mapped[str | None] = mapped_column(String(48), nullable=True)
    top_combo_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    combo_distribution_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    active_vs_casual_top5_gap: Mapped[float | None] = mapped_column(Float, nullable=True)

    drop_rates_observed_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    manual_entry_duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    post_publish_corrections_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )
