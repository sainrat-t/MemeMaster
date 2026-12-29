"""Fishing (M§22.9): Joseph's rod, daily worms and catches.

Revision ID: 0026_fishing
Revises: 0025_box_office_rewards
Create Date: 2026-12-29
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0026_fishing"
down_revision: Union[str, None] = "0025_box_office_rewards"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "fishing_players",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("baits", sa.Integer(), nullable=False),
        sa.Column("refilled_on", sa.Date(), nullable=False),
        sa.Column("rod_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "fishing_casts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("cast_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("depth", sa.Integer(), nullable=True),
        sa.Column("species", sa.String(24), nullable=True),
        sa.Column("size_cm", sa.Integer(), nullable=True),
    )
    op.create_index("ix_fishing_casts_user_species", "fishing_casts", ["user_id", "species"])


def downgrade() -> None:
    op.drop_table("fishing_casts")
    op.drop_table("fishing_players")
