"""FloydBook (23/12, M§22.8): mood, visits, trophies, pokes; the Album has 6 slots for everybody.

Revision ID: 0022_floydbook
Revises: 0021_club_board
Create Date: 2026-12-23

Paid slots 7 and 8 are gone: each one is refunded 500 Bobines, traced in `shard_ledger`.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0022_floydbook"
down_revision: Union[str, None] = "0021_club_board"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    uid = postgresql.UUID(as_uuid=True)
    op.add_column("users", sa.Column("floydbook_mood", sa.String(32), nullable=True))
    op.add_column("users", sa.Column("floydbook_visits", sa.Integer(), nullable=False, server_default="0"))
    op.create_table(
        "floydbook_trophies",
        sa.Column("user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("family", sa.String(24), primary_key=True),
        sa.Column("tier", sa.String(8), primary_key=True),
        sa.Column("earned_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("week_key", sa.String(16), nullable=True),
    )
    op.create_table(
        "floydbook_contacts",
        sa.Column("from_user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("to_user_id", uid, sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("last_visit_day", sa.Date(), nullable=True),
        sa.Column("last_poke_day", sa.Date(), nullable=True),
    )

    # Refund the paid slots
    op.execute(
        "INSERT INTO shard_ledger (id, user_id, delta, balance_after, motif, ref_id, created_at) "
        "SELECT gen_random_uuid(), id, 500 * (showcase_max_slots - 6), "
        "shards_balance + 500 * (showcase_max_slots - 6), 'cosmetique', 'album_slots_refund', now() "
        "FROM users WHERE showcase_max_slots > 6"
    )
    op.execute(
        "UPDATE users SET shards_balance = shards_balance + 500 * (showcase_max_slots - 6), "
        "showcase_max_slots = 6 WHERE showcase_max_slots > 6"
    )
    # Same rules for the tapes already on show: 6 at most, one per film, none in an exchange
    op.execute(
        "DELETE FROM showcase_slots s USING user_cards c WHERE c.id = s.user_card_id "
        "AND (s.slot_index > 6 OR c.locked_by_trade_id IS NOT NULL OR c.is_recycled OR EXISTS ("
        "SELECT 1 FROM showcase_slots s2 JOIN user_cards c2 ON c2.id = s2.user_card_id "
        "WHERE s2.user_id = s.user_id AND c2.video_id = c.video_id AND s2.slot_index < s.slot_index))"
    )


def downgrade() -> None:
    op.drop_table("floydbook_contacts")
    op.drop_table("floydbook_trophies")
    op.drop_column("users", "floydbook_visits")
    op.drop_column("users", "floydbook_mood")
