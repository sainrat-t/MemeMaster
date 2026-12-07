"""Sprint 4 filmarena schema: Box-Office Hebdo snapshots, Weekly Hall of Fame, Ciné-Clubs (dualisable cumulative 6/8 + duels 3/1/0), and user craft/title columns.

Revision ID: 0012_sprint4_cineclubs_hof
Revises: 0011_sprint2_lineups_tape_report
Create Date: 2026-12-07

Fully reversible downgrade().
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0012_sprint4_cineclubs_hof"
down_revision: Union[str, None] = "0011_sprint2_lineups_tape_report"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. users: daily craft tracking + cosmetic profile title (EPIC-07 & EPIC-08)
    op.add_column("users", sa.Column("last_craft_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("profile_title", sa.String(length=64), nullable=True))

    # 2. weekly_box_office_snapshots (M§11.2)
    op.create_table(
        "weekly_box_office_snapshots",
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("active_players_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_scored_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "tiers_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "computed_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("week_key"),
    )

    # 3. weekly_hall_of_fame_entries (M§11.4)
    op.create_table(
        "weekly_hall_of_fame_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("username", sa.String(length=64), nullable=False),
        sa.Column("lineup_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("score_value", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("subtitle", sa.String(length=255), nullable=False, server_default=""),
        sa.Column("detail", sa.String(length=512), nullable=False, server_default=""),
        sa.Column(
            "metadata_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "computed_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "category IN ('box_office_king', 'meilleur_coup_inde', 'plus_gros_braquage')",
            name="weekly_hof_category_valid",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["lineup_id"], ["lineups.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("week_key", "category", name="uq_weekly_hof_week_category"),
    )
    op.create_index("ix_weekly_hof_week", "weekly_hall_of_fame_entries", ["week_key"], unique=False)

    # 4. cine_clubs (M§11.3)
    op.create_table(
        "cine_clubs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=64), nullable=False),
        sa.Column("invite_code", sa.String(length=16), nullable=False),
        sa.Column("owner_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("invite_code", name="uq_cine_clubs_invite_code"),
    )
    op.create_index("ix_cine_clubs_invite_code", "cine_clubs", ["invite_code"], unique=True)
    op.create_index("ix_cine_clubs_owner_user_id", "cine_clubs", ["owner_user_id"], unique=False)

    # 5. cine_club_members
    op.create_table(
        "cine_club_members",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("club_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False, server_default="member"),
        sa.Column(
            "joined_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("role IN ('owner', 'member')", name="cine_club_member_role_valid"),
        sa.ForeignKeyConstraint(["club_id"], ["cine_clubs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("club_id", "user_id", name="uq_cine_club_member"),
    )
    op.create_index("ix_cine_club_members_club", "cine_club_members", ["club_id"], unique=False)
    op.create_index("ix_cine_club_members_user", "cine_club_members", ["user_id"], unique=False)

    # 6. cine_club_seasons
    op.create_table(
        "cine_club_seasons",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("club_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("season_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("name", sa.String(length=64), nullable=False, server_default="Saison 1"),
        sa.Column("start_week_key", sa.String(length=16), nullable=False),
        sa.Column("total_weeks", sa.Integer(), nullable=False, server_default="8"),
        sa.Column("best_weeks_count", sa.Integer(), nullable=False, server_default="6"),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="recruiting"),
        sa.Column("registrations_closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "roster_user_ids_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("champion_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("duel_champion_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "champion_sticker_awarded",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "status IN ('recruiting', 'active', 'completed')",
            name="cine_club_season_status_valid",
        ),
        sa.ForeignKeyConstraint(["club_id"], ["cine_clubs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["champion_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["duel_champion_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("club_id", "season_number", name="uq_cine_club_season_num"),
    )
    op.create_index(
        "ix_cine_club_seasons_club_status", "cine_club_seasons", ["club_id", "status"], unique=False
    )
    op.create_index(
        "ix_cine_club_seasons_start_week", "cine_club_seasons", ["start_week_key"], unique=False
    )

    # 7. cine_club_week_scores
    op.create_table(
        "cine_club_week_scores",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("season_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("season_week", sa.Integer(), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("lineup_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "is_auto_renewed", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column(
            "counted_in_best_n", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.ForeignKeyConstraint(["season_id"], ["cine_club_seasons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["lineup_id"], ["lineups.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("season_id", "week_key", "user_id", name="uq_cine_club_week_score"),
    )
    op.create_index(
        "ix_cine_club_week_scores_season_week",
        "cine_club_week_scores",
        ["season_id", "week_key"],
        unique=False,
    )

    # 8. cine_club_duels (dualisable 1v1 schedule + results)
    op.create_table(
        "cine_club_duels",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("season_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("season_week", sa.Integer(), nullable=False),
        sa.Column("player_a_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("player_b_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "is_ghost_match", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column("score_a", sa.Integer(), nullable=True),
        sa.Column("score_b", sa.Integer(), nullable=True),
        sa.Column("points_a", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("points_b", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("outcome_a", sa.String(length=16), nullable=False, server_default="pending"),
        sa.Column("outcome_b", sa.String(length=16), nullable=False, server_default="pending"),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "outcome_a IN ('pending', 'win', 'draw', 'loss')",
            name="cine_club_duel_outcome_a_valid",
        ),
        sa.CheckConstraint(
            "outcome_b IN ('pending', 'win', 'draw', 'loss')",
            name="cine_club_duel_outcome_b_valid",
        ),
        sa.ForeignKeyConstraint(["season_id"], ["cine_club_seasons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["player_a_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["player_b_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_cine_club_duels_season_week",
        "cine_club_duels",
        ["season_id", "week_key"],
        unique=False,
    )

    # 9. cine_club_standings (dual: cumulative 6/8 + duels 3/1/0)
    op.create_table(
        "cine_club_standings",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("season_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("cumulative_rank", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("best_n_score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_season_score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("weeks_played", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duel_rank", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("duel_points", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duel_wins", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duel_draws", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("duel_losses", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["season_id"], ["cine_club_seasons.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("season_id", "user_id", name="uq_cine_club_standing"),
    )
    op.create_index(
        "ix_cine_club_standings_season", "cine_club_standings", ["season_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index("ix_cine_club_standings_season", table_name="cine_club_standings")
    op.drop_table("cine_club_standings")

    op.drop_index("ix_cine_club_duels_season_week", table_name="cine_club_duels")
    op.drop_table("cine_club_duels")

    op.drop_index("ix_cine_club_week_scores_season_week", table_name="cine_club_week_scores")
    op.drop_table("cine_club_week_scores")

    op.drop_index("ix_cine_club_seasons_start_week", table_name="cine_club_seasons")
    op.drop_index("ix_cine_club_seasons_club_status", table_name="cine_club_seasons")
    op.drop_table("cine_club_seasons")

    op.drop_index("ix_cine_club_members_user", table_name="cine_club_members")
    op.drop_index("ix_cine_club_members_club", table_name="cine_club_members")
    op.drop_table("cine_club_members")

    op.drop_index("ix_cine_clubs_owner_user_id", table_name="cine_clubs")
    op.drop_index("ix_cine_clubs_invite_code", table_name="cine_clubs")
    op.drop_table("cine_clubs")

    op.drop_index("ix_weekly_hof_week", table_name="weekly_hall_of_fame_entries")
    op.drop_table("weekly_hall_of_fame_entries")

    op.drop_table("weekly_box_office_snapshots")

    op.drop_column("users", "profile_title")
    op.drop_column("users", "last_craft_date")
