"""Ciné-Club board (22/12, M§11.3): one shared board of post-its, one paper colour per member.

Revision ID: 0021_club_board
Revises: 0020_trade_counter
Create Date: 2026-12-22

`cine_club_hall_notes` is left untouched: notes in a member's hall are gone, the table is no longer shown.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0021_club_board"
down_revision: Union[str, None] = "0020_trade_counter"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    uid = postgresql.UUID(as_uuid=True)
    # Kept after a member leaves: they find their colour again when they come back
    op.create_table(
        "cine_club_papers",
        sa.Column("club_id", uid, sa.ForeignKey("cine_clubs.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("paper", sa.Integer(), nullable=False),
        sa.Column("board_seen_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "cine_club_board_notes",
        sa.Column("id", uid, primary_key=True),
        sa.Column("club_id", uid, sa.ForeignKey("cine_clubs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("author_user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("x", sa.Integer(), nullable=False),
        sa.Column("y", sa.Integer(), nullable=False),
        sa.Column("tilt", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("message", sa.String(140), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_cine_club_board_notes_club_created", "cine_club_board_notes", ["club_id", "created_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_cine_club_board_notes_club_created", table_name="cine_club_board_notes")
    op.drop_table("cine_club_board_notes")
    op.drop_table("cine_club_papers")
