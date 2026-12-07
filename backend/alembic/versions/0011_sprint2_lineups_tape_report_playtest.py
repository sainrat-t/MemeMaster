"""Sprint 2 filmarena schema: lineups, lineup_slots (5 fixed rooms 1..5 + lock snapshot), lineup_scores, weekly_tape_report_runs, playtest_weekly_metrics & decorative_stickers_json.

Revision ID: 0011_sprint2_lineups_tape_report
Revises: 0010_filmarena_sprint1
Create Date: 2026-12-07

Fully reversible downgrade().
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0011_sprint2_lineups_tape_report"
down_revision: Union[str, None] = "0010_filmarena_sprint1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. user_cards: decorative stickers column (strictly separate from 3 bonus sticker slots, M§5.4)
    op.add_column(
        "user_cards",
        sa.Column(
            "decorative_stickers_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
    )

    # 2. lineups (E4-S1)
    op.create_table(
        "lineups",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("week_start_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="draft"),
        sa.Column(
            "is_auto_renewed", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column("locked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("scored_at", sa.DateTime(timezone=True), nullable=True),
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
        sa.CheckConstraint("status IN ('draft', 'locked', 'scored')", name="lineup_status_valid"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "week_key", name="uq_lineups_user_week"),
    )
    op.create_index("ix_lineups_user_id", "lineups", ["user_id"], unique=False)
    op.create_index("ix_lineups_week_key", "lineups", ["week_key"], unique=False)
    op.create_index("ix_lineups_week_status", "lineups", ["week_key", "status"], unique=False)

    # 3. lineup_slots (E4-S1 — 5 fixed rooms 1..5 + immutable JSON lock snapshot)
    op.create_table(
        "lineup_slots",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("lineup_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("room_number", sa.Integer(), nullable=False),
        sa.Column("user_card_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("film_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column(
            "snapshot_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("room_number >= 1 AND room_number <= 5", name="lineup_slot_room_1_5"),
        sa.ForeignKeyConstraint(["lineup_id"], ["lineups.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_card_id"], ["user_cards.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["film_id"], ["films.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("lineup_id", "room_number", name="uq_lineup_slots_lineup_room"),
        sa.UniqueConstraint("lineup_id", "video_id", name="uq_lineup_slots_lineup_video"),
    )
    op.create_index("ix_lineup_slots_lineup", "lineup_slots", ["lineup_id"], unique=False)
    op.create_index("ix_lineup_slots_card", "lineup_slots", ["user_card_id"], unique=False)
    op.create_index("ix_lineup_slots_film", "lineup_slots", ["film_id"], unique=False)

    # 4. lineup_scores (E4-S1 — line-by-line auditable score, metric_used, config_version)
    op.create_table(
        "lineup_scores",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("lineup_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("metric_used", sa.String(length=16), nullable=False, server_default="entrees"),
        sa.Column("config_version", sa.String(length=64), nullable=False, server_default="v1"),
        sa.Column("total_chips", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("base_multi", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("times_multi", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("total_multi", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("final_score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "combos_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "breakdown_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("percentile_rank", sa.Float(), nullable=True),
        sa.Column("rank_position", sa.Integer(), nullable=True),
        sa.Column("active_players_count", sa.Integer(), nullable=True),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("recalc_count", sa.Integer(), nullable=False, server_default="0"),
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
            "metric_used IN ('entrees', 'seances')", name="lineup_score_metric_valid"
        ),
        sa.ForeignKeyConstraint(["lineup_id"], ["lineups.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("lineup_id", name="uq_lineup_scores_lineup_id"),
    )
    op.create_index(
        "ix_lineup_scores_week_pub", "lineup_scores", ["week_key", "is_published"], unique=False
    )
    op.create_index(
        "ix_lineup_scores_user_week", "lineup_scores", ["user_id", "week_key"], unique=False
    )

    # 5. weekly_tape_report_runs (E4-S3 & E5-S1)
    op.create_table(
        "weekly_tape_report_runs",
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("week_start_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="open"),
        sa.Column("locked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("fog_lifted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("published_by", sa.String(length=64), nullable=True),
        sa.Column("metric_used", sa.String(length=16), nullable=True),
        sa.Column("config_version", sa.String(length=64), nullable=True),
        sa.Column("recalc_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_recalc_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "upgrades_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "archives_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "alignment_stats_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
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
            "status IN ('open', 'locked', 'staged', 'published')",
            name="weekly_tape_report_run_status_valid",
        ),
        sa.PrimaryKeyConstraint("week_key"),
    )

    # 6. playtest_weekly_metrics (E9-S1 & M§20)
    op.create_table(
        "playtest_weekly_metrics",
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("week_start_date", sa.Date(), nullable=False),
        sa.Column("metric_used", sa.String(length=16), nullable=False, server_default="entrees"),
        sa.Column("config_version", sa.String(length=64), nullable=False, server_default="v1"),
        sa.Column("active_pool_size", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("total_lineups", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("active_lineups", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("auto_renewed_lineups", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("auto_renewed_pct", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("combo_multi_share_median", sa.Float(), nullable=True),
        sa.Column("small_film_top5_pct", sa.Float(), nullable=True),
        sa.Column("score_p10", sa.Float(), nullable=True),
        sa.Column("score_p50", sa.Float(), nullable=True),
        sa.Column("score_p90", sa.Float(), nullable=True),
        sa.Column("score_p90_p10_ratio", sa.Float(), nullable=True),
        sa.Column("top_combo_code", sa.String(length=48), nullable=True),
        sa.Column("top_combo_pct", sa.Float(), nullable=True),
        sa.Column(
            "combo_distribution_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("active_vs_casual_top5_gap", sa.Float(), nullable=True),
        sa.Column(
            "drop_rates_observed_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("manual_entry_duration_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "post_publish_corrections_count", sa.Integer(), nullable=False, server_default="0"
        ),
        sa.Column(
            "computed_at",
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
        sa.PrimaryKeyConstraint("week_key"),
    )


def downgrade() -> None:
    op.drop_table("playtest_weekly_metrics")
    op.drop_table("weekly_tape_report_runs")
    op.drop_index("ix_lineup_scores_user_week", table_name="lineup_scores")
    op.drop_index("ix_lineup_scores_week_pub", table_name="lineup_scores")
    op.drop_table("lineup_scores")
    op.drop_index("ix_lineup_slots_film", table_name="lineup_slots")
    op.drop_index("ix_lineup_slots_card", table_name="lineup_slots")
    op.drop_index("ix_lineup_slots_lineup", table_name="lineup_slots")
    op.drop_table("lineup_slots")
    op.drop_index("ix_lineups_week_status", table_name="lineups")
    op.drop_index("ix_lineups_week_key", table_name="lineups")
    op.drop_index("ix_lineups_user_id", table_name="lineups")
    op.drop_table("lineups")
    op.drop_column("user_cards", "decorative_stickers_json")
