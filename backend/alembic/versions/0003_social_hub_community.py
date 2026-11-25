"""Add social, community votes, wishlist, mystery swap, Hall of Fame, notifications, and trade history tables.

Revision ID: 0003_social_hub_community
Revises: 0002_manifeste_alignment
Create Date: 2026-11-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0003_social_hub_community"
down_revision: Union[str, None] = "0002_manifeste_alignment"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "wishlists",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["video_id"], ["shorts_catalog.video_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "video_id", name=op.f("pk_wishlists")),
    )

    op.create_table(
        "mystery_trade_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_card_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rarity", sa.String(length=32), nullable=False),
        sa.Column("matched_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_card_id"], ["user_cards.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_mystery_trade_entries")),
        sa.UniqueConstraint("user_card_id", name=op.f("uq_mystery_trade_entries_user_card_id")),
    )
    op.create_index("ix_mystery_rarity_open", "mystery_trade_entries", ["rarity", "matched_at"], unique=False)
    op.create_index(op.f("ix_mystery_trade_entries_user_id"), "mystery_trade_entries", ["user_id"], unique=False)

    op.create_table(
        "submission_votes",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("submission_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["submission_id"], ["short_submissions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_submission_votes")),
        sa.UniqueConstraint("submission_id", "user_id", name="uq_submission_vote_user"),
    )
    op.create_index(op.f("ix_submission_votes_submission_id"), "submission_votes", ["submission_id"], unique=False)
    op.create_index(op.f("ix_submission_votes_user_id"), "submission_votes", ["user_id"], unique=False)

    op.create_table(
        "notifications",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("kind", sa.String(length=32), nullable=False, server_default="system"),
        sa.Column("title", sa.String(length=128), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("link_path", sa.String(length=255), nullable=False, server_default="/"),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notifications")),
    )
    op.create_index("ix_notifications_user_read", "notifications", ["user_id", "is_read"], unique=False)

    op.create_table(
        "hall_of_fame_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("username", sa.String(length=32), nullable=False),
        sa.Column("pull_type", sa.String(length=24), nullable=False),
        sa.Column("card_title", sa.String(length=255), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("rarity", sa.String(length=32), nullable=False),
        sa.Column("holo_variant", sa.String(length=32), nullable=False, server_default="none"),
        sa.Column("serial_number", sa.Integer(), nullable=True),
        sa.Column("edition_name", sa.String(length=128), nullable=True),
        sa.Column("pulled_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_hall_of_fame_entries")),
    )
    op.create_index("ix_hof_pull_type_at", "hall_of_fame_entries", ["pull_type", "pulled_at"], unique=False)

    op.create_table(
        "card_trade_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_card_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("from_username", sa.String(length=32), nullable=False),
        sa.Column("to_username", sa.String(length=32), nullable=False),
        sa.Column("traded_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_card_id"], ["user_cards.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_card_trade_history")),
    )
    op.create_index(op.f("ix_card_trade_history_user_card_id"), "card_trade_history", ["user_card_id"], unique=False)


def downgrade() -> None:
    op.drop_table("card_trade_history")
    op.drop_table("hall_of_fame_entries")
    op.drop_table("notifications")
    op.drop_table("submission_votes")
    op.drop_table("mystery_trade_entries")
    op.drop_table("wishlists")
