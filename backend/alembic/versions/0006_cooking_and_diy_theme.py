"""Add Cooking theme and rename IRL Skills & DIY to DIY.

Revision ID: 0006_cooking_and_diy_theme
Revises: 0005_case_stickers
Create Date: 2026-11-23
"""

from typing import Sequence, Union

from alembic import op

revision: str = "0006_cooking_and_diy_theme"
down_revision: Union[str, None] = "0005_case_stickers"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        INSERT INTO theme_definitions (code, display_name, color_hex, description, is_active)
        VALUES (
            'cooking',
            'Cooking & Food',
            '#3CC7A5',
            'Recipes, street food, chef skills, baking, food hacks',
            true
        )
        ON CONFLICT (code) DO NOTHING
        """
    )
    op.execute(
        """
        UPDATE theme_definitions
        SET display_name = 'DIY',
            description = 'Crafts, woodworking, engineering builds, parkour, real-life manual skills'
        WHERE code = 'irl'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE theme_definitions
        SET display_name = 'IRL Skills & DIY',
            description = 'Cooking, crafts, parkour, real-life manual skills'
        WHERE code = 'irl'
        """
    )
    op.execute("UPDATE shorts_catalog SET theme = 'irl' WHERE theme = 'cooking'")
    op.execute("UPDATE curated_channels SET default_theme = 'irl' WHERE default_theme = 'cooking'")
    op.execute("DELETE FROM theme_definitions WHERE code = 'cooking'")
