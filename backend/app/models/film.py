"""Unified FilmIsland PostgreSQL models (Phase 1 manual & Phase 2 auto, EPIC-01/02/03).

Tables:
  - films               : Canonical movie pool with immutable M§2.3 frozen traits
  - film_weekly_stats   : Weekly box-office data (entrees in Ph.1, seances in Ph.2, salles, rank)
  - film_career_stats   : Aggregated career numbers displayed when ARCHIVED (M§14)
  - admin_audit_logs    : Full audit trail for every back-office edit/import & session timing
  - shard_ledger        : Bobines ledger with motif (PLAN_FRONT §6 validated 06/12)
  - case_tiers          : Decoupled case gameplay tiers 0..4 (multi, recycle, drop budget; M§4.2)
  - case_finishes       : Configurable visual finishes attached to a tier 0..4 (M§4.3)
  - card_stickers       : Relational per-exemplar stickers with parametric actor/director names (E2-S6)
  - booster_open_logs   : Reproducible server draw log (seed, config snapshot, per-slot trace; E3-S4)
"""

from __future__ import annotations

import uuid
from datetime import date, datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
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

from app.core.constants import FilmStatus, Rarity
from app.db.base import Base, TimestampMixin, utcnow


class Film(Base, TimestampMixin):
    __tablename__ = "films"
    __table_args__ = (
        CheckConstraint(
            "status IN ('UPCOMING', 'IN_THEATERS', 'POSTPONED', 'ARCHIVED')",
            name="film_status_valid",
        ),
        CheckConstraint("week_number >= 0", name="film_week_number_non_negative"),
        CheckConstraint(
            "first_day_seances IS NULL OR first_day_seances >= 0",
            name="film_first_day_seances_non_negative",
        ),
        CheckConstraint(
            "critic_score IS NULL OR (critic_score >= 0 AND critic_score <= 100)",
            name="film_critic_score_range",
        ),
        Index("ix_films_status_rarity", "status", "current_rarity"),
        Index("ix_films_status_week", "status", "week_number"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    tmdb_id: Mapped[int] = mapped_column(Integer, unique=True, nullable=False, index=True)
    # Bridge key synced with shorts_catalog.video_id (`film_<tmdb_id>`) so existing FKs work seamlessly
    video_id: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    original_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    tagline: Mapped[str | None] = mapped_column(Text, nullable=True)
    poster_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    trailer_youtube_key: Mapped[str | None] = mapped_column(String(32), nullable=True)

    # Immutable traits frozen at injection (M§2.3) — indexed columns + JSON snapshot
    origin_country: Mapped[str | None] = mapped_column(String(8), nullable=True, index=True)
    genres_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    cast_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    directors_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    runtime_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    certification_fr: Mapped[str | None] = mapped_column(String(16), nullable=True)
    original_language: Mapped[str | None] = mapped_column(String(16), nullable=True)
    frozen_traits_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    traits_frozen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    # Release & exploitation lifecycle
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    effective_release_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    release_copies: Mapped[int | None] = mapped_column(Integer, nullable=True)
    first_day_seances: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=FilmStatus.IN_THEATERS.value, index=True
    )
    week_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    # Rarity & wave metadata
    current_rarity: Mapped[str] = mapped_column(
        String(32), nullable=False, default=Rarity.COMMON.value, index=True
    )
    initial_rarity: Mapped[str] = mapped_column(
        String(32), nullable=False, default=Rarity.COMMON.value
    )
    rarity_history_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    wave_key: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    wave_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hype_signal_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)

    # Critic score (MDBList or manual in Phase 1)
    critic_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    critic_score_source: Mapped[str | None] = mapped_column(String(32), nullable=True)

    # Archival metadata
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_showing_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    source: Mapped[str] = mapped_column(String(32), nullable=False, default="manual")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    weekly_stats: Mapped[list["FilmWeeklyStat"]] = relationship(
        back_populates="film", cascade="all, delete-orphan"
    )
    daily_showtimes: Mapped[list["FilmDailyShowtime"]] = relationship(
        back_populates="film", cascade="all, delete-orphan"
    )
    career_stats: Mapped["FilmCareerStat | None"] = relationship(
        back_populates="film", uselist=False, cascade="all, delete-orphan"
    )


class FilmDailyShowtime(Base, TimestampMixin):
    """Idempotent daily showtimes snapshot from api-cinema.com (EPIC-01 E1-A4).

    Aggregated into `film_weekly_stats` across the Wednesday -> Tuesday French cinema week:
      - `seances` = SUM(daily.seances)
      - `salles`  = COUNT(DISTINCT cinema_id across union(daily.cinema_ids_json))
    """

    __tablename__ = "film_daily_showtimes"
    __table_args__ = (
        UniqueConstraint("film_id", "show_date", name="uq_film_daily_showtimes_film_date"),
        CheckConstraint("seances >= 0", name="fds_seances_non_negative"),
        CheckConstraint("salles >= 0", name="fds_salles_non_negative"),
        Index("ix_film_daily_showtimes_week_film", "week_key", "film_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    film_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("films.id", ondelete="CASCADE"), nullable=False, index=True
    )
    show_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    week_key: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    seances: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    salles: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cinema_ids_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="api_cinema")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    film: Mapped["Film"] = relationship(back_populates="daily_showtimes")


class FilmWeeklyStat(Base, TimestampMixin):
    __tablename__ = "film_weekly_stats"
    __table_args__ = (
        UniqueConstraint("film_id", "week_key", name="uq_film_weekly_stats_film_week"),
        CheckConstraint("entrees IS NULL OR entrees >= 0", name="fws_entrees_non_negative"),
        CheckConstraint("seances IS NULL OR seances >= 0", name="fws_seances_non_negative"),
        CheckConstraint("salles IS NULL OR salles >= 0", name="fws_salles_non_negative"),
        CheckConstraint("rank IS NULL OR rank >= 1", name="fws_rank_positive"),
        Index("ix_fws_week_published_rank", "week_key", "is_published", "rank"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    film_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("films.id", ondelete="CASCADE"), nullable=False, index=True
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    week_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    entrees: Mapped[int | None] = mapped_column(Integer, nullable=True)
    seances: Mapped[int | None] = mapped_column(Integer, nullable=True)
    salles: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    critic_score_snapshot: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="manual")
    is_published: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    film: Mapped["Film"] = relationship(back_populates="weekly_stats")


class FilmCareerStat(Base):
    __tablename__ = "film_career_stats"

    film_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("films.id", ondelete="CASCADE"), primary_key=True
    )
    best_rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_entrees: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    total_seances: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    weeks_in_theaters: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    peak_salles: Mapped[int | None] = mapped_column(Integer, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    film: Mapped["Film"] = relationship(back_populates="career_stats")


class AdminAuditLog(Base):
    __tablename__ = "admin_audit_logs"
    __table_args__ = (
        Index("ix_admin_audit_entity", "entity_type", "entity_id"),
        Index("ix_admin_audit_created", "created_at"),
        Index("ix_admin_audit_after_pub", "after_publication", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    actor: Mapped[str] = mapped_column(String(64), nullable=False)
    action: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)
    field_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    old_value_json: Mapped[dict | list | str | int | float | bool | None] = mapped_column(
        JSONB, nullable=True
    )
    new_value_json: Mapped[dict | list | str | int | float | bool | None] = mapped_column(
        JSONB, nullable=True
    )
    after_publication: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    session_duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class ShardLedger(Base):
    """Bobines ledger with motif (PLAN_FRONT §6 validated 06/12/2026)."""

    __tablename__ = "shard_ledger"
    __table_args__ = (
        Index("ix_shard_ledger_user_created", "user_id", "created_at"),
        Index("ix_shard_ledger_motif", "motif"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    delta: Mapped[int] = mapped_column(Integer, nullable=False)
    balance_after: Mapped[int] = mapped_column(Integer, nullable=False)
    motif: Mapped[str] = mapped_column(String(32), nullable=False)
    ref_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class CaseTier(Base):
    """Gameplay tiers for cases (M§4.2): strictly 0..4, zero tier > 4 allowed."""

    __tablename__ = "case_tiers"
    __table_args__ = (
        CheckConstraint("tier >= 0 AND tier <= 4", name="case_tier_bounds_0_4"),
        CheckConstraint("multi_add >= 0.0", name="case_tier_multi_add_non_negative"),
        CheckConstraint("multi_times >= 1.0", name="case_tier_multi_times_gte_1"),
        CheckConstraint("recycle_multiplier >= 1.0", name="case_tier_recycle_mult_gte_1"),
        CheckConstraint("drop_budget >= 0.0 AND drop_budget <= 1.0", name="case_tier_budget_range"),
    )

    tier: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(64), nullable=False)
    multi_add: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    multi_times: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    recycle_multiplier: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    drop_budget: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    finishes: Mapped[list["CaseFinish"]] = relationship(back_populates="tier_ref")


class CaseFinish(Base, TimestampMixin):
    """Configurable visual finish attached to a CaseTier 0..4 (M§4.3)."""

    __tablename__ = "case_finishes"
    __table_args__ = (
        CheckConstraint("tier >= 0 AND tier <= 4", name="case_finish_tier_bounds_0_4"),
        CheckConstraint("drop_rate >= 0.0 AND drop_rate <= 1.0", name="case_finish_drop_rate_range"),
        Index("ix_case_finishes_tier_active", "tier", "is_active"),
    )

    code: Mapped[str] = mapped_column(String(48), primary_key=True)
    tier: Mapped[int] = mapped_column(
        Integer, ForeignKey("case_tiers.tier", ondelete="RESTRICT"), nullable=False
    )
    display_name: Mapped[str] = mapped_column(String(64), nullable=False)
    visual_code: Mapped[str] = mapped_column(String(48), nullable=False)
    drop_rate: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_default_for_tier: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    tier_ref: Mapped["CaseTier"] = relationship(back_populates="finishes", lazy="joined")


class CardSticker(Base):
    """Normalized per-exemplar sticker table with parametric actor/director names (E2-S6)."""

    __tablename__ = "card_stickers"
    __table_args__ = (
        UniqueConstraint("user_card_id", "sticker_code", name="uq_card_stickers_card_code"),
        CheckConstraint("slot_index >= 0 AND slot_index <= 9", name="card_sticker_slot_range"),
        Index("ix_card_stickers_card", "user_card_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_card_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_cards.id", ondelete="CASCADE"), nullable=False
    )
    sticker_code: Mapped[str] = mapped_column(
        String(48), ForeignKey("stickers.code", ondelete="RESTRICT"), nullable=False
    )
    slot_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    zone: Mapped[str] = mapped_column(String(32), nullable=False)
    x: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    y: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rot: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    scale: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    actor_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    director_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    is_decorative: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class BoosterOpenLog(Base):
    """Reproducible server draw audit log (E3-S4 / SPEC §3.2)."""

    __tablename__ = "booster_open_logs"
    __table_args__ = (
        Index("ix_booster_open_logs_user_created", "user_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    opening_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("booster_openings.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    rng_seed: Mapped[str] = mapped_column(String(64), nullable=False)
    config_version: Mapped[str] = mapped_column(String(64), nullable=False)
    config_snapshot_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    pool_snapshot_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    pity_before_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    pity_after_json: Mapped[dict] = mapped_column(JSONB, nullable=False)
    results_json: Mapped[list] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
