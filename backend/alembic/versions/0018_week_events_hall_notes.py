"""Current-week Sunday 20h00 lock, 4h pack cadence, Ciné-Club duels/hall notes, and monthly opt-in events.

Revision ID: 0018_week_events_hall_notes
Revises: 0017_booster_recharge_3h
Create Date: 2026-12-17
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0018_week_events_hall_notes"
down_revision: Union[str, None] = "0017_booster_recharge_3h"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "cine_club_hall_notes",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("club_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("author_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("target_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("emoji", sa.String(length=16), nullable=False, server_default="🎬"),
        sa.Column("message", sa.String(length=140), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["club_id"], ["cine_clubs.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["author_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["target_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_cine_club_hall_notes_club_target",
        "cine_club_hall_notes",
        ["club_id", "target_user_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_cine_club_hall_notes_club_created",
        "cine_club_hall_notes",
        ["club_id", "created_at"],
        unique=False,
    )

    op.create_table(
        "monthly_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("theme_code", sa.String(length=32), nullable=False, server_default="festival"),
        sa.Column("subtitle", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("description", sa.String(length=1000), nullable=False, server_default=""),
        sa.Column("accent_color", sa.String(length=16), nullable=False, server_default="#D49A3A"),
        sa.Column("start_week_key", sa.String(length=16), nullable=False),
        sa.Column("end_week_key", sa.String(length=16), nullable=False),
        sa.Column(
            "week_keys_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("reward_title", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("reward_cosmetic_code", sa.String(length=64), nullable=True),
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
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_monthly_events_slug"),
    )
    op.create_index("ix_monthly_events_slug", "monthly_events", ["slug"], unique=True)

    op.create_table(
        "monthly_event_participants",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "joined_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column("total_score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("weeks_played", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("best_week_score", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rank", sa.Integer(), nullable=True),
        sa.Column(
            "week_scores_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("reward_granted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.ForeignKeyConstraint(["event_id"], ["monthly_events.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_id", "user_id", name="uq_monthly_event_participant"),
    )
    op.create_index(
        "ix_monthly_event_participants_score",
        "monthly_event_participants",
        ["event_id", "total_score"],
        unique=False,
    )

    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object('booster_recharge_hours', to_jsonb(4)),
            description = 'Manifeste §6.1 & §13 Bobines cadence (4h/cap 2), pack pricing, recycling, craft',
            updated_at = NOW()
        WHERE key = 'economy'
        """
    )
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object(
                'lock_day_of_week', to_jsonb('sunday'::text),
                'lock_hour', to_jsonb(20),
                'lock_minute', to_jsonb(0),
                'fog_lift_minute', to_jsonb(1),
                'lock_target_mode', to_jsonb('current_week'::text)
            ),
            updated_at = NOW()
        WHERE key = 'schedule_and_rules'
        """
    )
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object(
                'display_mode', to_jsonb('duels'::text),
                'allow_mid_season_join', to_jsonb(true),
                'min_members', to_jsonb(2)
            ),
            updated_at = NOW()
        WHERE key = 'cine_club'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object(
                'display_mode', to_jsonb('cumulative'::text),
                'allow_mid_season_join', to_jsonb(false),
                'min_members', to_jsonb(4)
            ),
            updated_at = NOW()
        WHERE key = 'cine_club'
        """
    )
    op.execute(
        """
        UPDATE game_config
        SET value_json = (value_json - 'lock_target_mode') || jsonb_build_object(
                'lock_day_of_week', to_jsonb('tuesday'::text),
                'lock_hour', to_jsonb(17),
                'lock_minute', to_jsonb(0),
                'fog_lift_minute', to_jsonb(1)
            ),
            updated_at = NOW()
        WHERE key = 'schedule_and_rules'
        """
    )
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object('booster_recharge_hours', to_jsonb(3)),
            description = 'Manifeste §6.1 & §13 Bobines cadence (3h/cap 2), pack pricing, recycling, craft',
            updated_at = NOW()
        WHERE key = 'economy'
        """
    )
    op.drop_index("ix_monthly_event_participants_score", table_name="monthly_event_participants")
    op.drop_table("monthly_event_participants")
    op.drop_index("ix_monthly_events_slug", table_name="monthly_events")
    op.drop_table("monthly_events")
    op.drop_index("ix_cine_club_hall_notes_club_created", table_name="cine_club_hall_notes")
    op.drop_index("ix_cine_club_hall_notes_club_target", table_name="cine_club_hall_notes")
    op.drop_table("cine_club_hall_notes")
