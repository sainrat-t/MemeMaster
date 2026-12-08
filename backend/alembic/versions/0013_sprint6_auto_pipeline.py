"""Sprint 6 filmarena schema: idempotent daily showtimes table (`film_daily_showtimes`) for api-cinema.com (EPIC-01 E1-A4).

Revision ID: 0013_sprint6_auto_pipeline
Revises: 0012_sprint4_cineclubs_hof
Create Date: 2026-12-08

Zero destructive changes; fully reversible downgrade().
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0013_sprint6_auto_pipeline"
down_revision: Union[str, None] = "0012_sprint4_cineclubs_hof"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "film_daily_showtimes",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("film_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("show_date", sa.Date(), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("seances", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("salles", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "cinema_ids_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="api_cinema"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("seances >= 0", name="fds_seances_non_negative"),
        sa.CheckConstraint("salles >= 0", name="fds_salles_non_negative"),
        sa.ForeignKeyConstraint(["film_id"], ["films.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("film_id", "show_date", name="uq_film_daily_showtimes_film_date"),
    )
    op.create_index("ix_film_daily_showtimes_film_id", "film_daily_showtimes", ["film_id"])
    op.create_index("ix_film_daily_showtimes_show_date", "film_daily_showtimes", ["show_date"])
    op.create_index("ix_film_daily_showtimes_week_key", "film_daily_showtimes", ["week_key"])
    op.create_index(
        "ix_film_daily_showtimes_week_film", "film_daily_showtimes", ["week_key", "film_id"]
    )


def downgrade() -> None:
    op.drop_index("ix_film_daily_showtimes_week_film", table_name="film_daily_showtimes")
    op.drop_index("ix_film_daily_showtimes_week_key", table_name="film_daily_showtimes")
    op.drop_index("ix_film_daily_showtimes_show_date", table_name="film_daily_showtimes")
    op.drop_index("ix_film_daily_showtimes_film_id", table_name="film_daily_showtimes")
    op.drop_table("film_daily_showtimes")
