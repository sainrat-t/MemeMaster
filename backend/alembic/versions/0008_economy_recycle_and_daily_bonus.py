"""Economy recycle scale (§10.5) & daily quest set bonus table.

Revision ID: 0008_economy_recycle_bonus
Revises: 0007_tape_report_and_refresh
Create Date: 2026-11-30
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0008_economy_recycle_bonus"
down_revision: Union[str, None] = "0007_tape_report_and_refresh"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Track daily quest set bonus grants with DB-enforced uniqueness per (user_id, period_key)
    op.create_table(
        "user_daily_quest_bonuses",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("period_key", sa.String(length=32), nullable=False),
        sa.Column("reward_shards", sa.Integer(), nullable=False, server_default="50"),
        sa.Column(
            "granted_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "period_key", name="uq_user_daily_quest_bonus_period"),
    )
    op.create_index(
        op.f("ix_user_daily_quest_bonuses_user_id"),
        "user_daily_quest_bonuses",
        ["user_id"],
        unique=False,
    )

    # 2. Update economy game_config row in place if it exists (preserve all other keys)
    #    - Rewrite recycle_shards to §10.5 scale
    #    - Add daily_set_bonus_shards = 50
    #    - Remove lost_media_recycle_shards so Lost Media remains 2.5x of the new scale
    op.execute(
        """
        UPDATE game_config
        SET value_json = (
            (value_json - 'lost_media_recycle_shards')
            || jsonb_build_object(
                'recycle_shards',
                '{"common": 5, "uncommon": 10, "rare": 25, "epic": 50, "legendary": 125, "mythic": 500, "iconic": 1250}'::jsonb,
                'daily_set_bonus_shards',
                to_jsonb(50)
            )
        ),
        updated_at = NOW()
        WHERE key = 'economy'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE game_config
        SET value_json = (
            (value_json - 'daily_set_bonus_shards')
            || jsonb_build_object(
                'recycle_shards',
                '{"common": 10, "uncommon": 25, "rare": 60, "epic": 200, "legendary": 1000, "mythic": 2500, "iconic": 5000}'::jsonb
            )
        ),
        updated_at = NOW()
        WHERE key = 'economy'
        """
    )
    op.drop_index(
        op.f("ix_user_daily_quest_bonuses_user_id"),
        table_name="user_daily_quest_bonuses",
    )
    op.drop_table("user_daily_quest_bonuses")
