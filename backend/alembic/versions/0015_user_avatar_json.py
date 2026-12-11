"""Add nullable JSONB `avatar_json` column on `users` table (reversible).

Revision ID: 0015_user_avatar_json
Revises: 0014_email_password_auth
Create Date: 2026-12-11
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0015_user_avatar_json"
down_revision: Union[str, None] = "0014_email_password_auth"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("avatar_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "avatar_json")
