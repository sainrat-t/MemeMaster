"""Postal sorting mini-game (La Poste / Floyd): daily shifts and Hall of Fame.

Revision ID: 0028_postal
Revises: 0027_fishing_bobines
Create Date: 2026-12-29
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0028_postal"
down_revision: Union[str, None] = "0027_fishing_bobines"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "postal_players",
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("shifts", sa.Integer(), nullable=False),
        sa.Column("refilled_on", sa.Date(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "postal_shifts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("sorted_count", sa.Integer(), nullable=True),
        sa.Column("errors_count", sa.Integer(), nullable=True),
        sa.Column("best_combo", sa.Integer(), nullable=True),
        sa.Column("tier", sa.Integer(), nullable=True),
        sa.Column("bobines", sa.Integer(), nullable=True),
    )
    op.create_index("ix_postal_shifts_user_ended", "postal_shifts", ["user_id", "ended_at"])
    op.create_index("ix_postal_shifts_sorted", "postal_shifts", ["sorted_count"])


def downgrade() -> None:
    op.drop_index("ix_postal_shifts_sorted", table_name="postal_shifts")
    op.drop_index("ix_postal_shifts_user_ended", table_name="postal_shifts")
    op.drop_table("postal_shifts")
    op.drop_table("postal_players")
