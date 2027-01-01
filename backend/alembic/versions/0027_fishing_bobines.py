"""Fishing (M§22.9): exceptional fish drawn by the server, Bobines paid for each catch.

Revision ID: 0027_fishing_bobines
Revises: 0026_fishing
Create Date: 2026-12-29
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0027_fishing_bobines"
down_revision: Union[str, None] = "0026_fishing"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("fishing_casts", sa.Column("rares", postgresql.JSONB(), nullable=True))
    op.add_column("fishing_casts", sa.Column("bobines", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("fishing_casts", "bobines")
    op.drop_column("fishing_casts", "rares")
