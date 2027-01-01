"""Projection booth mini-game (« En cabine ! », Émile): gloves, daily sessions and results.

Revision ID: 0030_cabin
Revises: 0029_postal_stamp
Create Date: 2026-12-31
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0030_cabin"
down_revision: Union[str, None] = "0029_postal_stamp"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "cabin_players",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("sessions", sa.Integer(), nullable=False),
        sa.Column("refilled_on", sa.Date(), nullable=False),
        sa.Column("gloves_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_table(
        "cabin_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("machine", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("passed", postgresql.JSONB(), nullable=True),
        sa.Column("perfect", sa.Integer(), nullable=True),
        sa.Column("excellent", sa.Integer(), nullable=True),
        sa.Column("good", sa.Integer(), nullable=True),
        sa.Column("misses", sa.Integer(), nullable=True),
        sa.Column("best_streak", sa.Integer(), nullable=True),
        sa.Column("finished", sa.Boolean(), nullable=True),
        sa.Column("bobines", sa.Integer(), nullable=True),
    )
    op.create_index("ix_cabin_sessions_user_ended", "cabin_sessions", ["user_id", "ended_at"])


def downgrade() -> None:
    op.drop_index("ix_cabin_sessions_user_ended", table_name="cabin_sessions")
    op.drop_table("cabin_sessions")
    op.drop_table("cabin_players")
