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
        leg_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.LEGENDARY.value)
            )
        ).scalars().first()
        assert common_short is not None and leg_short is not None

        # Mark legendary short as Lost Media!
        leg_short.status = ShortStatus.LOST_MEDIA.value

        c_common = UserCard(
            user_id=user_id,
            video_id=common_short.video_id,
            rarity_at_pull=Rarity.COMMON.value,
            holo_variant=HoloVariant.NONE.value,
        )
        c_lost_gold = UserCard(
            user_id=user_id,
            video_id=leg_short.video_id,
            rarity_at_pull=Rarity.LEGENDARY.value,
            holo_variant=HoloVariant.HOLO_GOLD.value,
        )
        db.add_all([c_common, c_lost_gold])
        await db.commit()
        common_id = c_common.id
        lost_gold_id = c_lost_gold.id
        lost_vid = leg_short.video_id

    # 1. Standard Common recycles for 10 Shards
    r1 = await client.post(f"/api/cards/{common_id}/recycle", headers=headers)
    assert r1.status_code == 200
    assert r1.json()["shards_awarded"] == 10
    assert r1.json()["was_lost_media"] is False

    # 2. Lost Media Legendary Gold recycles for 2,500 * 5.0 = 12,500 Shards!
    r2 = await client.post(f"/api/cards/{lost_gold_id}/recycle", headers=headers)
    assert r2.status_code == 200
    assert r2.json()["was_lost_media"] is True
    assert r2.json()["shards_awarded"] == 12_500
    assert r2.json()["new_shards_balance"] == 12_510

    # 3. Verify Lost Media short is NEVER pulled in future boosters
    for _ in range(5):
        b = await client.post("/api/boosters/open", headers=headers)
        assert b.status_code == 200
        assert all(c["video_id"] != lost_vid for c in b.json()["cards"])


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
            holo_variant=HoloVariant.HOLO_FOIL.value,  # 60 * 1.5 = 90 Shards
        )
        db.add(card)
        await db.commit()
        uid, cid = u.id, card.id

    async def _recycle_once() -> str:
        async with session_factory() as sess:
            try:
                res = await recycle_card_atomic(sess, user_id=uid, card_id=cid)
                assert res.shards_awarded == 90
                return "ok"
            except Exception:
                return "err"

    results = await asyncio.gather(*[_recycle_once() for _ in range(6)])
    assert results.count("ok") == 1
    assert results.count("err") == 5

    async with session_factory() as verify_db:
        u_after = await verify_db.get(User, uid)
        assert u_after is not None
        assert u_after.shards_balance == 90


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
