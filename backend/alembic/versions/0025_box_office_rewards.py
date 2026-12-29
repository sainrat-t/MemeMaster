"""Bobines of the weekly top 10, taken in Erickson's blog (M§11.2).

Revision ID: 0025_box_office_rewards
Revises: 0024_island_visits
Create Date: 2026-12-28
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0025_box_office_rewards"
down_revision: Union[str, None] = "0024_island_visits"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "box_office_rewards",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("week_key", sa.String(16), primary_key=True),
        sa.Column("place", sa.Integer(), nullable=False),
        sa.Column("bobines", sa.Integer(), nullable=False),
        sa.Column("claimed_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("box_office_rewards")
