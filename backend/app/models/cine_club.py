"""Sprint 4 FilmIsland models: Box-Office Hebdo, Weekly Hall of Fame, and Ciné-Clubs (EPIC-07).

Dualisable Ciné-Club model:
  - Always computes & persists BOTH cumulative standings (top 6 best weeks out of 8)
    AND 1v1 duels (3/1/0, draw <= 1 %, ghost 'Le Projectionniste' at club median).
  - Display mode is controlled via `game_config["cine_club"]["display_mode"]`
    (arbitrated 07/12/2026: 'cumulative' friend league in UI).
"""

from __future__ import annotations

import secrets
import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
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


def generate_club_invite_code() -> str:
    # 8 characters read aloud without a doubt: no 0/O, no 1/I/L
    return "".join(secrets.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(8))


class WeeklyBoxOfficeSnapshot(Base):
    """Published weekly Box-Office Hebdo percentile cutoffs (M§11.2, excluding auto-renewed lineups)."""

    __tablename__ = "weekly_box_office_snapshots"

    week_key: Mapped[str] = mapped_column(String(16), primary_key=True)
    active_players_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_scored_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    tiers_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class BoxOfficeReward(Base):
    """Bobines taken by a top 10 player for one published week (M§11.2). One row per player and week."""

    __tablename__ = "box_office_rewards"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    week_key: Mapped[str] = mapped_column(String(16), primary_key=True)
    place: Mapped[int] = mapped_column(Integer, nullable=False)
    bobines: Mapped[int] = mapped_column(Integer, nullable=False)
    claimed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, server_default=text("now()"), nullable=False
    )


class WeeklyHallOfFameEntry(Base):
    """Weekly Hall of Fame awards (M§11.4): Box-Office King, Meilleur Coup Indé, Plus Gros Braquage."""

    __tablename__ = "weekly_hall_of_fame_entries"
    __table_args__ = (
        UniqueConstraint("week_key", "category", name="uq_weekly_hof_week_category"),
        CheckConstraint(
            "category IN ('box_office_king', 'meilleur_coup_inde', 'plus_gros_braquage')",
            name="weekly_hof_category_valid",
        ),
        Index("ix_weekly_hof_week", "week_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    username: Mapped[str] = mapped_column(String(64), nullable=False)
    lineup_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lineups.id", ondelete="SET NULL"), nullable=True
    )
    score_value: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    subtitle: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    detail: Mapped[str] = mapped_column(String(512), nullable=False, default="")
    metadata_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class CineClub(Base, TimestampMixin):
    """Private league of 4 to 20 friends (M§11.3, invite link, 8-week seasons)."""

    __tablename__ = "cine_clubs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    invite_code: Mapped[str] = mapped_column(
        String(16), unique=True, nullable=False, default=generate_club_invite_code, index=True
    )
    owner_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    members: Mapped[list["CineClubMember"]] = relationship(
        back_populates="club", cascade="all, delete-orphan", lazy="selectin"
    )
    seasons: Mapped[list["CineClubSeason"]] = relationship(
        back_populates="club",
        cascade="all, delete-orphan",
        order_by="CineClubSeason.season_number.desc()",
        lazy="selectin",
    )


class CineClubMember(Base):
    """Membership linking a player to a Ciné-Club."""

    __tablename__ = "cine_club_members"
    __table_args__ = (
        UniqueConstraint("club_id", "user_id", name="uq_cine_club_member"),
        CheckConstraint("role IN ('owner', 'member')", name="cine_club_member_role_valid"),
        Index("ix_cine_club_members_club", "club_id"),
        Index("ix_cine_club_members_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    club_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_clubs.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False, default="member")
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    club: Mapped["CineClub"] = relationship(back_populates="members")


class CineClubSeason(Base, TimestampMixin):
    """8-week Ciné-Club season, closed for registration at week 1 Sunday 20h00 lock."""

    __tablename__ = "cine_club_seasons"
    __table_args__ = (
        UniqueConstraint("club_id", "season_number", name="uq_cine_club_season_num"),
        CheckConstraint(
            "status IN ('recruiting', 'active', 'completed')",
            name="cine_club_season_status_valid",
        ),
        Index("ix_cine_club_seasons_club_status", "club_id", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    club_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_clubs.id", ondelete="CASCADE"), nullable=False
    )
    season_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    name: Mapped[str] = mapped_column(String(64), nullable=False, default="Saison 1")
    start_week_key: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    total_weeks: Mapped[int] = mapped_column(Integer, nullable=False, default=8)
    best_weeks_count: Mapped[int] = mapped_column(Integer, nullable=False, default=6)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="recruiting")
    registrations_closed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    roster_user_ids_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    champion_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    duel_champion_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    champion_sticker_awarded: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    club: Mapped["CineClub"] = relationship(back_populates="seasons")
    week_scores: Mapped[list["CineClubWeekScore"]] = relationship(
        back_populates="season", cascade="all, delete-orphan", lazy="selectin"
    )
    duels: Mapped[list["CineClubDuel"]] = relationship(
        back_populates="season", cascade="all, delete-orphan", lazy="selectin"
    )
    standings: Mapped[list["CineClubStanding"]] = relationship(
        back_populates="season", cascade="all, delete-orphan", lazy="selectin"
    )


class CineClubWeekScore(Base):
    """Per-member weekly score in a Ciné-Club season (auto-renewed lineups count here!)."""

    __tablename__ = "cine_club_week_scores"
    __table_args__ = (
        UniqueConstraint("season_id", "week_key", "user_id", name="uq_cine_club_week_score"),
        Index("ix_cine_club_week_scores_season_week", "season_id", "week_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    season_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_club_seasons.id", ondelete="CASCADE"), nullable=False
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    season_week: Mapped[int] = mapped_column(Integer, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    lineup_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("lineups.id", ondelete="SET NULL"), nullable=True
    )
    score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_auto_renewed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    counted_in_best_n: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )

    season: Mapped["CineClubSeason"] = relationship(back_populates="week_scores")


class CineClubDuel(Base):
    """Dualisable 1v1 duel row (3/1/0, draw <= 1 %, ghost 'Le Projectionniste' at club median)."""

    __tablename__ = "cine_club_duels"
    __table_args__ = (
        CheckConstraint(
            "outcome_a IN ('pending', 'win', 'draw', 'loss')",
            name="cine_club_duel_outcome_a_valid",
        ),
        CheckConstraint(
            "outcome_b IN ('pending', 'win', 'draw', 'loss')",
            name="cine_club_duel_outcome_b_valid",
        ),
        Index("ix_cine_club_duels_season_week", "season_id", "week_key"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    season_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_club_seasons.id", ondelete="CASCADE"), nullable=False
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    season_week: Mapped[int] = mapped_column(Integer, nullable=False)
    player_a_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    player_b_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    is_ghost_match: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    score_a: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score_b: Mapped[int | None] = mapped_column(Integer, nullable=True)
    points_a: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    points_b: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    outcome_a: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")
    outcome_b: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    season: Mapped["CineClubSeason"] = relationship(back_populates="duels")


class CineClubStanding(Base):
    """Dualisable standing row storing BOTH cumulative top 6/8 AND duel 3/1/0 rankings."""

    __tablename__ = "cine_club_standings"
    __table_args__ = (
        UniqueConstraint("season_id", "user_id", name="uq_cine_club_standing"),
        Index("ix_cine_club_standings_season", "season_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    season_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_club_seasons.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    # Cumulative top 6/8 ranking (primary league mode)
    cumulative_rank: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    best_n_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_season_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    weeks_played: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Duel 1v1 3/1/0 ranking (stored in parallel for dualisable model)
    duel_rank: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    duel_points: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duel_wins: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duel_draws: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duel_losses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    season: Mapped["CineClubSeason"] = relationship(back_populates="standings")


class CineClubHallNote(Base):
    """Short note + emoji left in a Ciné-Club member's hall (M§11.3, micro-chambrage)."""

    __tablename__ = "cine_club_hall_notes"
    __table_args__ = (
        Index("ix_cine_club_hall_notes_club_target", "club_id", "target_user_id", "created_at"),
        Index("ix_cine_club_hall_notes_club_created", "club_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    club_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_clubs.id", ondelete="CASCADE"), nullable=False
    )
    author_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    target_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    emoji: Mapped[str] = mapped_column(String(16), nullable=False, default="🎬")
    message: Mapped[str] = mapped_column(String(140), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class CineClubPaper(Base):
    """Post-it colour of a player in a club (M§11.3). Outlives membership: whoever comes back finds it again."""

    __tablename__ = "cine_club_papers"

    club_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_clubs.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    paper: Mapped[int] = mapped_column(Integer, nullable=False)
    board_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CineClubBoardNote(Base):
    """Post-it pinned on the club board: `x`, `y` are its centre, `tilt` its angle in degrees."""

    __tablename__ = "cine_club_board_notes"
    __table_args__ = (Index("ix_cine_club_board_notes_club_created", "club_id", "created_at"),)

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    club_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cine_clubs.id", ondelete="CASCADE"), nullable=False
    )
    author_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    x: Mapped[int] = mapped_column(Integer, nullable=False)
    y: Mapped[int] = mapped_column(Integer, nullable=False)
    tilt: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    message: Mapped[str] = mapped_column(String(140), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class MonthlyEvent(Base, TimestampMixin):
    """Opt-in 3-to-4-week cumulative thematic event leaderboard (M§11.2 / M§11.6)."""

    __tablename__ = "monthly_events"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    slug: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    theme_code: Mapped[str] = mapped_column(String(32), nullable=False, default="festival")
    subtitle: Mapped[str] = mapped_column(String(240), nullable=False, default="")
    description: Mapped[str] = mapped_column(String(1000), nullable=False, default="")
    accent_color: Mapped[str] = mapped_column(String(16), nullable=False, default="#D49A3A")
    start_week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    end_week_key: Mapped[str] = mapped_column(String(16), nullable=False)
    week_keys_json: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb")
    )
    reward_title: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    reward_cosmetic_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    participants: Mapped[list["MonthlyEventParticipant"]] = relationship(
        back_populates="event", cascade="all, delete-orphan", lazy="selectin"
    )


class MonthlyEventParticipant(Base):
    """Player opt-in & cumulative score in a MonthlyEvent."""

    __tablename__ = "monthly_event_participants"
    __table_args__ = (
        UniqueConstraint("event_id", "user_id", name="uq_monthly_event_participant"),
        Index("ix_monthly_event_participants_score", "event_id", "total_score"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    event_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("monthly_events.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    joined_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    total_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    weeks_played: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    best_week_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rank: Mapped[int | None] = mapped_column(Integer, nullable=True)
    week_scores_json: Mapped[dict] = mapped_column(
        JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb")
    )
    reward_granted: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )

    event: Mapped["MonthlyEvent"] = relationship(back_populates="participants")
