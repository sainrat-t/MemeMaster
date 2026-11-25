"""Initial MemeMasters V1 schema.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-11-21
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "theme_definitions",
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("display_name", sa.String(length=64), nullable=False),
        sa.Column("color_hex", sa.String(length=16), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.PrimaryKeyConstraint("code", name=op.f("pk_theme_definitions")),
    )

    op.create_table(
        "game_config",
        sa.Column("key", sa.String(length=64), nullable=False),
        sa.Column("value_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("key", name=op.f("pk_game_config")),
    )

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("username", sa.String(length=32), nullable=True),
        sa.Column("is_guest", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("shards_balance", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("booster_charges", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("bonus_boosters", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("last_booster_recharge_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("tutorial_completed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("referral_code", sa.String(length=16), nullable=False),
        sa.Column("referred_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("role", sa.String(length=16), nullable=False, server_default="user"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("shards_balance >= 0", name=op.f("ck_users_shards_non_negative")),
        sa.CheckConstraint("booster_charges >= 0", name=op.f("ck_users_booster_charges_non_negative")),
        sa.CheckConstraint("bonus_boosters >= 0", name=op.f("ck_users_bonus_boosters_non_negative")),
        sa.ForeignKeyConstraint(
            ["referred_by_user_id"],
            ["users.id"],
            name=op.f("fk_users_referred_by_user_id_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_users")),
    )
    op.create_index(op.f("ix_users_username"), "users", ["username"], unique=True)
    op.create_index(op.f("ix_users_referral_code"), "users", ["referral_code"], unique=True)

    op.create_table(
        "oauth_accounts",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("provider_user_id", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_oauth_accounts_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_oauth_accounts")),
        sa.UniqueConstraint("provider", "provider_user_id", name="uq_oauth_provider_uid"),
    )
    op.create_index(op.f("ix_oauth_accounts_user_id"), "oauth_accounts", ["user_id"], unique=False)

    op.create_table(
        "refresh_tokens",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("device_info", sa.String(length=255), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_refresh_tokens_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_refresh_tokens")),
    )
    op.create_index(op.f("ix_refresh_tokens_user_id"), "refresh_tokens", ["user_id"], unique=False)
    op.create_index(op.f("ix_refresh_tokens_token_hash"), "refresh_tokens", ["token_hash"], unique=True)

    op.create_table(
        "referrals",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("referrer_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("referee_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("reward_granted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("rewarded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["referrer_user_id"],
            ["users.id"],
            name=op.f("fk_referrals_referrer_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["referee_user_id"],
            ["users.id"],
            name=op.f("fk_referrals_referee_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_referrals")),
        sa.UniqueConstraint("referee_user_id", name=op.f("uq_referrals_referee_user_id")),
    )
    op.create_index(op.f("ix_referrals_referrer_user_id"), "referrals", ["referrer_user_id"], unique=False)

    op.create_table(
        "curated_channels",
        sa.Column("channel_id", sa.String(length=32), nullable=False),
        sa.Column("uploads_playlist_id", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("default_theme", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="candidate"),
        sa.Column("last_harvested_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["default_theme"],
            ["theme_definitions.code"],
            name=op.f("fk_curated_channels_default_theme_theme_definitions"),
        ),
        sa.PrimaryKeyConstraint("channel_id", name=op.f("pk_curated_channels")),
    )
    op.create_index(op.f("ix_curated_channels_default_theme"), "curated_channels", ["default_theme"], unique=False)
    op.create_index(op.f("ix_curated_channels_status"), "curated_channels", ["status"], unique=False)

    op.create_table(
        "shorts_catalog",
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("channel_id", sa.String(length=32), nullable=True),
        sa.Column("channel_title", sa.String(length=255), nullable=False),
        sa.Column("raw_title", sa.Text(), nullable=False),
        sa.Column("clean_title", sa.String(length=255), nullable=False),
        sa.Column("theme", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending_review"),
        sa.Column("current_rarity", sa.String(length=32), nullable=False, server_default="common"),
        sa.Column("view_count", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("like_count", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("comment_count", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("engagement_rate", sa.Float(), nullable=False, server_default="0"),
        sa.Column("duration_sec", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ai_quality_score", sa.Float(), nullable=True),
        sa.Column("ai_verdict_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("discovered_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("stats_updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["channel_id"],
            ["curated_channels.channel_id"],
            name=op.f("fk_shorts_catalog_channel_id_curated_channels"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["discovered_by_user_id"],
            ["users.id"],
            name=op.f("fk_shorts_catalog_discovered_by_user_id_users"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["theme"],
            ["theme_definitions.code"],
            name=op.f("fk_shorts_catalog_theme_theme_definitions"),
        ),
        sa.PrimaryKeyConstraint("video_id", name=op.f("pk_shorts_catalog")),
    )
    op.create_index(op.f("ix_shorts_catalog_channel_id"), "shorts_catalog", ["channel_id"], unique=False)
    op.create_index("ix_shorts_status_rarity", "shorts_catalog", ["status", "current_rarity"], unique=False)
    op.create_index(
        "ix_shorts_status_theme_rarity",
        "shorts_catalog",
        ["status", "theme", "current_rarity"],
        unique=False,
    )

    op.create_table(
        "special_editions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("sponsor_name", sa.String(length=128), nullable=True),
        sa.Column("max_supply", sa.Integer(), nullable=False),
        sa.Column("minted_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("max_supply > 0", name=op.f("ck_special_editions_max_supply_positive")),
        sa.CheckConstraint("minted_count >= 0", name=op.f("ck_special_editions_minted_count_non_negative")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_special_editions")),
    )
    op.create_index(op.f("ix_special_editions_slug"), "special_editions", ["slug"], unique=True)

    op.create_table(
        "special_edition_shorts",
        sa.Column("edition_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("max_supply_override", sa.Integer(), nullable=True),
        sa.Column("minted_count", sa.Integer(), nullable=False, server_default="0"),
        sa.ForeignKeyConstraint(
            ["edition_id"],
            ["special_editions.id"],
            name=op.f("fk_special_edition_shorts_edition_id_special_editions"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["video_id"],
            ["shorts_catalog.video_id"],
            name=op.f("fk_special_edition_shorts_video_id_shorts_catalog"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("edition_id", "video_id", name=op.f("pk_special_edition_shorts")),
    )

    op.create_table(
        "user_cards",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("rarity_at_pull", sa.String(length=32), nullable=False),
        sa.Column("holo_variant", sa.String(length=32), nullable=False, server_default="none"),
        sa.Column("edition_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("serial_number", sa.Integer(), nullable=True),
        sa.Column("locked_by_trade_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("pulled_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("is_recycled", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("recycled_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["edition_id"],
            ["special_editions.id"],
            name=op.f("fk_user_cards_edition_id_special_editions"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_user_cards_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["video_id"],
            ["shorts_catalog.video_id"],
            name=op.f("fk_user_cards_video_id_shorts_catalog"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_cards")),
    )
    op.create_index("ix_user_cards_user_active", "user_cards", ["user_id", "is_recycled"], unique=False)
    op.create_index("ix_user_cards_video", "user_cards", ["video_id"], unique=False)

    op.create_table(
        "booster_openings",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("booster_type", sa.String(length=64), nullable=False, server_default="global"),
        sa.Column("source", sa.String(length=32), nullable=False),
        sa.Column("is_god_pack", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("cards_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("opened_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_booster_openings_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_booster_openings")),
    )
    op.create_index(op.f("ix_booster_openings_user_id"), "booster_openings", ["user_id"], unique=False)
    op.create_index(op.f("ix_booster_openings_opened_at"), "booster_openings", ["opened_at"], unique=False)

    op.create_table(
        "trades",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("share_code", sa.String(length=16), nullable=False),
        sa.Column("initiator_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("initiator_card_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("desired_video_id", sa.String(length=32), nullable=True),
        sa.Column("recipient_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("recipient_card_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("required_rarity", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="open"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["desired_video_id"],
            ["shorts_catalog.video_id"],
            name=op.f("fk_trades_desired_video_id_shorts_catalog"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["initiator_card_id"],
            ["user_cards.id"],
            name=op.f("fk_trades_initiator_card_id_user_cards"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["initiator_user_id"],
            ["users.id"],
            name=op.f("fk_trades_initiator_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["recipient_card_id"],
            ["user_cards.id"],
            name=op.f("fk_trades_recipient_card_id_user_cards"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["recipient_user_id"],
            ["users.id"],
            name=op.f("fk_trades_recipient_user_id_users"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_trades")),
    )
    op.create_index(op.f("ix_trades_share_code"), "trades", ["share_code"], unique=True)
    op.create_index(op.f("ix_trades_initiator_user_id"), "trades", ["initiator_user_id"], unique=False)
    op.create_index(op.f("ix_trades_recipient_user_id"), "trades", ["recipient_user_id"], unique=False)
    op.create_index(op.f("ix_trades_status"), "trades", ["status"], unique=False)

    op.create_table(
        "short_submissions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("submitted_by_user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("submitted_url", sa.Text(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="queued"),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("reward_granted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["submitted_by_user_id"],
            ["users.id"],
            name=op.f("fk_short_submissions_submitted_by_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_short_submissions")),
    )
    op.create_index(
        op.f("ix_short_submissions_submitted_by_user_id"),
        "short_submissions",
        ["submitted_by_user_id"],
        unique=False,
    )
    op.create_index(op.f("ix_short_submissions_video_id"), "short_submissions", ["video_id"], unique=False)
    op.create_index(op.f("ix_short_submissions_status"), "short_submissions", ["status"], unique=False)

    op.create_table(
        "quests",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=128), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("frequency", sa.String(length=16), nullable=False),
        sa.Column("action_type", sa.String(length=32), nullable=False),
        sa.Column("action_param", sa.String(length=64), nullable=True),
        sa.Column("target", sa.Integer(), nullable=False),
        sa.Column("reward_shards", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reward_boosters", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_quests")),
        sa.UniqueConstraint("code", name=op.f("uq_quests_code")),
    )

    op.create_table(
        "user_quests",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("quest_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("period_key", sa.String(length=32), nullable=False),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("target", sa.Integer(), nullable=False),
        sa.Column("claimed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["quest_id"],
            ["quests.id"],
            name=op.f("fk_user_quests_quest_id_quests"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_user_quests_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_user_quests")),
        sa.UniqueConstraint("user_id", "quest_id", "period_key", name="uq_user_quest_period"),
    )
    op.create_index(op.f("ix_user_quests_user_id"), "user_quests", ["user_id"], unique=False)

    op.create_table(
        "achievements",
        sa.Column("code", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=128), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("reward_shards", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reward_boosters", sa.Integer(), nullable=False, server_default="0"),
        sa.PrimaryKeyConstraint("code", name=op.f("pk_achievements")),
    )

    op.create_table(
        "user_achievements",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("achievement_code", sa.String(length=64), nullable=False),
        sa.Column("unlocked_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["achievement_code"],
            ["achievements.code"],
            name=op.f("fk_user_achievements_achievement_code_achievements"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_user_achievements_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "achievement_code", name=op.f("pk_user_achievements")),
    )

    op.create_table(
        "showcase_slots",
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("slot_index", sa.Integer(), nullable=False),
        sa.Column("user_card_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.CheckConstraint("slot_index >= 1 AND slot_index <= 6", name=op.f("ck_showcase_slots_slot_index_range")),
        sa.ForeignKeyConstraint(
            ["user_card_id"],
            ["user_cards.id"],
            name=op.f("fk_showcase_slots_user_card_id_user_cards"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_showcase_slots_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "slot_index", name=op.f("pk_showcase_slots")),
    )


def downgrade() -> None:
    op.drop_table("showcase_slots")
    op.drop_table("user_achievements")
    op.drop_table("achievements")
    op.drop_table("user_quests")
    op.drop_table("quests")
    op.drop_table("short_submissions")
    op.drop_table("trades")
    op.drop_table("booster_openings")
    op.drop_table("user_cards")
    op.drop_table("special_edition_shorts")
    op.drop_table("special_editions")
    op.drop_table("shorts_catalog")
    op.drop_table("curated_channels")
    op.drop_table("referrals")
    op.drop_table("refresh_tokens")
    op.drop_table("oauth_accounts")
    op.drop_table("users")
    op.drop_table("game_config")
    op.drop_table("theme_definitions")
