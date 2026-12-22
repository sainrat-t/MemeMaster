"""Stickers v2 (22/12): 23-sticker catalog, Séance Express combo, Circuit Indé first_day_seances, Critic Score removal.

Revision ID: 0019_stickers_v2_and_first_day_seances
Revises: 0018_week_events_hall_notes
Create Date: 2026-12-22
"""

from __future__ import annotations

import json
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0019_stickers_v2_and_first_day_seances"
down_revision: Union[str, None] = "0018_week_events_hall_notes"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add `first_day_seances` column on `films` (leave critic_score columns untouched in DB)
    op.add_column("films", sa.Column("first_day_seances", sa.Integer(), nullable=True))
    op.create_check_constraint(
        "film_first_day_seances_non_negative",
        "films",
        "first_day_seances IS NULL OR first_day_seances >= 0",
    )

    conn = op.get_bind()

    # 2. Upsert the 3 new Uncommon Pari stickers (`seance_privee`, `file_attente`, `ventre_mou`)
    new_stickers = [
        (
            "seance_privee",
            "Séance privée",
            "permanent",
            "pari",
            "uncommon",
            0.004,
            {"kind": "pari_seance_privee", "multi_add": 0.3, "max_pct": 10.0},
        ),
        (
            "file_attente",
            "File d'attente",
            "permanent",
            "pari",
            "uncommon",
            0.0036,
            {"kind": "pari_file_attente", "multi_add": 0.3, "top_n": 3, "min_count": 2},
        ),
        (
            "ventre_mou",
            "Ventre mou",
            "permanent",
            "pari",
            "uncommon",
            0.0032,
            {"kind": "pari_ventre_mou", "multi_add": 0.3, "rank_min": 11, "rank_max": 20},
        ),
    ]
    for code, name, pool_type, family, rarity, drop_rate, effect_params in new_stickers:
        conn.execute(
            sa.text(
                """
                INSERT INTO stickers (
                    code, name, pool_type, family, rarity, drop_rate,
                    effect_params_json, recycle_bonus, is_active, created_at
                )
                VALUES (
                    :code, :name, :pool_type, :family, :rarity, :drop_rate,
                    CAST(:effect_params AS jsonb), 0.0, true, NOW()
                )
                ON CONFLICT (code) DO UPDATE SET
                    name = EXCLUDED.name,
                    pool_type = EXCLUDED.pool_type,
                    family = EXCLUDED.family,
                    rarity = EXCLUDED.rarity,
                    drop_rate = EXCLUDED.drop_rate,
                    effect_params_json = EXCLUDED.effect_params_json,
                    is_active = true
                """
            ),
            {
                "code": code,
                "name": name,
                "pool_type": pool_type,
                "family": family,
                "rarity": rarity,
                "drop_rate": drop_rate,
                "effect_params": json.dumps(effect_params),
            },
        )

    # 3. Convert existing `sceau_critique` stickers to `seance_privee` (zero loss for players)
    conn.execute(
        sa.text(
            """
            UPDATE card_stickers cs
            SET sticker_code = 'seance_privee'
            WHERE cs.sticker_code = 'sceau_critique'
              AND NOT EXISTS (
                  SELECT 1 FROM card_stickers cs2
                  WHERE cs2.user_card_id = cs.user_card_id
                    AND cs2.sticker_code = 'seance_privee'
              )
            """
        )
    )
    conn.execute(
        sa.text(
            """
            DELETE FROM card_stickers
            WHERE sticker_code = 'sceau_critique'
            """
        )
    )
    # Mirror conversion in `user_cards.stickers_json`
    conn.execute(
        sa.text(
            """
            UPDATE user_cards uc
            SET stickers_json = (
                SELECT COALESCE(
                    jsonb_agg(
                        CASE
                            WHEN elem->>'id' = 'sceau_critique'
                            THEN jsonb_set(elem, '{id}', '"seance_privee"'::jsonb)
                            ELSE elem
                        END
                    ),
                    '[]'::jsonb
                )
                FROM jsonb_array_elements(uc.stickers_json) AS elem
            )
            WHERE uc.stickers_json @> '[{"id": "sceau_critique"}]'::jsonb
            """
        )
    )

    # 4. Retire `sceau_critique` (rate = 0, inactive)
    conn.execute(
        sa.text(
            """
            UPDATE stickers
            SET drop_rate = 0.0, is_active = false
            WHERE code = 'sceau_critique'
            """
        )
    )

    # 5. Update modified stickers (`prime_time`, `plaisir_coupable`, `label_art_essai`, `copie_zero`) + Uncommon rates
    sticker_updates = [
        (
            "prime_time",
            "surcharge",
            0.01,
            {"kind": "surcharge_runtime_short", "sub_minutes": 45},
        ),
        (
            "version_us",
            "surcharge",
            0.0046,
            {"kind": "surcharge_country", "country": "US"},
        ),
        (
            "frisson",
            "surcharge",
            0.004,
            {"kind": "surcharge_genre", "genre": "HOR"},
        ),
        (
            "director_cut",
            "surcharge",
            0.0036,
            {"kind": "surcharge_runtime", "add_minutes": 45},
        ),
        (
            "echo",
            "pari",
            0.003,
            {"kind": "pari_echo", "prev_week_chips_pct": 20},
        ),
        (
            "plaisir_coupable",
            "pari",
            0.0034,
            {
                "kind": "pari_guilty_pleasure",
                "multi_add": 0.5,
                "eligible_pull_rarities": ["epic", "legendary", "mythic", "iconic"],
                "max_week": 2,
                "outside_top_rank": 10,
            },
        ),
        (
            "label_art_essai",
            "surcharge",
            0.0012,
            {
                "kind": "surcharge_indie",
                "max_first_day_seances": 500,
                "max_release_copies": 300,
            },
        ),
        (
            "copie_zero",
            "acquis",
            0.0006,
            {"kind": "multi_add", "multi_add": 0.6},
        ),
    ]
    for code, family, drop_rate, effect_params in sticker_updates:
        conn.execute(
            sa.text(
                """
                UPDATE stickers
                SET family = :family,
                    drop_rate = :drop_rate,
                    effect_params_json = CAST(:effect_params AS jsonb)
                WHERE code = :code
                """
            ),
            {
                "code": code,
                "family": family,
                "drop_rate": drop_rate,
                "effect_params": json.dumps(effect_params),
            },
        )

    # 6. Update `game_config` (`combos`) because DB config overrides constants
    row = conn.execute(
        sa.text("SELECT value_json FROM game_config WHERE key = 'combos'")
    ).fetchone()
    if row is not None and isinstance(row[0], dict):
        combos_cfg = dict(row[0])
        combos_cfg["indie_max_first_day_seances"] = int(
            combos_cfg.get("indie_max_first_day_seances", 500)
        )
        combos_cfg["seance_express_max_minutes"] = int(
            combos_cfg.get("seance_express_max_minutes", 480)
        )
        items = dict(combos_cfg.get("items") or {})
        items["seance_express"] = {
            "family": "programme",
            "display_name": "Séance Express",
            "condition": "Durée cumulée ≤ 8 h (480 min)",
            "multi_add": 0.5,
        }
        if isinstance(items.get("circuit_inde"), dict):
            ci = dict(items["circuit_inde"])
            ci["condition"] = "5 films sortis avec moins de 500 séances le premier jour"
            items["circuit_inde"] = ci
        combos_cfg["items"] = items
        conn.execute(
            sa.text(
                """
                UPDATE game_config
                SET value_json = CAST(:val AS jsonb), updated_at = NOW()
                WHERE key = 'combos'
                """
            ),
            {"val": json.dumps(combos_cfg)},
        )


def downgrade() -> None:
    op.drop_constraint("film_first_day_seances_non_negative", "films", type_="check")
    op.drop_column("films", "first_day_seances")
