"""Idempotent seed script for MemeMasters configuration, cosmetics, quests, achievements, and demo catalog (Manifeste aligned)."""

import argparse
import asyncio
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    AUTHORIZED_TAGS,
    ChannelStatus,
    DEFAULT_COSMETICS,
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKERS,
    DEFAULT_THEMES,
    QuestActionType,
    QuestFrequency,
    RARITY_ORDER,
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
from app.models.config import GameConfig, ThemeDefinition
from app.models.game import Achievement, Quest
from app.models.social import CosmeticItem

DEFAULT_QUESTS: list[dict] = [
    {
        "code": "daily_open_2_boosters",
        "title": "Pack Ripper",
        "description": "Open 2 boosters today",
        "frequency": QuestFrequency.DAILY.value,
        "action_type": QuestActionType.OPEN_BOOSTER.value,
        "action_param": None,
        "target": 2,
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "daily_pull_gaming",
        "title": "Gamer Pull",
        "description": "Pull 1 Gaming card today",
        "frequency": QuestFrequency.DAILY.value,
        "action_type": QuestActionType.PULL_THEME.value,
        "action_param": "gaming",
        "target": 1,
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "daily_recycle_2_cards",
        "title": "Shard Alchemist",
        "description": "Recycle 2 cards today",
        "frequency": QuestFrequency.DAILY.value,
        "action_type": QuestActionType.RECYCLE_CARD.value,
        "action_param": None,
        "target": 2,
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "weekly_open_10_boosters",
        "title": "Weekly Collector",
        "description": "Open 10 boosters this week",
        "frequency": QuestFrequency.WEEKLY.value,
        "action_type": QuestActionType.OPEN_BOOSTER.value,
        "action_param": None,
        "target": 10,
        "reward_shards": 150,
        "reward_boosters": 1,
    },
    {
        "code": "weekly_complete_trade",
        "title": "Fair Exchange",
        "description": "Complete 1 player-to-player trade this week",
        "frequency": QuestFrequency.WEEKLY.value,
        "action_type": QuestActionType.COMPLETE_TRADE.value,
        "action_param": None,
        "target": 1,
        "reward_shards": 120,
        "reward_boosters": 1,
    },
    {
        "code": "weekly_submit_short",
        "title": "Talent Scout",
        "description": "Submit 1 YouTube Short for curation this week",
        "frequency": QuestFrequency.WEEKLY.value,
        "action_type": QuestActionType.SUBMIT_SHORT.value,
        "action_param": None,
        "target": 1,
        "reward_shards": 100,
        "reward_boosters": 0,
    },
]

DEFAULT_ACHIEVEMENTS: list[dict] = [
    {
        "code": "first_booster",
        "title": "First Rip",
        "description": "Open your very first MemeMasters booster",
        "reward_shards": 50,
        "reward_boosters": 0,
    },
    {
        "code": "first_god_pack",
        "title": "Touched by the Algorithm",
        "description": "Open a mythical God Pack (unlocks Éclat aura)",
        "reward_shards": 500,
        "reward_boosters": 2,
    },
    {
        "code": "first_legendary",
        "title": "Internet Legend",
        "description": "Pull your first Legendary card",
        "reward_shards": 200,
        "reward_boosters": 1,
    },
    {
        "code": "first_mythic",
        "title": "Cross-Platform Phenomenon",
        "description": "Pull your first Mythic card",
        "reward_shards": 300,
        "reward_boosters": 1,
    },
    {
        "code": "first_iconic",
        "title": "Internet Monument",
        "description": "Pull your first Iconic card (unlocks Icône aura)",
        "reward_shards": 500,
        "reward_boosters": 2,
    },
    {
        "code": "first_holo",
        "title": "Shiny Hunter",
        "description": "Pull your first Holographic case finish",
        "reward_shards": 100,
        "reward_boosters": 0,
    },
    {
        "code": "first_early_pull",
        "title": "Before It Was Viral",
        "description": "Own a card that evolved above its pull rarity (Early Pull)",
        "reward_shards": 150,
        "reward_boosters": 1,
    },
    {
        "code": "first_trade",
        "title": "Deal Maker",
        "description": "Complete your first 1v1 trade",
        "reward_shards": 100,
        "reward_boosters": 1,
    },
    {
        "code": "validated_scout",
        "title": "Discoverer",
        "description": "Have a submitted Short approved into the official catalog",
        "reward_shards": 100,
        "reward_boosters": 1,
    },
    # Manifeste §19.3: Archivist badge tiers (1, 10, 25 distinct Lost Media owned; 0 Spools for now)
    {
        "code": "archivist_1",
        "title": "Archivist I",
        "description": "Own 1 erased tape (Lost Media)",
        "reward_shards": 0,
        "reward_boosters": 0,
    },
    {
        "code": "archivist_10",
        "title": "Archivist II",
        "description": "Own 10 distinct erased tapes (Lost Media)",
        "reward_shards": 0,
        "reward_boosters": 0,
    },
    {
        "code": "archivist_25",
        "title": "Archivist III",
        "description": "Own 25 distinct erased tapes (Lost Media)",
        "reward_shards": 0,
        "reward_boosters": 0,
    },
]

CONFIG_DESCRIPTIONS: dict[str, str] = {
    "booster_probabilities": "Manifeste §3.3-3.4 standard 7-rarity & God Pack compositions",
    "pity_thresholds": "Manifeste §3.5 personal pity guarantees (30/80/200/500)",
    "holo_probabilities": "Manifeste §4.2 per-rarity case finish rates including Glitch",
    "rarity_thresholds": "View thresholds mapping Shorts to Common -> Iconic",
    "economy": "Manifeste §10 Shards sources, sinks, recycling, fragments, showcase slots",
    "social_limits": "Anti-abuse caps and rewards for trades, votes, submissions, and referrals",
    "feature_flags": "Configurable game switches (first watch reward, etc.)",
    "box_sets": "Box Sets test switches (pinned_slot_enabled) and milestone Spool rewards",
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

    for cos in DEFAULT_COSMETICS:
        existing = await session.get(CosmeticItem, cos["code"])
        if existing is None:
            session.add(CosmeticItem(**cos))

    for sticker_data in DEFAULT_STICKERS:
        existing = await session.get(StickerDefinition, sticker_data["code"])
        if existing is None:
            session.add(StickerDefinition(**sticker_data))
        elif (
            existing.pool_type == "permanent"
            and abs(float(existing.drop_rate) - 0.015) < 1e-9
            and sticker_data["drop_rate"] != 0.015
        ):
            # Upgrade legacy uniform 1.5% placeholder rows to official 20-sticker weighted rates
            existing.drop_rate = sticker_data["drop_rate"]
            existing.name = sticker_data["name"]
        elif (
            existing.code == "day_one"
            and existing.starts_at is None
            and not existing.is_active
            and sticker_data.get("is_active")
        ):
            # Activate legacy placeholder day_one row on the Founder launch window
            existing.starts_at = sticker_data["starts_at"]
            existing.ends_at = sticker_data["ends_at"]
            existing.is_active = True
        elif (
            existing.code == "god_pull"
            and abs(float(existing.drop_rate)) < 1e-9
            and float(sticker_data["drop_rate"]) > 0.0
        ):
            # Upgrade legacy god_pull row (0.0) to extra-case drop rate (15%) inside God Packs
            existing.drop_rate = sticker_data["drop_rate"]

    for quest_data in DEFAULT_QUESTS:
        result = await session.execute(select(Quest).where(Quest.code == quest_data["code"]))
        if result.scalar_one_or_none() is None:
            session.add(Quest(**quest_data))

    for ach_data in DEFAULT_ACHIEVEMENTS:
        existing = await session.get(Achievement, ach_data["code"])
        if existing is None:
            session.add(Achievement(**ach_data))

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


async def main(with_demo: bool = False) -> None:
    from app.services.box_set_service import seed_box_set_from_json

    async with AsyncSessionLocal() as session:
        await seed_core_config(session)
        print("[seed] Core config, themes, cosmetics, quests, and achievements ensured.")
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
    args = parser.parse_args()
    asyncio.run(main(with_demo=args.demo))
