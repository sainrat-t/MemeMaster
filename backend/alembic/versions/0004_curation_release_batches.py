"""Add curation_batches table and release_batch_id on shorts_catalog for staged batch publishing.

Revision ID: 0004_curation_release_batches
Revises: 0003_social_hub_community
Create Date: 2026-11-23
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0004_curation_release_batches"
down_revision: Union[str, None] = "0003_social_hub_community"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "curation_batches",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("theme_focus", sa.String(length=32), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="draft"),
        sa.Column("notify_users", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("notification_title", sa.String(length=140), nullable=True),
        sa.Column("notification_body", sa.Text(), nullable=True),
        sa.Column("published_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("notified_users_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_curation_batches")),
    )
    op.create_index(
        op.f("ix_curation_batches_status"),
        "curation_batches",
        ["status"],
        unique=False,
    )

    op.add_column(
        "shorts_catalog",
        sa.Column("release_batch_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.create_index(
        op.f("ix_shorts_catalog_release_batch_id"),
        "shorts_catalog",
        ["release_batch_id"],
        unique=False,
    )
    op.create_foreign_key(
        op.f("fk_shorts_catalog_release_batch_id_curation_batches"),
        "shorts_catalog",
        "curation_batches",
        ["release_batch_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("fk_shorts_catalog_release_batch_id_curation_batches"),
        "shorts_catalog",
        type_="foreignkey",
    )
    op.drop_index(op.f("ix_shorts_catalog_release_batch_id"), table_name="shorts_catalog")
    op.drop_column("shorts_catalog", "release_batch_id")
    op.drop_index(op.f("ix_curation_batches_status"), table_name="curation_batches")
    op.drop_table("curation_batches")
