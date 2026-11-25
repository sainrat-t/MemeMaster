"""Align schema & existing data with MANIFESTE_GAME_DESIGN.md (7 rarities, pity, Glitch, economy §10, music/irl archetypes).

Revision ID: 0002_manifeste_alignment
Revises: 0001_initial_schema
Create Date: 2026-11-22
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_manifeste_alignment"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Users table additions (pity, fragments, login streak, economy, preferences, hub presence)
    op.add_column("users", sa.Column("booster_fragments", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("pity_epic", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("pity_legendary", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("pity_mythic", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("pity_iconic", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("login_streak", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("last_login_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("daily_watch_shards", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("users", sa.Column("daily_watch_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("last_quest_reroll_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("last_trade_bonus_date", sa.Date(), nullable=True))
    op.add_column("users", sa.Column("showcase_max_slots", sa.Integer(), nullable=False, server_default="6"))
    op.add_column("users", sa.Column("first_iconic_pulled", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("users", sa.Column("first_trade_referral_bonus_paid", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("users", sa.Column("equipped_avatar_cosmetic", sa.String(length=64), nullable=True))
    op.add_column("users", sa.Column("equipped_case_cosmetic", sa.String(length=64), nullable=True))
    op.add_column("users", sa.Column("preferences_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True))
    op.add_column("users", sa.Column("last_seen_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("users", sa.Column("hub_room", sa.String(length=32), nullable=True, server_default="humor"))
    op.add_column("users", sa.Column("hub_last_emote", sa.String(length=16), nullable=True))

    op.create_check_constraint(op.f("ck_users_booster_fragments_non_negative"), "users", "booster_fragments >= 0")
    op.create_check_constraint(op.f("ck_users_showcase_max_slots_range"), "users", "showcase_max_slots >= 6 AND showcase_max_slots <= 8")

    # 2. Shorts catalog & user_cards & trades additions
    op.add_column("shorts_catalog", sa.Column("tag", sa.String(length=32), nullable=True))
    op.add_column("user_cards", sa.Column("watched_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("user_cards", sa.Column("owner_rank", sa.Integer(), nullable=True))
    op.add_column("user_cards", sa.Column("traded_from_username", sa.String(length=32), nullable=True))
    op.add_column("trades", sa.Column("is_featured", sa.Boolean(), nullable=False, server_default=sa.text("false")))
    op.add_column("trades", sa.Column("featured_until", sa.DateTime(timezone=True), nullable=True))

    # 3. Extend showcase_slots slot_index range from 1..6 to 1..8 (Manifeste §10.3)
    op.execute("ALTER TABLE showcase_slots DROP CONSTRAINT IF EXISTS ck_showcase_slots_slot_index_range")
    op.create_check_constraint(op.f("ck_showcase_slots_slot_index_range"), "showcase_slots", "slot_index >= 1 AND slot_index <= 8")

    # 4. Cosmetics catalog & user ownership tables (Manifeste §10.3)
    op.create_table(
        "cosmetic_items",
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("category", sa.String(length=16), nullable=False),
        sa.Column("price_shards", sa.Integer(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("preview_color", sa.String(length=32), nullable=False, server_default="#A8F07A"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.PrimaryKeyConstraint("code", name=op.f("pk_cosmetic_items")),
    )
    op.create_table(
        "user_cosmetics",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("cosmetic_code", sa.String(length=64), nullable=False),
        sa.Column("acquired_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["cosmetic_code"], ["cosmetic_items.code"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id", "cosmetic_code", name=op.f("pk_user_cosmetics")),
    )

    # 5. Data migration: 6 rarities -> 7 rarities (super_rare -> epic, ultra_rare -> legendary)
    op.execute("UPDATE shorts_catalog SET current_rarity = 'epic' WHERE current_rarity = 'super_rare'")
    op.execute("UPDATE shorts_catalog SET current_rarity = 'legendary' WHERE current_rarity = 'ultra_rare'")
    op.execute("UPDATE user_cards SET rarity_at_pull = 'epic' WHERE rarity_at_pull = 'super_rare'")
    op.execute("UPDATE user_cards SET rarity_at_pull = 'legendary' WHERE rarity_at_pull = 'ultra_rare'")
    op.execute("UPDATE trades SET required_rarity = 'epic' WHERE required_rarity = 'super_rare'")
    op.execute("UPDATE trades SET required_rarity = 'legendary' WHERE required_rarity = 'ultra_rare'")

    # 6. Data migration: archetypes arts -> music, skills -> irl (Manifeste §2.1)
    op.execute(
        """
        INSERT INTO theme_definitions (code, display_name, color_hex, description, is_active)
        VALUES
          ('music', 'Music & Performance', '#C93D8C', 'Musical performances, dance, instruments, live vocals', true),
          ('irl', 'IRL Skills & DIY', '#D06A12', 'Cooking, crafts, parkour, real-life manual skills', true)
        ON CONFLICT (code) DO NOTHING
        """
    )
    op.execute("UPDATE curated_channels SET default_theme = 'music' WHERE default_theme = 'arts'")
    op.execute("UPDATE curated_channels SET default_theme = 'irl' WHERE default_theme = 'skills'")
    op.execute("UPDATE shorts_catalog SET theme = 'music' WHERE theme = 'arts'")
    op.execute("UPDATE shorts_catalog SET theme = 'irl' WHERE theme = 'skills'")
    op.execute("DELETE FROM theme_definitions WHERE code IN ('arts', 'skills')")

    # 7. Clear stale SPEC_V1 game_config rows so Manifeste defaults take effect on next seed/read
    op.execute("DELETE FROM game_config WHERE key IN ('booster_probabilities', 'holo_probabilities', 'rarity_thresholds', 'economy', 'social_limits')")


def downgrade() -> None:
    op.drop_table("user_cosmetics")
    op.drop_table("cosmetic_items")
    op.drop_constraint("ck_showcase_slots_slot_index_range", "showcase_slots", type_="check")
    op.create_check_constraint("ck_showcase_slots_slot_index_range", "showcase_slots", "slot_index >= 1 AND slot_index <= 6")
    op.drop_column("trades", "featured_until")
    op.drop_column("trades", "is_featured")
    op.drop_column("user_cards", "traded_from_username")
    op.drop_column("user_cards", "owner_rank")
    op.drop_column("user_cards", "watched_at")
    op.drop_column("shorts_catalog", "tag")
    op.drop_constraint("ck_users_showcase_max_slots_range", "users", type_="check")
    op.drop_constraint("ck_users_booster_fragments_non_negative", "users", type_="check")
    for col in (
        "hub_last_emote",
        "hub_room",
        "last_seen_at",
        "preferences_json",
        "equipped_case_cosmetic",
        "equipped_avatar_cosmetic",
        "first_trade_referral_bonus_paid",
        "first_iconic_pulled",
        "showcase_max_slots",
        "last_trade_bonus_date",
        "last_quest_reroll_date",
        "daily_watch_date",
        "daily_watch_shards",
        "last_login_date",
        "login_streak",
        "pity_iconic",
        "pity_mythic",
        "pity_legendary",
        "pity_epic",
        "booster_fragments",
    ):
        op.drop_column("users", col)
