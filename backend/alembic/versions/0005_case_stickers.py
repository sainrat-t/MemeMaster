"""Add stickers table with per-sticker drop rates and stickers_json column on user_cards.

Revision ID: 0005_case_stickers
Revises: 0004_curation_release_batches
Create Date: 2026-11-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0005_case_stickers"
down_revision: Union[str, None] = "0004_curation_release_batches"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "stickers",
        sa.Column("code", sa.String(length=48), nullable=False),
        sa.Column("name", sa.String(length=96), nullable=False),
        sa.Column("pool_type", sa.String(length=24), nullable=False, server_default="permanent"),
        sa.Column("drop_rate", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("condition_code", sa.String(length=48), nullable=True),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("recycle_bonus", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "drop_rate >= 0.0 AND drop_rate <= 1.0",
            name=op.f("ck_stickers_sticker_drop_rate_range"),
        ),
        sa.CheckConstraint(
            "recycle_bonus >= 0.0",
            name=op.f("ck_stickers_sticker_recycle_bonus_non_negative"),
        ),
        sa.PrimaryKeyConstraint("code", name=op.f("pk_stickers")),
    )
    op.create_index(
        "ix_stickers_pool_active",
        "stickers",
        ["pool_type", "is_active"],
        unique=False,
    )

    op.add_column(
        "user_cards",
        sa.Column(
            "stickers_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
    )


def downgrade() -> None:
    op.drop_column("user_cards", "stickers_json")
    op.drop_index("ix_stickers_pool_active", table_name="stickers")
    op.drop_table("stickers")
