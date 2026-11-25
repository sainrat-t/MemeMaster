"""Tape Report, 7-day Lost Media suspension, change journal, push outbox & Archivist archive.

Revision ID: 0007_tape_report_and_refresh
Revises: 0006_cooking_and_diy_theme
Create Date: 2026-11-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0007_tape_report_and_refresh"
down_revision: Union[str, None] = "0006_cooking_and_diy_theme"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. shorts_catalog extensions
    op.add_column("shorts_catalog", sa.Column("catalog_number", sa.Integer(), nullable=True))
    op.add_column(
        "shorts_catalog", sa.Column("suspended_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column(
        "shorts_catalog", sa.Column("suspension_reason", sa.String(length=48), nullable=True)
    )
    op.add_column(
        "shorts_catalog",
        sa.Column(
            "needs_curation_review",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.add_column(
        "shorts_catalog", sa.Column("erased_at", sa.DateTime(timezone=True), nullable=True)
    )
    op.add_column(
        "shorts_catalog",
        sa.Column(
            "is_dev_simulation",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
    )
    op.create_index(
        op.f("ix_shorts_catalog_is_dev_simulation"),
        "shorts_catalog",
        ["is_dev_simulation"],
        unique=False,
    )

    # Backfill erased_at for any pre-existing lost_media rows
    op.execute(
        """
        UPDATE shorts_catalog
        SET erased_at = stats_updated_at
        WHERE status = 'lost_media' AND erased_at IS NULL
        """
    )

    # 2. users extensions (local timezone & last seen Tape Report)
    op.add_column("users", sa.Column("timezone", sa.String(length=64), nullable=True))
    op.add_column(
        "users",
        sa.Column("last_tape_report_seen_at", sa.DateTime(timezone=True), nullable=True),
    )

    # 3. notifications extension (video_id reference for Lost Media title scrubbing)
    op.add_column("notifications", sa.Column("video_id", sa.String(length=32), nullable=True))
    op.create_index(
        op.f("ix_notifications_video_id"),
        "notifications",
        ["video_id"],
        unique=False,
    )

    # 4. catalog_refresh_runs
    op.create_table(
        "catalog_refresh_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("triggered_by", sa.String(length=32), nullable=False, server_default="admin"),
        sa.Column(
            "is_simulation",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("checked_shorts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("stats_updated", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rarity_promotions", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("newly_suspended", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("recovered_shorts", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("curation_flagged", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("lost_media_marked", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("cancelled_trades", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("notifications_created", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("pushes_queued", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("youtube_quota_units", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_catalog_refresh_runs")),
    )
    op.create_index(
        "ix_refresh_runs_sim_completed",
        "catalog_refresh_runs",
        ["is_simulation", "completed_at"],
        unique=False,
    )

    # 5. card_change_log
    op.create_table(
        "card_change_log",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("refresh_run_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("change_type", sa.String(length=16), nullable=False),
        sa.Column("old_rarity", sa.String(length=32), nullable=False),
        sa.Column("new_rarity", sa.String(length=32), nullable=False),
        sa.Column("copies_at_change", sa.Integer(), nullable=True),
        sa.Column("changed_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["refresh_run_id"],
            ["catalog_refresh_runs.id"],
            name=op.f("fk_card_change_log_refresh_run_id_catalog_refresh_runs"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["video_id"],
            ["shorts_catalog.video_id"],
            name=op.f("fk_card_change_log_video_id_shorts_catalog"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_card_change_log")),
        sa.UniqueConstraint("refresh_run_id", "video_id", name="uq_card_change_run_video"),
    )
    op.create_index(
        op.f("ix_card_change_log_refresh_run_id"),
        "card_change_log",
        ["refresh_run_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_card_change_log_changed_at"),
        "card_change_log",
        ["changed_at"],
        unique=False,
    )
    op.create_index(
        "ix_card_change_video_at",
        "card_change_log",
        ["video_id", "changed_at"],
        unique=False,
    )

    # 6. user_lost_media_archive (Archivist badge lifetime tracking)
    op.create_table(
        "user_lost_media_archive",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("first_owned_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_user_lost_media_archive_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["video_id"],
            ["shorts_catalog.video_id"],
            name=op.f("fk_user_lost_media_archive_video_id_shorts_catalog"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "video_id", name=op.f("pk_user_lost_media_archive")),
    )

    # 7. push_subscriptions & push_notifications
    op.create_table(
        "push_subscriptions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("endpoint", sa.Text(), nullable=False),
        sa.Column("p256dh", sa.String(length=255), nullable=False),
        sa.Column("auth", sa.String(length=255), nullable=False),
        sa.Column("user_agent", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_push_subscriptions_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_push_subscriptions")),
        sa.UniqueConstraint("endpoint", name=op.f("uq_push_subscriptions_endpoint")),
    )
    op.create_index(
        op.f("ix_push_subscriptions_user_id"),
        "push_subscriptions",
        ["user_id"],
        unique=False,
    )

    op.create_table(
        "push_notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("refresh_run_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("kind", sa.String(length=32), nullable=False, server_default="tape_report"),
        sa.Column("title", sa.String(length=140), nullable=False, server_default="MemeMasters"),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column(
            "target_url",
            sa.String(length=255),
            nullable=False,
            server_default="/?source=tape_report_push",
        ),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="queued"),
        sa.Column("scheduled_for", sa.DateTime(timezone=True), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["refresh_run_id"],
            ["catalog_refresh_runs.id"],
            name=op.f("fk_push_notifications_refresh_run_id_catalog_refresh_runs"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_push_notifications_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_push_notifications")),
        sa.UniqueConstraint("refresh_run_id", "user_id", name="uq_push_refresh_user"),
    )
    op.create_index(
        op.f("ix_push_notifications_user_id"),
        "push_notifications",
        ["user_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_push_notifications_refresh_run_id"),
        "push_notifications",
        ["refresh_run_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_push_notifications_scheduled_for"),
        "push_notifications",
        ["scheduled_for"],
        unique=False,
    )
    op.create_index(
        "ix_push_status_scheduled",
        "push_notifications",
        ["status", "scheduled_for"],
        unique=False,
    )

    # 8. Seed Archivist achievements (0 Spools / 0 boosters)
    op.execute(
        """
        INSERT INTO achievements (code, title, description, reward_shards, reward_boosters)
        VALUES
            ('archivist_1', 'Archivist I', 'Own 1 erased tape (Lost Media)', 0, 0),
            ('archivist_10', 'Archivist II', 'Own 10 distinct erased tapes (Lost Media)', 0, 0),
            ('archivist_25', 'Archivist III', 'Own 25 distinct erased tapes (Lost Media)', 0, 0)
        ON CONFLICT (code) DO NOTHING
        """
    )


def downgrade() -> None:
    op.execute(
        "DELETE FROM achievements WHERE code IN ('archivist_1', 'archivist_10', 'archivist_25')"
    )
    op.drop_index("ix_push_status_scheduled", table_name="push_notifications")
    op.drop_index(op.f("ix_push_notifications_scheduled_for"), table_name="push_notifications")
    op.drop_index(op.f("ix_push_notifications_refresh_run_id"), table_name="push_notifications")
    op.drop_index(op.f("ix_push_notifications_user_id"), table_name="push_notifications")
    op.drop_table("push_notifications")

    op.drop_index(op.f("ix_push_subscriptions_user_id"), table_name="push_subscriptions")
    op.drop_table("push_subscriptions")

    op.drop_table("user_lost_media_archive")

    op.drop_index("ix_card_change_video_at", table_name="card_change_log")
    op.drop_index(op.f("ix_card_change_log_changed_at"), table_name="card_change_log")
    op.drop_index(op.f("ix_card_change_log_refresh_run_id"), table_name="card_change_log")
    op.drop_table("card_change_log")

    op.drop_index("ix_refresh_runs_sim_completed", table_name="catalog_refresh_runs")
    op.drop_table("catalog_refresh_runs")

    op.drop_index(op.f("ix_notifications_video_id"), table_name="notifications")
    op.drop_column("notifications", "video_id")

    op.drop_column("users", "last_tape_report_seen_at")
    op.drop_column("users", "timezone")

    op.drop_index(op.f("ix_shorts_catalog_is_dev_simulation"), table_name="shorts_catalog")
    op.drop_column("shorts_catalog", "is_dev_simulation")
    op.drop_column("shorts_catalog", "erased_at")
    op.drop_column("shorts_catalog", "needs_curation_review")
    op.drop_column("shorts_catalog", "suspension_reason")
    op.drop_column("shorts_catalog", "suspended_at")
    op.drop_column("shorts_catalog", "catalog_number")
