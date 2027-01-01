"""Émile gives headphones, not gloves: everyone gets them from him, sessions already played stay.

Revision ID: 0031_cabin_headphones
Revises: 0030_cabin
Create Date: 2026-12-31
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0031_cabin_headphones"
down_revision: Union[str, None] = "0030_cabin"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("cabin_players", sa.Column("headphones_at", sa.DateTime(timezone=True), nullable=True))
    op.drop_column("cabin_players", "gloves_at")


def downgrade() -> None:
    op.add_column("cabin_players", sa.Column("gloves_at", sa.DateTime(timezone=True), nullable=True))
    op.drop_column("cabin_players", "headphones_at")
