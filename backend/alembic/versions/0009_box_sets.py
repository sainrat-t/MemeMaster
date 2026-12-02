"""Box Sets tables, pinned box, progression, one-time milestone rewards & immutability triggers.

Revision ID: 0009_box_sets
Revises: 0008_economy_recycle_bonus
Create Date: 2026-11-30
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0009_box_sets"
down_revision: Union[str, None] = "0008_economy_recycle_bonus"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "box_sets",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=24), nullable=False),
        sa.Column("subtitle", sa.String(length=160), nullable=False, server_default=""),
        sa.Column("promise", sa.Text(), nullable=True),
        sa.Column("status", sa.String(length=16), nullable=False, server_default="draft"),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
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
            "char_length(name) >= 1 AND char_length(name) <= 24",
            name="box_set_name_max_24",
        ),
        sa.CheckConstraint("status IN ('draft', 'published')", name="box_set_status_valid"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug", name="uq_box_sets_slug"),
    )
    op.create_index("ix_box_sets_slug", "box_sets", ["slug"], unique=True)
    op.create_index("ix_box_sets_status", "box_sets", ["status"], unique=False)

    op.create_table(
        "box_set_tracks",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("box_set_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("position", sa.String(length=8), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("is_bonus", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("is_keystone", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("rarity_at_publish", sa.String(length=32), nullable=False),
        sa.CheckConstraint(
            "position IN ('A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'BONUS')",
            name="box_set_track_position_valid",
        ),
        sa.CheckConstraint(
            "(position = 'BONUS') = is_bonus",
            name="box_set_track_bonus_position_match",
        ),
        sa.ForeignKeyConstraint(["box_set_id"], ["box_sets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["video_id"], ["shorts_catalog.video_id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("box_set_id", "position", name="uq_box_set_track_position"),
        sa.UniqueConstraint("box_set_id", "video_id", name="uq_box_set_track_video"),
    )
    op.create_index("ix_box_set_tracks_box_set_id", "box_set_tracks", ["box_set_id"], unique=False)
    op.create_index("ix_box_set_tracks_video_id", "box_set_tracks", ["video_id"], unique=False)

    op.create_table(
        "user_box_pins",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("box_set_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "pinned_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column("packs_opened_since_pin", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(["box_set_id"], ["box_sets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
    )
    op.create_index("ix_user_box_pins_box_set_id", "user_box_pins", ["box_set_id"], unique=False)

    op.create_table(
        "user_box_progress",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("box_set_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("owned_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("counted_count", sa.Integer(), nullable=False, server_default="12"),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["box_set_id"], ["box_sets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "box_set_id"),
    )
    op.create_index("ix_user_box_progress_box_set_id", "user_box_progress", ["box_set_id"], unique=False)

    op.create_table(
        "user_box_milestone_rewards",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("box_set_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("milestone", sa.String(length=16), nullable=False),
        sa.Column("shards_awarded", sa.Integer(), nullable=False),
        sa.Column("trigger_source", sa.String(length=32), nullable=False, server_default="pack"),
        sa.Column("packs_since_pin", sa.Integer(), nullable=True),
        sa.Column(
            "awarded_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("milestone IN ('half', 'complete')", name="user_box_milestone_valid"),
        sa.ForeignKeyConstraint(["box_set_id"], ["box_sets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "box_set_id", "milestone", name="uq_user_box_milestone"),
    )
    op.create_index(
        "ix_user_box_milestone_user_box",
        "user_box_milestone_rewards",
        ["user_id", "box_set_id"],
        unique=False,
    )

    op.create_table(
        "box_analytics_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("box_set_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("event_name", sa.String(length=48), nullable=False),
        sa.Column(
            "payload_json",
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
        sa.ForeignKeyConstraint(["box_set_id"], ["box_sets.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_box_analytics_event_name_at",
        "box_analytics_events",
        ["event_name", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_box_analytics_user_at",
        "box_analytics_events",
        ["user_id", "created_at"],
        unique=False,
    )

    # Trace box_slot origin on pulled user_cards
    op.add_column("user_cards", sa.Column("acquisition_source", sa.String(length=32), nullable=True))
    op.add_column(
        "user_cards",
        sa.Column("box_slot_box_set_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_foreign_key(
        "fk_user_cards_box_slot_box_set_id",
        "user_cards",
        "box_sets",
        ["box_slot_box_set_id"],
        ["id"],
        ondelete="SET NULL",
    )

    # DB-level immutability triggers for published box sets (§1.4)
    op.execute(
        """
        CREATE OR REPLACE FUNCTION prevent_published_box_set_mutation()
        RETURNS TRIGGER AS $$
        BEGIN
            IF OLD.status = 'published' THEN
                RAISE EXCEPTION 'Published box set % is immutable and cannot be modified or deleted.', OLD.slug;
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql
        """
    )
    op.execute("DROP TRIGGER IF EXISTS trg_box_sets_immutable ON box_sets")
    op.execute(
        """
        CREATE TRIGGER trg_box_sets_immutable
        BEFORE UPDATE OR DELETE ON box_sets
        FOR EACH ROW
        EXECUTE FUNCTION prevent_published_box_set_mutation()
        """
    )

    op.execute(
        """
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
                RAISE EXCEPTION 'Tracks of published box set % cannot be inserted, modified, or deleted.', target_box_id;
            END IF;

            IF TG_OP = 'UPDATE' AND OLD.box_set_id <> NEW.box_set_id THEN
                SELECT status INTO box_status FROM box_sets WHERE id = OLD.box_set_id;
                IF box_status = 'published' THEN
                    RAISE EXCEPTION 'Tracks of published box set % cannot be moved.', OLD.box_set_id;
                END IF;
            END IF;

            IF TG_OP = 'DELETE' THEN
                RETURN OLD;
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql
        """
    )
    op.execute("DROP TRIGGER IF EXISTS trg_box_set_tracks_immutable ON box_set_tracks")
    op.execute(
        """
        CREATE TRIGGER trg_box_set_tracks_immutable
        BEFORE INSERT OR UPDATE OR DELETE ON box_set_tracks
        FOR EACH ROW
        EXECUTE FUNCTION prevent_published_box_set_track_mutation()
        """
    )

    # Seed box_sets game_config key (pinned_slot_enabled = true by default for test)
    op.execute(
        """
        INSERT INTO game_config (key, value_json, description, updated_at)
        VALUES (
            'box_sets',
            '{"pinned_slot_enabled": true, "half_milestone_shards": 50, "complete_milestone_shards": 300}'::jsonb,
            'Box Sets test switches (pinned_slot_enabled) and milestone Spool rewards',
            NOW()
        )
        ON CONFLICT (key) DO NOTHING;
        """
    )


def downgrade() -> None:
    op.execute("DELETE FROM game_config WHERE key = 'box_sets';")
    op.execute("DROP TRIGGER IF EXISTS trg_box_set_tracks_immutable ON box_set_tracks;")
    op.execute("DROP FUNCTION IF EXISTS prevent_published_box_set_track_mutation();")
    op.execute("DROP TRIGGER IF EXISTS trg_box_sets_immutable ON box_sets;")
    op.execute("DROP FUNCTION IF EXISTS prevent_published_box_set_mutation();")

    op.drop_constraint("fk_user_cards_box_slot_box_set_id", "user_cards", type_="foreignkey")
    op.drop_column("user_cards", "box_slot_box_set_id")
    op.drop_column("user_cards", "acquisition_source")

    op.drop_index("ix_box_analytics_user_at", table_name="box_analytics_events")
    op.drop_index("ix_box_analytics_event_name_at", table_name="box_analytics_events")
    op.drop_table("box_analytics_events")

    op.drop_index("ix_user_box_milestone_user_box", table_name="user_box_milestone_rewards")
    op.drop_table("user_box_milestone_rewards")

    op.drop_index("ix_user_box_progress_box_set_id", table_name="user_box_progress")
    op.drop_table("user_box_progress")

    op.drop_index("ix_user_box_pins_box_set_id", table_name="user_box_pins")
    op.drop_table("user_box_pins")

    op.drop_index("ix_box_set_tracks_video_id", table_name="box_set_tracks")
    op.drop_index("ix_box_set_tracks_box_set_id", table_name="box_set_tracks")
    op.drop_table("box_set_tracks")

    op.drop_index("ix_box_sets_status", table_name="box_sets")
    op.drop_index("ix_box_sets_slug", table_name="box_sets")
    op.drop_table("box_sets")
