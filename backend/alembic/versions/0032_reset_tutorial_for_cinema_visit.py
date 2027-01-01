"""Reset tutorial for the new 3D cinema visit (M§16) without touching player collections.

Revision ID: 0032_reset_tutorial_for_cinema_visit
Revises: 0031_cabin_headphones
Create Date: 2027-01-01

Every player who had completed the previous tutorial replays Boby's cinema visit starting
from the hall (`boite`), keeps their character, cassettes, Bobines and lineups intact,
and receives +1 bonus pack for the Salle 1 pack-opening step.
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op

revision: str = "0032_reset_tutorial_for_cinema_visit"
down_revision: Union[str, None] = "0031_cabin_headphones"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Existing players who finished the old tutorial: replay the cinema visit with +1 bonus pack
    op.execute(
        """
        UPDATE users
        SET tutorial_completed = false,
            bonus_boosters = bonus_boosters + 1
        WHERE tutorial_completed = true
        """
    )
    # Safety net: players who started the old tutorial without finishing and have 0 bonus packs left
    op.execute(
        """
        UPDATE users
        SET bonus_boosters = 1
        WHERE tutorial_completed = false AND bonus_boosters = 0
        """
    )


def downgrade() -> None:
    # Data migration: prior tutorial completion state is not restored on downgrade.
    pass
