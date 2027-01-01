"""Floyd's stamp: handed over at the first meeting, needed to sort parcels.

Revision ID: 0029_postal_stamp
Revises: 0028_postal
Create Date: 2026-12-30
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0029_postal_stamp"
down_revision: Union[str, None] = "0028_postal"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("postal_players", sa.Column("stamp_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("postal_players", "stamp_at")
