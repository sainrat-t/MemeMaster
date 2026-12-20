"""
Inventory, Recycling (Standard + Holo + Lost Media x2.5), Concurrent Double-Recycle Protection,
and Dynamic Early Pull Evolution tests.
"""

from __future__ import annotations

import asyncio

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import HoloVariant, Rarity, ShortStatus
from app.models.catalog import ShortCatalog
from app.models.game import UserCard
from app.models.user import User
from app.services.inventory_service import recycle_card_atomic


@pytest.mark.asyncio
async def test_recycle_standard_holo_and_lost_media_cumulation(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    g = await client.post("/api/auth/guest")
    user_id = g.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}

    async with session_factory() as db:
        common_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.COMMON.value)
            )
        ).scalars().first()
        epic_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.EPIC.value)
            )
        ).scalars().first()
        leg_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.LEGENDARY.value)
            )
        ).scalars().first()
        mythic_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.MYTHIC.value)
            )
        ).scalars().first()
        iconic_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.ICONIC.value)
            )
        ).scalars().first()
        assert (
            common_short is not None
            and epic_short is not None
            and leg_short is not None
            and mythic_short is not None
            and iconic_short is not None
        )

        # Mark Epic and Mythic shorts as Lost Media!
        epic_short.status = ShortStatus.LOST_MEDIA.value
        mythic_short.status = ShortStatus.LOST_MEDIA.value

        c_common = UserCard(
            user_id=user_id,
            video_id=common_short.video_id,
            rarity_at_pull=Rarity.COMMON.value,
            holo_variant=HoloVariant.NONE.value,
        )
        c_leg_gold = UserCard(
            user_id=user_id,
            video_id=leg_short.video_id,
            rarity_at_pull=Rarity.LEGENDARY.value,
            holo_variant=HoloVariant.HOLO_GOLD.value,
        )
        c_iconic_glitch = UserCard(
            user_id=user_id,
            video_id=iconic_short.video_id,
            rarity_at_pull=Rarity.ICONIC.value,
            holo_variant=HoloVariant.HOLO_GLITCH.value,
        )
        c_epic_lost = UserCard(
            user_id=user_id,
            video_id=epic_short.video_id,
            rarity_at_pull=Rarity.EPIC.value,
            holo_variant=HoloVariant.NONE.value,
        )
        c_mythic_lost_gold = UserCard(
            user_id=user_id,
            video_id=mythic_short.video_id,
            rarity_at_pull=Rarity.MYTHIC.value,
            holo_variant=HoloVariant.HOLO_GOLD.value,
        )
        db.add_all([c_common, c_leg_gold, c_iconic_glitch, c_epic_lost, c_mythic_lost_gold])
        await db.commit()
        common_id = c_common.id
        leg_gold_id = c_leg_gold.id
        iconic_glitch_id = c_iconic_glitch.id
        epic_lost_id = c_epic_lost.id
        mythic_lost_gold_id = c_mythic_lost_gold.id
        lost_vids = {epic_short.video_id, mythic_short.video_id}

    # 1. Common Standard -> 5 Spools (§10.5)
    r1 = await client.post(f"/api/cards/{common_id}/recycle", headers=headers)
    assert r1.status_code == 200
    assert r1.json()["shards_awarded"] == 5
    assert r1.json()["was_lost_media"] is False

    # 2. Legendary Gold -> 125 * 5.0 = 625 Spools
    r2 = await client.post(f"/api/cards/{leg_gold_id}/recycle", headers=headers)
    assert r2.status_code == 200
    assert r2.json()["shards_awarded"] == 625
    assert r2.json()["was_lost_media"] is False

    # 3. Iconic Glitch -> 1,250 * 10.0 = 12,500 Spools
    r3 = await client.post(f"/api/cards/{iconic_glitch_id}/recycle", headers=headers)
    assert r3.status_code == 200
    assert r3.json()["shards_awarded"] == 12_500
    assert r3.json()["was_lost_media"] is False

    # 4. Epic Standard Lost Media -> 50 * 2.5 = 125 Spools
    r4 = await client.post(f"/api/cards/{epic_lost_id}/recycle", headers=headers)
    assert r4.status_code == 200
    assert r4.json()["shards_awarded"] == 125
    assert r4.json()["was_lost_media"] is True

    # 5. Mythic Gold Lost Media -> 500 * 2.5 * 5.0 = 6,250 Spools
    r5 = await client.post(f"/api/cards/{mythic_lost_gold_id}/recycle", headers=headers)
    assert r5.status_code == 200
    assert r5.json()["shards_awarded"] == 6_250
    assert r5.json()["was_lost_media"] is True
    assert r5.json()["new_shards_balance"] == 5 + 625 + 12_500 + 125 + 6_250

    # 6. Verify Lost Media shorts are NEVER pulled in future boosters
    for _ in range(5):
        b = await client.post("/api/boosters/open", headers=headers)
        assert b.status_code == 200
        assert all(c["video_id"] not in lost_vids for c in b.json()["cards"])


@pytest.mark.asyncio
async def test_concurrent_double_recycle_prevented_by_for_update(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    async with session_factory() as db:
        u = User(is_guest=True, shards_balance=0)
        db.add(u)
        await db.flush()
        rare_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.RARE.value)
            )
        ).scalars().first()
        assert rare_short is not None
        card = UserCard(
            user_id=u.id,
            video_id=rare_short.video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.HOLO_FOIL.value,  # 25 * 1.5 = 37.5 -> 38 Spools
        )
        db.add(card)
        await db.commit()
        uid, cid = u.id, card.id

    async def _recycle_once() -> str:
        async with session_factory() as sess:
            try:
                res = await recycle_card_atomic(sess, user_id=uid, card_id=cid)
                assert res.shards_awarded == 38
                return "ok"
            except Exception:
                return "err"

    results = await asyncio.gather(*[_recycle_once() for _ in range(6)])
    assert results.count("ok") == 1
    assert results.count("err") == 5

    async with session_factory() as verify_db:
        u_after = await verify_db.get(User, uid)
        assert u_after is not None
        assert u_after.shards_balance == 38


@pytest.mark.asyncio
async def test_early_pull_tag_and_collection_stats(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    g = await client.post("/api/auth/guest")
    user_id = g.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}

    async with session_factory() as db:
        short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.COMMON.value)
            )
        ).scalars().first()
        assert short is not None
        card = UserCard(
            user_id=user_id,
            video_id=short.video_id,
            rarity_at_pull=Rarity.COMMON.value,
            holo_variant=HoloVariant.NONE.value,
        )
        db.add(card)
        await db.flush()

        # Simulate weekly cron promoting this Short from Common -> Legendary
        short.view_count = 35_000_000
        short.current_rarity = Rarity.LEGENDARY.value
        await db.commit()

    inv = await client.get("/api/inventory?early_pull_only=true", headers=headers)
    assert inv.status_code == 200
    items = inv.json()
    assert len(items) == 1
    assert items[0]["rarity_at_pull"] == "common"
    assert items[0]["current_rarity"] == "legendary"
    assert items[0]["is_early_pull"] is True

    stats = await client.get("/api/inventory/stats", headers=headers)
    assert stats.status_code == 200
    assert stats.json()["early_pull_count"] == 1
    # Legendary base (600) + Early Pull bonus (100) = 700
    assert stats.json()["collection_score"] == 700


@pytest.mark.asyncio
async def test_inventory_pagination_deterministic_with_identical_pulled_at(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    from datetime import UTC, datetime

    g = await client.post("/api/auth/guest")
    user_id = g.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}
    same_ts = datetime(2026, 12, 19, 12, 0, 0, tzinfo=UTC)

    async with session_factory() as db:
        short = (await db.execute(select(ShortCatalog))).scalars().first()
        assert short is not None
        cards = [
            UserCard(
                user_id=user_id,
                video_id=short.video_id,
                rarity_at_pull=Rarity.COMMON.value,
                holo_variant=HoloVariant.NONE.value,
                pulled_at=same_ts,
            )
            for _ in range(12)
        ]
        db.add_all(cards)
        await db.commit()
        expected_ids = {str(c.id) for c in cards}

    collected: list[str] = []
    for offset in (0, 5, 10, 15):
        r = await client.get(f"/api/inventory?limit=5&offset={offset}", headers=headers)
        assert r.status_code == 200
        collected.extend(item["id"] for item in r.json())

    assert len(collected) == 12
    assert set(collected) == expected_ids
