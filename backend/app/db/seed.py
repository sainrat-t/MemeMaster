"""Idempotent seed script for MemeMasters configuration, cosmetics, quests, achievements, and demo catalog (Manifeste aligned)."""

import argparse
import asyncio
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    AUTHORIZED_TAGS,
    ChannelStatus,
    DEFAULT_CASE_FINISHES,
    DEFAULT_CASE_TIERS,
    DEFAULT_COSMETICS,
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKER_EFFECT_PARAMS,
    DEFAULT_STICKERS,
    DEFAULT_THEMES,
    FilmStatus,
    OBSOLETE_SHORTS_ACHIEVEMENT_CODES,
    QuestActionType,
    QuestFrequency,
    RARITY_ORDER,
    STICKER_METADATA_BY_CODE,
    ShortStatus,
    compute_rarity_for_views,
)
from app.db.session import AsyncSessionLocal
from app.models.catalog import (
    CuratedChannel,
    ShortCatalog,
    SpecialEdition,
    SpecialEditionShort,
    StickerDefinition,
)
from app.models.cine_club import MonthlyEvent
from app.models.config import GameConfig, ThemeDefinition
from app.models.film import CaseFinish, CaseTier, Film, FilmCareerStat, FilmWeeklyStat
from app.models.game import Achievement, Quest, UserAchievement
from app.models.social import CosmeticItem

# Quêtes actives (daily_recycle_2_cards désactivée : §17 pas de quête qui pousse à détruire)
DEFAULT_QUESTS: list[dict] = [
    {
        "code": "daily_open_1_booster",
        "title": "Premier pack du jour",
        "description": "Ouvre 1 pack aujourd'hui",
        "frequency": QuestFrequency.DAILY.value,
        "action_type": QuestActionType.OPEN_BOOSTER.value,
        "action_param": None,
        "target": 1,
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "daily_open_2_boosters",
        "title": "Ouverture du jour",
        "description": "Ouvre 2 packs aujourd'hui",
        "frequency": QuestFrequency.DAILY.value,
        "action_type": QuestActionType.OPEN_BOOSTER.value,
        "action_param": None,
        "target": 2,
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "weekly_open_10_boosters",
        "title": "Collectionneur de la semaine",
        "description": "Ouvre 10 packs cette semaine",
        "frequency": QuestFrequency.WEEKLY.value,
        "action_type": QuestActionType.OPEN_BOOSTER.value,
        "action_param": None,
        "target": 10,
        "reward_shards": 150,
        "reward_boosters": 1,
    },
    {
        "code": "weekly_complete_trade",
        "title": "Échange équitable",
        "description": "Finalise 1 échange 1v1 cette semaine",
        "frequency": QuestFrequency.WEEKLY.value,
        "action_type": QuestActionType.COMPLETE_TRADE.value,
        "action_param": None,
        "target": 1,
        "reward_shards": 120,
        "reward_boosters": 1,
    },
]

# Succès cinéma conservés (retrait complet Shorts / Archivist / Lost Media)
DEFAULT_ACHIEVEMENTS: list[dict] = [
    {
        "code": "first_booster",
        "title": "Premier pack",
        "description": "Ouvre ton tout premier pack sur FilmIsland",
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "first_god_pack",
        "title": "God Pack !",
        "description": "Ouvre un mythique God Pack",
        "reward_shards": 500,
        "reward_boosters": 2,
    },
    {
        "code": "first_legendary",
        "title": "Tête d'affiche",
        "description": "Tire ta première cassette Legendary",
        "reward_shards": 200,
        "reward_boosters": 1,
    },
    {
        "code": "first_mythic",
        "title": "Phénomène en salle",
        "description": "Tire ta première cassette Mythic",
        "reward_shards": 300,
        "reward_boosters": 1,
    },
    {
        "code": "first_iconic",
        "title": "Monument du cinéma",
        "description": "Tire ta première cassette Iconic",
        "reward_shards": 500,
        "reward_boosters": 2,
    },
    {
        "code": "first_holo",
        "title": "Boîtier collector",
        "description": "Tire ton premier boîtier spécial (Foil ou supérieur)",
        "reward_shards": 100,
        "reward_boosters": 0,
    },
    {
        "code": "first_early_pull",
        "title": "Avant-première",
        "description": "Possède une cassette montée au-dessus de sa rareté de tirage",
        "reward_shards": 150,
        "reward_boosters": 1,
    },
    {
        "code": "first_trade",
        "title": "Échangeur",
        "description": "Finalise ton premier échange 1v1",
        "reward_shards": 100,
        "reward_boosters": 1,
    },
]

CONFIG_DESCRIPTIONS: dict[str, str] = {
    "weekly_metric": "Phase 1 (entrees, M§2.5) vs Phase 2 (seances, M§9.1) scoring tiers and Top 20 bonus",
    "combos": "Manifeste §9.3 — 10 Top 5 combos across 4 families (1 max/family, 2 surcharges max/combo)",
    "schedule_and_rules": "Lock schedule (Sun 20h00), Tape Report publish mode, momentDuJour (17h/22h), rarity upgrades & dead-slot rules",
    "config_meta": "Auto-incremented config version metadata for scoring & playtest auditability",
    "pool_rules": "Pool size target (40-60), wave quotas (M§3.2), auto-archive & runtime thresholds",
    "booster_probabilities": "Manifeste §3.4 & §6 standard 7-rarity, God Pack, novelty slot, headliner weights & pool edge cases",
    "pity_thresholds": "Manifeste §3.4 personal pity guarantees (30/80/200/500)",
    "walkout_thresholds": "Manifeste §7 Walkout trigger (cassette shell rarity only, Legendary+)",
    "holo_probabilities": "Manifeste §4.1-4.2 independent case finish drop rates across all rarities",
    "rarity_thresholds": "Legacy view thresholds (kept for compatibility)",
    "economy": "Manifeste §6.1 & §13 Bobines cadence (4h/cap 3, gratuits avant bonus), pack pricing, recycling",
    "workshop": "Manifeste §13.4 — L'Atelier d'Émile : les 7 raretés, films dans les packs, barème fixe, sans limite quotidienne",
    "social_limits": "Anti-abuse caps and rewards for trades, votes, submissions, and referrals",
    "feature_flags": "Configurable game switches (first watch reward, etc.)",
    "box_sets": "Box Sets test switches (pinned_slot_enabled) and milestone Spool rewards",
    "box_office_hebdo": "Manifeste §11.2 — Weekly Box-Office percentiles (1/5/15/50 %), auto-renewed exclusion, zero snowball",
    "cine_club": "Manifeste §11.3 — Ciné-Clubs (2–20 members, open mid-season join, 1v1 duels 3/1/0, 1 % draw, Le Projectionniste)",
}


async def seed_core_config(session: AsyncSession) -> None:
    for theme_data in DEFAULT_THEMES:
        existing = await session.get(ThemeDefinition, theme_data["code"])
        if existing is None:
            session.add(ThemeDefinition(**theme_data))
        elif existing.code == "irl" and existing.display_name == "IRL Skills & DIY":
            existing.display_name = theme_data["display_name"]
            existing.description = theme_data["description"]

    for key, value in DEFAULT_GAME_CONFIGS.items():
        existing = await session.get(GameConfig, key)
        if existing is None:
            session.add(
                GameConfig(
                    key=key,
                    value_json=value,
                    description=CONFIG_DESCRIPTIONS.get(key, ""),
                )
            )
        elif key == "walkout_thresholds" and isinstance(existing.value_json, dict):
            # Manifeste §7 (07/12/2026): prune deprecated case/sticker walkout thresholds
            if any(k in existing.value_json for k in ("min_case_tier", "min_bonus_stickers", "min_bonus_sticker_rarity")):
                existing.value_json = {"min_rarity": str(existing.value_json.get("min_rarity") or "legendary")}
                existing.description = CONFIG_DESCRIPTIONS.get(key, existing.description)
        elif key == "booster_probabilities" and isinstance(existing.value_json, dict):
            # Manifeste §5.1 & §6.1 (22/12): prune deprecated guaranteed bonus sticker per pack
            if "guaranteed_stickers_per_pack" in existing.value_json:
                merged = dict(existing.value_json)
                merged.pop("guaranteed_stickers_per_pack", None)
                existing.value_json = merged
        elif key == "economy" and isinstance(existing.value_json, dict):
            merged = dict(existing.value_json)
            changed = False
            for sub_key in (
                "archived_recycle_multiplier",
                "craft_daily_limit",
                "craft_cost_multiplier",
                "craft_allowed_rarities",
                "craft_allowed_film_statuses",
            ):
                if sub_key not in merged and sub_key in value:
                    merged[sub_key] = value[sub_key]
                    changed = True
            if changed:
                existing.value_json = merged
        elif key == "social_limits" and isinstance(existing.value_json, dict):
            merged = dict(existing.value_json)
            changed = False
            for sub_key in ("referral_referrer_shards", "referral_referee_shards"):
                if sub_key not in merged and sub_key in value:
                    merged[sub_key] = value[sub_key]
                    changed = True
            if changed:
                existing.value_json = merged
        elif key == "schedule_and_rules" and isinstance(existing.value_json, dict):
            merged = dict(existing.value_json)
            if "lock_target_mode" not in merged and "lock_target_mode" in value:
                merged["lock_target_mode"] = value["lock_target_mode"]
                existing.value_json = merged
        elif key == "cine_club" and isinstance(existing.value_json, dict):
            merged = dict(existing.value_json)
            if "allow_mid_season_join" not in merged and "allow_mid_season_join" in value:
                merged["allow_mid_season_join"] = value["allow_mid_season_join"]
                existing.value_json = merged
        elif key == "combos" and isinstance(existing.value_json, dict):
            merged = dict(existing.value_json)
            changed = False
            for sub_key in ("indie_max_first_day_seances", "seance_express_max_minutes"):
                if sub_key not in merged and sub_key in value:
                    merged[sub_key] = value[sub_key]
                    changed = True
            items = dict(merged.get("items") or {})
            if "seance_express" not in items and "seance_express" in (value.get("items") or {}):
                items["seance_express"] = dict(value["items"]["seance_express"])
                merged["items"] = items
                changed = True
            if (
                isinstance(items.get("circuit_inde"), dict)
                and "300 copies" in str(items["circuit_inde"].get("condition") or "")
            ):
                ci = dict(items["circuit_inde"])
                ci["condition"] = value["items"]["circuit_inde"]["condition"]
                items["circuit_inde"] = ci
                merged["items"] = items
                changed = True
            if changed:
                existing.value_json = merged
        elif key == "feature_flags" and isinstance(existing.value_json, dict):
            merged = dict(existing.value_json)
            if "daily_quests_enabled" not in merged and "daily_quests_enabled" in value:
                merged["daily_quests_enabled"] = value["daily_quests_enabled"]
                existing.value_json = merged

    for cos in DEFAULT_COSMETICS:
        existing = await session.get(CosmeticItem, cos["code"])
        if existing is None:
            session.add(CosmeticItem(**cos))
        else:
            existing.name = cos["name"]
            existing.description = cos["description"]

    for tier_data in DEFAULT_CASE_TIERS:
        existing_tier = await session.get(CaseTier, tier_data["tier"])
        if existing_tier is None:
            session.add(CaseTier(**tier_data))

    await session.flush()

    for finish_data in DEFAULT_CASE_FINISHES:
        existing_finish = await session.get(CaseFinish, finish_data["code"])
        if existing_finish is None:
            session.add(CaseFinish(**finish_data))

    active_sticker_codes = {s["code"] for s in DEFAULT_STICKERS}
    for sticker_data in DEFAULT_STICKERS:
        meta = STICKER_METADATA_BY_CODE.get(sticker_data["code"], {})
        effect_params = DEFAULT_STICKER_EFFECT_PARAMS.get(sticker_data["code"], {})
        existing = await session.get(StickerDefinition, sticker_data["code"])
        if existing is None:
            session.add(
                StickerDefinition(
                    **sticker_data,
                    family=meta.get("family"),
                    rarity=meta.get("rarity"),
                    effect_params_json=effect_params,
                )
            )
        else:
            existing.name = sticker_data["name"]
            existing.pool_type = sticker_data["pool_type"]
            existing.drop_rate = sticker_data["drop_rate"]
            existing.condition_code = sticker_data["condition_code"]
            existing.starts_at = sticker_data["starts_at"]
            existing.ends_at = sticker_data["ends_at"]
            existing.recycle_bonus = sticker_data["recycle_bonus"]
            existing.is_active = sticker_data["is_active"]
            existing.family = meta.get("family") or existing.family
            existing.rarity = meta.get("rarity") or existing.rarity
            cur_params = existing.effect_params_json if isinstance(existing.effect_params_json, dict) else None
            if (
                cur_params is None
                or cur_params.get("kind") != effect_params.get("kind")
                or (
                    sticker_data["code"] == "plaisir_coupable"
                    and "max_critic_score" in cur_params
                )
                or (
                    sticker_data["code"] == "label_art_essai"
                    and "max_first_day_seances" not in cur_params
                )
            ):
                existing.effect_params_json = effect_params

    # Deactivate any legacy Shorts / Founder / retired sticker rows instead of deleting them (brief §6)
    all_stickers = (await session.execute(select(StickerDefinition))).scalars().all()
    for row in all_stickers:
        if row.code not in active_sticker_codes:
            if row.is_active:
                row.is_active = False
            if row.code == "sceau_critique" and float(row.drop_rate or 0.0) != 0.0:
                row.drop_rate = 0.0

    active_quest_codes = {q["code"] for q in DEFAULT_QUESTS}
    for quest_data in DEFAULT_QUESTS:
        result = await session.execute(select(Quest).where(Quest.code == quest_data["code"]))
        existing_q = result.scalar_one_or_none()
        if existing_q is None:
            session.add(Quest(**quest_data, is_active=True))
        else:
            existing_q.title = quest_data["title"]
            existing_q.description = quest_data["description"]
            existing_q.frequency = quest_data["frequency"]
            existing_q.action_type = quest_data["action_type"]
            existing_q.action_param = quest_data["action_param"]
            existing_q.target = quest_data["target"]
            existing_q.reward_shards = quest_data["reward_shards"]
            existing_q.reward_boosters = quest_data["reward_boosters"]
            existing_q.is_active = True

    # Deactivate obsolete Shorts / archetype quests instead of deleting history rows
    all_quests = (await session.execute(select(Quest))).scalars().all()
    for q_row in all_quests:
        if q_row.code not in active_quest_codes and q_row.is_active:
            q_row.is_active = False

    for ach_data in DEFAULT_ACHIEVEMENTS:
        existing = await session.get(Achievement, ach_data["code"])
        if existing is None:
            session.add(Achievement(**ach_data))
        else:
            existing.title = ach_data["title"]
            existing.description = ach_data["description"]
            existing.reward_shards = ach_data["reward_shards"]
            existing.reward_boosters = ach_data["reward_boosters"]

    # Remove unreferenced obsolete Shorts/Lost Media achievements cleanly
    for obs_code in OBSOLETE_SHORTS_ACHIEVEMENT_CODES:
        obs_ach = await session.get(Achievement, obs_code)
        if obs_ach is not None:
            has_ref = (
                await session.execute(
                    select(UserAchievement.user_id)
                    .where(UserAchievement.achievement_code == obs_code)
                    .limit(1)
                )
            ).scalar_one_or_none()
            if has_ref is None:
                await session.delete(obs_ach)

    # Note: Monthly seasonal events (MonthlyEvent) are intentionally NOT auto-seeded in prod;
    # Thibaut creates and activates them manually from /admin/pool post-playtest.

    await session.commit()


async def seed_demo_catalog(session: AsyncSession, per_theme_per_rarity: int = 4) -> int:
    """Populate a deterministic local demo catalog across all 9 official themes and all 7 rarities."""
    rarity_views = {
        "common": 180_000,
        "uncommon": 1_100_000,
        "rare": 4_500_000,
        "epic": 14_000_000,
        "legendary": 42_000_000,
        "mythic": 110_000_000,
        "iconic": 260_000_000,
    }
    now = datetime.now(timezone.utc)
    created = 0

    # Ensure the POC flagship playable Short is always present in Humor/Rare!
    flagship_id = "RhDK9qe1TWs"
    if await session.get(ShortCatalog, flagship_id) is None:
        session.add(
            ShortCatalog(
                video_id=flagship_id,
                channel_id=None,
                channel_title="@SidequestTre",
                raw_title="MJ WE GOTTA GO #shorts #pov",
                clean_title="MJ WE GOTTA GO",
                theme="humor",
                tag="#pov",
                status=ShortStatus.ACTIVE.value,
                current_rarity="rare",
                view_count=6_950_037,
                like_count=812_400,
                comment_count=14_200,
                engagement_rate=0.1169,
                duration_sec=41,
                published_at=now - timedelta(days=90),
                ai_quality_score=9.4,
                ai_verdict_json={"is_valid_original": True, "theme": "humor", "quality_score": 9.4},
            )
        )
        created += 1

    for theme_idx, theme_data in enumerate(DEFAULT_THEMES):
        theme_code = theme_data["code"]
        channel_id = f"UCDEMO{theme_idx:02d}{theme_code.upper():<10}"[:24].replace(" ", "X")
        uploads_id = "UU" + channel_id[2:]
        channel_title = f"Demo {theme_data['display_name']} Creator"

        if await session.get(CuratedChannel, channel_id) is None:
            session.add(
                CuratedChannel(
                    channel_id=channel_id,
                    uploads_playlist_id=uploads_id,
                    title=channel_title,
                    default_theme=theme_code,
                    status=ChannelStatus.WHITELISTED.value,
                    notes="Local demo creator channel",
                )
            )

        for r_idx, rarity in enumerate(RARITY_ORDER):
            base_views = rarity_views[rarity.value]
            for i in range(per_theme_per_rarity):
                video_id = f"DM{theme_idx}{r_idx}{i:07d}"[:11]
                if await session.get(ShortCatalog, video_id) is not None:
                    continue
                views = base_views + i * 25_000
                likes = int(views * 0.065)
                comments = max(120, int(views * 0.0012))
                tag = AUTHORIZED_TAGS[(theme_idx + r_idx + i) % len(AUTHORIZED_TAGS)]
                session.add(
                    ShortCatalog(
                        video_id=video_id,
                        channel_id=channel_id,
                        channel_title=channel_title,
                        raw_title=f"{theme_data['display_name']} Original Moment #{i + 1} ({rarity.value}) #shorts",
                        clean_title=f"{theme_data['display_name']} Tape #{i + 1} ({rarity.value.title()})",
                        theme=theme_code,
                        tag=tag,
                        status=ShortStatus.ACTIVE.value,
                        current_rarity=compute_rarity_for_views(views),
                        view_count=views,
                        like_count=likes,
                        comment_count=comments,
                        engagement_rate=round(likes / views, 4),
                        duration_sec=28 + (i * 7) % 30,
                        published_at=now - timedelta(days=30 + i * 5),
                        ai_quality_score=8.5,
                        ai_verdict_json={
                            "is_valid_original": True,
                            "clean_title": f"{theme_data['display_name']} Tape #{i + 1}",
                            "theme": theme_code,
                            "quality_score": 8.5,
                            "rejection_reason": None,
                        },
                    )
                )
                created += 1

    # Ensure a live demo numbered event exists so /event/founders-tape-vol1 works out of the box
    ev_res = await session.execute(select(SpecialEdition).where(SpecialEdition.slug == "founders-tape-vol1"))
    if ev_res.scalar_one_or_none() is None:
        ed = SpecialEdition(
            slug="founders-tape-vol1",
            name="Founders Tape Vol. 1",
            sponsor_name="MemeMasters Originals",
            max_supply=500,
            minted_count=0,
            starts_at=now - timedelta(days=1),
            ends_at=now + timedelta(days=14),
            is_active=True,
        )
        session.add(ed)
        await session.flush()
        session.add(SpecialEditionShort(edition_id=ed.id, video_id=flagship_id))

    await session.commit()
    return created


TEST_FILMS_PATH = Path(__file__).resolve().parent / "test_films.json"

_FILM_GENRE_TO_THEME: dict[str, str] = {
    "COM": "humor",
    "SFI": "science",
    "ACT": "sports",
    "AVE": "sports",
    "ANI": "animals",
    "FAM": "animals",
    "MUS": "music",
    "DOC": "irl",
    "DRA": "culture",
    "HIS": "culture",
    "POL": "culture",
    "THR": "gaming",
    "HOR": "gaming",
    "FAN": "gaming",
    "WES": "culture",
}

# Balanced rarity/gameplay presets across all 20 verified test films:
# 5 Common, 4 Uncommon, 3 Rare, 3 Epic, 2 Legendary, 2 Mythic, 1 Iconic = 20 active films.
_FILM_POOL_PRESETS: list[dict] = [
    {"rarity": "iconic",    "copies": 840, "week": 1, "screenings": 18420, "rank": 1,    "film_status": "IN_THEATERS"},
    {"rarity": "mythic",    "copies": 790, "week": 3, "screenings": 14950, "rank": 2,    "film_status": "IN_THEATERS"},
    {"rarity": "common",    "copies": 142, "week": 2, "screenings": 2480,  "rank": 16,   "film_status": "IN_THEATERS"},
    {"rarity": "uncommon",  "copies": 410, "week": 0, "screenings": 0,     "rank": None, "film_status": "UPCOMING",  "release_date": "2026-12-09"},
    {"rarity": "legendary", "copies": 685, "week": 4, "screenings": 11240, "rank": 3,    "film_status": "IN_THEATERS"},
    {"rarity": "epic",      "copies": 215, "week": 5, "screenings": 6420,  "rank": 7,    "film_status": "IN_THEATERS"},
    {"rarity": "uncommon",  "copies": 96,  "week": 3, "screenings": 1450,  "rank": 19,   "film_status": "IN_THEATERS"},
    {"rarity": "epic",      "copies": 615, "week": 2, "screenings": 10680, "rank": 4,    "film_status": "IN_THEATERS"},
    {"rarity": "common",    "copies": 175, "week": 3, "screenings": 1960,  "rank": 18,   "film_status": "IN_THEATERS"},
    {"rarity": "rare",      "copies": 128, "week": 4, "screenings": 3120,  "rank": 12,   "film_status": "IN_THEATERS"},
    {"rarity": "legendary", "copies": 590, "week": 1, "screenings": 12890, "rank": 2,    "film_status": "IN_THEATERS"},
    {"rarity": "mythic",    "copies": 520, "week": 6, "screenings": 9420,  "rank": 5,    "film_status": "IN_THEATERS"},
    {"rarity": "common",    "copies": 320, "week": 2, "screenings": 3840,  "rank": 14,   "film_status": "IN_THEATERS"},
    {"rarity": "rare",      "copies": 480, "week": 0, "screenings": 0,     "rank": None, "film_status": "UPCOMING",  "release_date": "2027-01-14"},
    {"rarity": "uncommon",  "copies": 240, "week": 3, "screenings": 2890,  "rank": 15,   "film_status": "IN_THEATERS"},
    {"rarity": "epic",      "copies": 720, "week": 1, "screenings": 15100, "rank": 1,    "film_status": "IN_THEATERS"},
    {"rarity": "rare",      "copies": 545, "week": 2, "screenings": 8740,  "rank": 6,    "film_status": "IN_THEATERS"},
    {"rarity": "common",    "copies": 165, "week": 4, "screenings": 1850,  "rank": 20,   "film_status": "IN_THEATERS"},
    {"rarity": "common",    "copies": 510, "week": 5, "screenings": 7920,  "rank": 8,    "film_status": "IN_THEATERS"},
    {"rarity": "uncommon",  "copies": 295, "week": 2, "screenings": 3420,  "rank": 13,   "film_status": "IN_THEATERS"},
]

_RARITY_DEMO_VIEWS: dict[str, int] = {
    "common": 220_000,
    "uncommon": 1_200_000,
    "rare": 4_800_000,
    "epic": 14_500_000,
    "legendary": 45_000_000,
    "mythic": 115_000_000,
    "iconic": 265_000_000,
}


async def seed_test_films_pool(session: AsyncSession, *, wipe_shorts: bool = True) -> int:
    """Wipe all legacy Shorts from the pool and seed ONLY the 20 verified real test films."""
    if not TEST_FILMS_PATH.exists():
        raise FileNotFoundError(f"Missing film dataset: {TEST_FILMS_PATH}")

    films: list[dict] = json.loads(TEST_FILMS_PATH.read_text(encoding="utf-8"))

    if wipe_shorts:
        # Remove all Short-referencing user/catalog tables cleanly (dev/test DB reset approved)
        for tbl in (
            "trade_history",
            "trade_offers",
            "showcase_slots",
            "card_change_events",
            "box_set_user_progress",
            "box_set_tracks",
            "box_sets",
            "special_edition_shorts",
            "special_editions",
            "hall_of_fame_events",
            "user_cards",
            "booster_openings",
            "short_submissions",
            "submission_votes",
            "user_lost_media_archive",
            "shorts_catalog",
            "curated_channels",
            "curation_batches",
        ):
            exists = (
                await session.execute(
                    text("SELECT to_regclass(:tname)"), {"tname": f"public.{tbl}"}
                )
            ).scalar()
            if exists is not None:
                await session.execute(text(f'TRUNCATE TABLE "{tbl}" RESTART IDENTITY CASCADE'))
        await session.flush()

    now = datetime.now(timezone.utc)
    inserted = 0
    for idx, film in enumerate(films):
        preset = _FILM_POOL_PRESETS[idx % len(_FILM_POOL_PRESETS)]
        rarity = preset["rarity"]
        genres = film.get("genres") or ["DRA"]
        g0 = genres[0] if genres else "DRA"
        theme_code = _FILM_GENRE_TO_THEME.get(g0, "culture")
        tmdb_id = film.get("tmdb_id")
        video_id = f"film_{tmdb_id or film['id']}"
        runtime_min = int(film.get("runtime_minutes") or 105)
        director = (film.get("director") or "").strip() or "Inconnu"
        directors = [d.strip() for d in director.split("·") if d.strip()]
        release_date_str = preset.get("release_date") or film.get("release_date") or f"{film.get('release_year', 2026)}-01-01"
        try:
            pub_dt = datetime.fromisoformat(f"{release_date_str[:10]}T12:00:00+00:00")
        except ValueError:
            pub_dt = now - timedelta(days=14)

        views = _RARITY_DEMO_VIEWS.get(rarity, 250_000) + idx * 10_000
        likes = int(views * 0.08)

        film_payload = {
            "tmdb_id": tmdb_id,
            "wikidata_id": film.get("wikidata_id"),
            "youtube_trailer_id": film.get("youtube_trailer_id"),
            "trailer_youtube_key": film.get("youtube_trailer_id"),
            "poster_path": film.get("poster_url"),
            "poster_url": film.get("poster_url"),
            "origin_country": film.get("origin_country") or ["FR"],
            "original_language": film.get("original_language") or "fr",
            "certification_fr": film.get("certification_fr"),
            "genres": genres,
            "cast": film.get("cast") or [],
            "director": director,
            "directors": directors,
            "runtime_minutes": runtime_min,
            "release_year": film.get("release_year") or 2026,
            "release_copies": preset["copies"],
            "week_number": preset["week"],
            "last_week_screenings": preset["screenings"],
            "last_week_rank": preset["rank"],
            "film_status": preset["film_status"],
            "release_date": release_date_str,
            "new_release_date": preset.get("new_release_date"),
            "last_showing_date": None,
        }

        existing = await session.get(ShortCatalog, video_id)
        if existing is None:
            session.add(
                ShortCatalog(
                    video_id=video_id,
                    channel_id=None,
                    channel_title=director,
                    raw_title=film["title"],
                    clean_title=film["title"],
                    theme=theme_code,
                    tag=f"#{g0.lower()}",
                    status=ShortStatus.ACTIVE.value,
                    current_rarity=rarity,
                    view_count=views,
                    like_count=likes,
                    comment_count=max(200, int(views * 0.002)),
                    engagement_rate=0.08,
                    duration_sec=runtime_min * 60,
                    published_at=pub_dt,
                    catalog_number=idx + 1,
                    ai_quality_score=9.2,
                    ai_verdict_json={"is_valid_original": True, "film": film_payload},
                )
            )
            inserted += 1

    await session.commit()
    return inserted


async def main(with_demo: bool = False, films_only: bool = False) -> None:
    from app.services.box_set_service import seed_box_set_from_json

    async with AsyncSessionLocal() as session:
        await seed_core_config(session)
        print("[seed] Core config, themes, cosmetics, quests, and achievements ensured.")
        if films_only:
            count = await seed_test_films_pool(session, wipe_shorts=True)
            print(f"[seed] Wiped all legacy Shorts and seeded {count} real films into the active pool.")
            return
        if with_demo:
            count = await seed_demo_catalog(session)
            print(f"[seed] Demo Shorts catalog ensured ({count} newly added).")
        seeded_box = await seed_box_set_from_json(session)
        if seeded_box is not None:
            await session.commit()
            print(f"[seed] Box set '{seeded_box.slug}' published/ensured.")
        else:
            await session.commit()
            print("[seed] Box set #01 skipped (validation did not pass on this catalog).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed MemeMasters database")
    parser.add_argument("--demo", action="store_true", help="Also seed local demo Shorts catalog")
    parser.add_argument(
        "--films-only",
        action="store_true",
        help="Wipe all legacy Shorts and keep ONLY the 20 verified real films in the pool",
    )
    args = parser.parse_args()
    asyncio.run(main(with_demo=args.demo, films_only=args.films_only))
