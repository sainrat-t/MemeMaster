"""Exchange counter (22/12, M§12): offer audience (public / club / blind), club target, blind-queue expiry, pickup at the counter.

Revision ID: 0020_trade_counter
Revises: 0019_stickers_v2
Create Date: 2026-12-22

`users.booster_fragments` is left untouched in DB: the mechanic is gone (M§12), the column is no longer read.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0020_trade_counter"
down_revision: Union[str, None] = "0019_stickers_v2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "trades",
        sa.Column("audience", sa.String(16), nullable=False, server_default="public"),
    )
    op.add_column("trades", sa.Column("club_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("trades", sa.Column("target_user_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_trades_club_id_cine_clubs", "trades", "cine_clubs", ["club_id"], ["id"], ondelete="SET NULL"
    )
    op.create_foreign_key(
        "fk_trades_target_user_id_users", "trades", "users", ["target_user_id"], ["id"], ondelete="SET NULL"
    )
    op.create_index("ix_trades_club_id", "trades", ["club_id"])
    op.create_index("ix_trades_target_user_id", "trades", ["target_user_id"])
    for col in ("initiator_collected_at", "recipient_collected_at"):
        op.add_column("trades", sa.Column(col, sa.DateTime(timezone=True), nullable=True))
    # Past exchanges were delivered straight away: nothing waits at the counter
    op.execute(
        "UPDATE trades SET initiator_collected_at = completed_at, recipient_collected_at = completed_at "
        "WHERE status = 'completed'"
    )
    op.add_column(
        "mystery_trade_entries", sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("mystery_trade_entries", "expires_at")
    op.drop_column("trades", "recipient_collected_at")
    op.drop_column("trades", "initiator_collected_at")
    op.drop_index("ix_trades_target_user_id", table_name="trades")
    op.drop_index("ix_trades_club_id", table_name="trades")
    op.drop_constraint("fk_trades_target_user_id_users", "trades", type_="foreignkey")
    op.drop_constraint("fk_trades_club_id_cine_clubs", "trades", type_="foreignkey")
    op.drop_column("trades", "target_user_id")
    op.drop_column("trades", "club_id")
    op.drop_column("trades", "audience")
