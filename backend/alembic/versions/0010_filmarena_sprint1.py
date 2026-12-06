"""Unified filmarena Sprint 1 schema (films, weekly/career stats, audit logs, shard_ledger, case_tiers/finishes, card_stickers, booster_open_logs).

Revision ID: 0010_filmarena_sprint1
Revises: 0009_box_sets
Create Date: 2026-12-06

Zero destructive DROP on existing tables; fully reversible downgrade().
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0010_filmarena_sprint1"
down_revision: Union[str, None] = "0009_box_sets"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. films — canonical cinema pool with immutable M§2.3 frozen traits
    op.create_table(
        "films",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("tmdb_id", sa.Integer(), nullable=False),
        sa.Column("video_id", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("original_title", sa.String(length=255), nullable=True),
        sa.Column("tagline", sa.Text(), nullable=True),
        sa.Column("poster_path", sa.String(length=512), nullable=True),
        sa.Column("trailer_youtube_key", sa.String(length=32), nullable=True),
        sa.Column("origin_country", sa.String(length=8), nullable=True),
        sa.Column(
            "genres_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "cast_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "directors_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("runtime_minutes", sa.Integer(), nullable=True),
        sa.Column("certification_fr", sa.String(length=16), nullable=True),
        sa.Column("original_language", sa.String(length=16), nullable=True),
        sa.Column(
            "frozen_traits_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "traits_frozen_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column("release_date", sa.Date(), nullable=True),
        sa.Column("effective_release_date", sa.Date(), nullable=True),
        sa.Column("release_copies", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="IN_THEATERS"),
        sa.Column("week_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("current_rarity", sa.String(length=32), nullable=False, server_default="common"),
        sa.Column("initial_rarity", sa.String(length=32), nullable=False, server_default="common"),
        sa.Column(
            "rarity_history_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column("wave_key", sa.String(length=32), nullable=True),
        sa.Column("wave_rank", sa.Integer(), nullable=True),
        sa.Column("hype_signal_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("critic_score", sa.Integer(), nullable=True),
        sa.Column("critic_score_source", sa.String(length=32), nullable=True),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_showing_date", sa.Date(), nullable=True),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="manual"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint(
            "status IN ('UPCOMING', 'IN_THEATERS', 'POSTPONED', 'ARCHIVED')",
            name="film_status_valid",
        ),
        sa.CheckConstraint("week_number >= 0", name="film_week_number_non_negative"),
        sa.CheckConstraint(
            "critic_score IS NULL OR (critic_score >= 0 AND critic_score <= 100)",
            name="film_critic_score_range",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("tmdb_id", name="uq_films_tmdb_id"),
        sa.UniqueConstraint("video_id", name="uq_films_video_id"),
    )
    op.create_index("ix_films_tmdb_id", "films", ["tmdb_id"], unique=True)
    op.create_index("ix_films_video_id", "films", ["video_id"], unique=True)
    op.create_index("ix_films_origin_country", "films", ["origin_country"], unique=False)
    op.create_index("ix_films_release_date", "films", ["release_date"], unique=False)
    op.create_index("ix_films_status", "films", ["status"], unique=False)
    op.create_index("ix_films_current_rarity", "films", ["current_rarity"], unique=False)
    op.create_index("ix_films_wave_key", "films", ["wave_key"], unique=False)
    op.create_index("ix_films_status_rarity", "films", ["status", "current_rarity"], unique=False)
    op.create_index("ix_films_status_week", "films", ["status", "week_number"], unique=False)

    # 2. film_weekly_stats — ready for Phase 1 `entrees` & Phase 2 `seances`
    op.create_table(
        "film_weekly_stats",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("film_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("week_key", sa.String(length=16), nullable=False),
        sa.Column("week_start_date", sa.Date(), nullable=False),
        sa.Column("entrees", sa.Integer(), nullable=True),
        sa.Column("seances", sa.Integer(), nullable=True),
        sa.Column("salles", sa.Integer(), nullable=True),
        sa.Column("rank", sa.Integer(), nullable=True),
        sa.Column("critic_score_snapshot", sa.Integer(), nullable=True),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="manual"),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("entrees IS NULL OR entrees >= 0", name="fws_entrees_non_negative"),
        sa.CheckConstraint("seances IS NULL OR seances >= 0", name="fws_seances_non_negative"),
        sa.CheckConstraint("salles IS NULL OR salles >= 0", name="fws_salles_non_negative"),
        sa.CheckConstraint("rank IS NULL OR rank >= 1", name="fws_rank_positive"),
        sa.ForeignKeyConstraint(["film_id"], ["films.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("film_id", "week_key", name="uq_film_weekly_stats_film_week"),
    )
    op.create_index("ix_film_weekly_stats_film_id", "film_weekly_stats", ["film_id"], unique=False)
    op.create_index("ix_film_weekly_stats_week_key", "film_weekly_stats", ["week_key"], unique=False)
    op.create_index(
        "ix_fws_week_published_rank",
        "film_weekly_stats",
        ["week_key", "is_published", "rank"],
        unique=False,
    )

    # 3. film_career_stats
    op.create_table(
        "film_career_stats",
        sa.Column("film_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("best_rank", sa.Integer(), nullable=True),
        sa.Column("total_entrees", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("total_seances", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("weeks_in_theaters", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("peak_salles", sa.Integer(), nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["film_id"], ["films.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("film_id"),
    )

    # 4. admin_audit_logs
    op.create_table(
        "admin_audit_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("actor", sa.String(length=64), nullable=False),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("entity_type", sa.String(length=32), nullable=False),
        sa.Column("entity_id", sa.String(length=64), nullable=False),
        sa.Column("field_name", sa.String(length=64), nullable=True),
        sa.Column("old_value_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("new_value_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column(
            "after_publication", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column("session_duration_seconds", sa.Integer(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_admin_audit_logs_action", "admin_audit_logs", ["action"], unique=False)
    op.create_index(
        "ix_admin_audit_entity", "admin_audit_logs", ["entity_type", "entity_id"], unique=False
    )
    op.create_index("ix_admin_audit_created", "admin_audit_logs", ["created_at"], unique=False)
    op.create_index(
        "ix_admin_audit_after_pub",
        "admin_audit_logs",
        ["after_publication", "created_at"],
        unique=False,
    )

    # 5. shard_ledger (PLAN_FRONT §6 validated 06/12/2026)
    op.create_table(
        "shard_ledger",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("delta", sa.Integer(), nullable=False),
        sa.Column("balance_after", sa.Integer(), nullable=False),
        sa.Column("motif", sa.String(length=32), nullable=False),
        sa.Column("ref_id", sa.String(length=64), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_shard_ledger_user_id", "shard_ledger", ["user_id"], unique=False)
    op.create_index(
        "ix_shard_ledger_user_created", "shard_ledger", ["user_id", "created_at"], unique=False
    )
    op.create_index("ix_shard_ledger_motif", "shard_ledger", ["motif"], unique=False)

    # 6. case_tiers (E2-S5 — strictly tiers 0..4)
    op.create_table(
        "case_tiers",
        sa.Column("tier", sa.Integer(), nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column("display_name", sa.String(length=64), nullable=False),
        sa.Column("multi_add", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("multi_times", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("recycle_multiplier", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("drop_budget", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("tier >= 0 AND tier <= 4", name="case_tier_bounds_0_4"),
        sa.CheckConstraint("multi_add >= 0.0", name="case_tier_multi_add_non_negative"),
        sa.CheckConstraint("multi_times >= 1.0", name="case_tier_multi_times_gte_1"),
        sa.CheckConstraint("recycle_multiplier >= 1.0", name="case_tier_recycle_mult_gte_1"),
        sa.CheckConstraint(
            "drop_budget >= 0.0 AND drop_budget <= 1.0", name="case_tier_budget_range"
        ),
        sa.PrimaryKeyConstraint("tier"),
        sa.UniqueConstraint("code", name="uq_case_tiers_code"),
    )

    # 7. case_finishes (E2-S5 — configurable finishes attached to tiers 0..4)
    op.create_table(
        "case_finishes",
        sa.Column("code", sa.String(length=48), nullable=False),
        sa.Column("tier", sa.Integer(), nullable=False),
        sa.Column("display_name", sa.String(length=64), nullable=False),
        sa.Column("visual_code", sa.String(length=48), nullable=False),
        sa.Column("drop_rate", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("ends_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column(
            "is_default_for_tier", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("tier >= 0 AND tier <= 4", name="case_finish_tier_bounds_0_4"),
        sa.CheckConstraint(
            "drop_rate >= 0.0 AND drop_rate <= 1.0", name="case_finish_drop_rate_range"
        ),
        sa.ForeignKeyConstraint(["tier"], ["case_tiers.tier"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("code"),
    )
    op.create_index(
        "ix_case_finishes_tier_active", "case_finishes", ["tier", "is_active"], unique=False
    )

    # Seed core tiers 0..4 and core 5 finishes so FK constraints work immediately after upgrade
    op.execute(
        """
        INSERT INTO case_tiers (tier, code, display_name, multi_add, multi_times, recycle_multiplier, drop_budget)
        VALUES
            (0, 'standard',  'Standard',    0.0, 1.0,  1.0, 0.9145),
            (1, 'foil',      'Foil',        0.1, 1.0,  1.5, 0.06),
            (2, 'prismatic', 'Prismatique', 0.2, 1.0,  2.5, 0.02),
            (3, 'gold',      'Gold',        0.4, 1.0,  5.0, 0.005),
            (4, 'glitch',    'Glitch',      0.0, 1.5, 10.0, 0.0005)
        ON CONFLICT (tier) DO NOTHING;
        """
    )
    op.execute(
        """
        INSERT INTO case_finishes (code, tier, display_name, visual_code, drop_rate, is_active, is_default_for_tier)
        VALUES
            ('none',           0, 'Standard',    'none',   0.9145, true, true),
            ('holo_foil',      1, 'Foil',        'foil',   0.06,   true, true),
            ('holo_prismatic', 2, 'Prismatique', 'prisma', 0.02,   true, true),
            ('holo_gold',      3, 'Gold',        'gold',   0.005,  true, true),
            ('holo_glitch',    4, 'Glitch',      'glitch', 0.0005, true, true)
        ON CONFLICT (code) DO NOTHING;
        """
    )

    # 8. stickers table extensions (E2-S6: family, rarity, effect_params_json)
    op.add_column("stickers", sa.Column("family", sa.String(length=24), nullable=True))
    op.add_column("stickers", sa.Column("rarity", sa.String(length=24), nullable=True))
    op.add_column(
        "stickers",
        sa.Column("effect_params_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )

    # 9. user_cards table extensions (E2-S6: film_id, case_finish_code, pulled_before_release, locked_in_top5_week, sticker_params_json)
    op.add_column("user_cards", sa.Column("film_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("user_cards", sa.Column("case_finish_code", sa.String(length=48), nullable=True))
    op.add_column(
        "user_cards",
        sa.Column(
            "pulled_before_release", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
    )
    op.add_column(
        "user_cards", sa.Column("locked_in_top5_week", sa.String(length=16), nullable=True)
    )
    op.add_column(
        "user_cards",
        sa.Column(
            "sticker_params_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
    )
    op.create_foreign_key(
        "fk_user_cards_film_id", "user_cards", "films", ["film_id"], ["id"], ondelete="SET NULL"
    )
    op.create_foreign_key(
        "fk_user_cards_case_finish_code",
        "user_cards",
        "case_finishes",
        ["case_finish_code"],
        ["code"],
        ondelete="SET NULL",
    )
    op.create_index("ix_user_cards_film_id", "user_cards", ["film_id"], unique=False)
    op.create_index(
        "ix_user_cards_locked_in_top5_week", "user_cards", ["locked_in_top5_week"], unique=False
    )

    # 10. card_stickers normalized table (E2-S6)
    op.create_table(
        "card_stickers",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_card_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("sticker_code", sa.String(length=48), nullable=False),
        sa.Column("slot_index", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("zone", sa.String(length=32), nullable=False),
        sa.Column("x", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("y", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("rot", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("scale", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("actor_name", sa.String(length=128), nullable=True),
        sa.Column("director_name", sa.String(length=128), nullable=True),
        sa.Column("is_decorative", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.CheckConstraint("slot_index >= 0 AND slot_index <= 9", name="card_sticker_slot_range"),
        sa.ForeignKeyConstraint(["user_card_id"], ["user_cards.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["sticker_code"], ["stickers.code"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_card_id", "sticker_code", name="uq_card_stickers_card_code"),
    )
    op.create_index("ix_card_stickers_card", "card_stickers", ["user_card_id"], unique=False)

    # 11. booster_open_logs (E3-S4)
    op.create_table(
        "booster_open_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("opening_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rng_seed", sa.String(length=64), nullable=False),
        sa.Column("config_version", sa.String(length=64), nullable=False),
        sa.Column(
            "config_snapshot_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("pool_snapshot_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("pity_before_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("pity_after_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("results_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
        sa.ForeignKeyConstraint(["opening_id"], ["booster_openings.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("opening_id", name="uq_booster_open_logs_opening_id"),
    )
    op.create_index(
        "ix_booster_open_logs_opening_id", "booster_open_logs", ["opening_id"], unique=True
    )
    op.create_index(
        "ix_booster_open_logs_user_created",
        "booster_open_logs",
        ["user_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_table("booster_open_logs")
    op.drop_table("card_stickers")

    op.drop_index("ix_user_cards_locked_in_top5_week", table_name="user_cards")
    op.drop_index("ix_user_cards_film_id", table_name="user_cards")
    op.drop_constraint("fk_user_cards_case_finish_code", "user_cards", type_="foreignkey")
    op.drop_constraint("fk_user_cards_film_id", "user_cards", type_="foreignkey")
    op.drop_column("user_cards", "sticker_params_json")
    op.drop_column("user_cards", "locked_in_top5_week")
    op.drop_column("user_cards", "pulled_before_release")
    op.drop_column("user_cards", "case_finish_code")
    op.drop_column("user_cards", "film_id")

    op.drop_column("stickers", "effect_params_json")
    op.drop_column("stickers", "rarity")
    op.drop_column("stickers", "family")

    op.drop_table("case_finishes")
    op.drop_table("case_tiers")
    op.drop_table("shard_ledger")
    op.drop_table("admin_audit_logs")
    op.drop_table("film_career_stats")
    op.drop_table("film_weekly_stats")
    op.drop_table("films")
