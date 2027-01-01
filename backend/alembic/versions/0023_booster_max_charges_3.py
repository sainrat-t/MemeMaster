"""Raise free booster stock cap to 3 (Manifeste §6.1, 23/12/2026).

Revision ID: 0023_booster_max_charges_3
Revises: 0022_floydbook
Create Date: 2026-12-23

Free recharged packs (max 3, 1 every 4h) are also consumed before bonus packs.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0023_booster_max_charges_3"
down_revision: Union[str, None] = "0022_floydbook"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object('booster_max_charges', to_jsonb(3)),
            description = 'Manifeste §6.1 & §13 Bobines cadence (4h/cap 3, gratuits avant bonus), pack pricing, recycling, craft',
            updated_at = NOW()
        WHERE key = 'economy'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE game_config
        SET value_json = value_json || jsonb_build_object('booster_max_charges', to_jsonb(2)),
            description = 'Manifeste §6.1 & §13 Bobines cadence (4h/cap 2), pack pricing, recycling, craft',
            updated_at = NOW()
        WHERE key = 'economy'
        """
    )
