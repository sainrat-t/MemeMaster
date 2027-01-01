"""Island visits: host access mode (`invite_only` | `club_only` | `open`) and invitations table.

Revision ID: 0024_island_visits
Revises: 0023_booster_max_charges_3
Create Date: 2026-12-28
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0024_island_visits"
down_revision: Union[str, None] = "0023_booster_max_charges_3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    uid = postgresql.UUID(as_uuid=True)
    op.add_column(
        "users",
        sa.Column("island_access_mode", sa.String(16), nullable=False, server_default="invite_only"),
    )
    op.create_check_constraint(
        "user_island_access_mode_valid",
        "users",
        "island_access_mode IN ('invite_only', 'club_only', 'open')",
    )

    op.create_table(
        "island_invitations",
        sa.Column("id", uid, primary_key=True),
        sa.Column("host_user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("guest_user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
        sa.Column("code", sa.String(16), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("max_uses", sa.Integer(), nullable=True),
        sa.Column("use_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("max_uses IS NULL OR max_uses >= 1", name="island_invitation_max_uses_positive"),
        sa.CheckConstraint("use_count >= 0", name="island_invitation_use_count_non_negative"),
        sa.CheckConstraint(
            "guest_user_id IS NULL OR guest_user_id != host_user_id",
            name="island_invitation_not_self",
        ),
    )
    op.create_index("ix_island_invitations_host_user_id", "island_invitations", ["host_user_id"])
    op.create_index("ix_island_invitations_guest_user_id", "island_invitations", ["guest_user_id"])
    op.create_index("ix_island_invitations_code", "island_invitations", ["code"], unique=True)
    op.create_index(
        "ix_island_invitations_host_guest",
        "island_invitations",
        ["host_user_id", "guest_user_id"],
    )
    op.create_table(
        "island_invitation_uses",
        sa.Column(
            "invitation_id",
            uid,
            sa.ForeignKey("island_invitations.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "user_id",
            uid,
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("first_used_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("island_invitation_uses")
    op.drop_index("ix_island_invitations_host_guest", table_name="island_invitations")
    op.drop_index("ix_island_invitations_code", table_name="island_invitations")
    op.drop_index("ix_island_invitations_guest_user_id", table_name="island_invitations")
    op.drop_index("ix_island_invitations_host_user_id", table_name="island_invitations")
    op.drop_table("island_invitations")
    op.drop_constraint("user_island_access_mode_valid", "users", type_="check")
    op.drop_column("users", "island_access_mode")
