"""Update free pack recharge interval from 12h to 3h in `game_config` (Manifeste §6.1).

Revision ID: 0017_booster_recharge_3h
Revises: 0016_device_push_tokens
Create Date: 2026-12-17
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0017_booster_recharge_3h"
down_revision: str | None = "0016_device_push_tokens"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object('booster_recharge_hours', to_jsonb(3)),
            description = 'Manifeste §6.1 & §13 Bobines cadence (3h/cap 2), pack pricing, recycling, craft',
            updated_at = NOW()
        WHERE key = 'economy'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object('booster_recharge_hours', to_jsonb(12)),
            description = 'Manifeste §6.1 & §13 Bobines cadence (12h/cap 2), pack pricing, recycling, craft',
            updated_at = NOW()
        WHERE key = 'economy'
        """
    )
