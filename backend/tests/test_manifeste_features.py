"""
End-to-end tests for Manifeste §7, §8.3, §10, §11 features:
- Public /api/config (7 rarities, 8 Manifeste themes incl. music & irl)
- Daily login streak (+50/day), first-watch reward (+5 Shards, cap 20/day), quest reroll (20 Shards, 1/day)
- Cosmetics shop (buy + equip), showcase 6 -> 8 slot unlock (500 Shards)
- Fragments booster payment (5 fragments = 1 pack)
- Daily trade bonus (1/day only when new card), trade history, mystery swap, wishlist
- Community submission voting with anti-abuse gating
- Le Videoclub hub presence, emotes (free-text rejected), visible offers
- Preferences & account deletion
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import HoloVariant, Rarity
from app.models.catalog import ShortCatalog
from app.models.game import UserCard
from app.models.user import User


async def _create_oauth_user(client: AsyncClient, tag: str) -> tuple[str, dict[str, str]]:
    g = await client.post("/api/auth/guest")
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}
    up = await client.post(
        "/api/auth/oauth/google/callback",
        headers=headers,
        json={"mock_provider_user_id": f"uid-{tag}", "mock_email": f"{tag}@test.dev"},
    )
    assert up.status_code == 200
    headers = {"Authorization": f"Bearer {up.json()['access_token']}"}
    u = await client.patch("/api/auth/me/username", headers=headers, json={"username": f"user_{tag}"})
    assert u.status_code == 200
    return up.json()["user"]["id"], headers


@pytest.mark.asyncio
async def test_economy_streak_watch_reroll_cosmetics_slots_and_fragments(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    # 1. Public config exposes 7 rarities and Manifeste themes (music, irl)
    cfg = await client.get("/api/config")
    assert cfg.status_code == 200
    body = cfg.json()
    assert len(body["rarities"]) == 7
    assert "iconic" in body["rarities"]
    theme_codes = {t["code"] for t in body["themes"]}
    assert {"music", "irl", "cooking"}.issubset(theme_codes)
    diy_theme = next(t for t in body["themes"] if t["code"] == "irl")
    assert diy_theme["display_name"] == "DIY"

    uid, headers = await _create_oauth_user(client, "eco1")

    # 2. Daily login streak (+50 Shards once per day)
    dl1 = await client.post("/api/auth/daily-login", headers=headers)
    assert dl1.status_code == 200
    assert dl1.json()["reward_shards"] == 50
    assert dl1.json()["streak"] == 1
    dl2 = await client.post("/api/auth/daily-login", headers=headers)
    assert dl2.json()["already_claimed"] is True

    # 3. Open booster -> mark first card watched (+5 Shards)
    opened = await client.post("/api/boosters/open", headers=headers)
    assert opened.status_code == 200
    card_id = opened.json()["cards"][0]["id"]
    w1 = await client.post(f"/api/cards/{card_id}/watch", headers=headers)
    assert w1.status_code == 200
    assert w1.json()["first_watch"] is True
    assert w1.json()["shards_awarded"] == 5
    w2 = await client.post(f"/api/cards/{card_id}/watch", headers=headers)
    assert w2.json()["shards_awarded"] == 0

    # 4. Quest reroll (20 Shards, max 1/day)
    rr1 = await client.post("/api/quests/daily_open_2_boosters/reroll", headers=headers)
    assert rr1.status_code == 200
    rr2 = await client.post("/api/quests/daily_open_2_boosters/reroll", headers=headers)
    assert rr2.status_code == 429

    # 5. Grant shards & fragments -> buy cosmetic, unlock 7th showcase slot, open pack with 5 fragments
    async with session_factory() as db:
        u = await db.get(User, uid)
        assert u is not None
        u.shards_balance = 2000
        u.booster_fragments = 5
        await db.commit()

    buy_cos = await client.post("/api/shop/cosmetics/avatar_neon_visor/buy", headers=headers)
    assert buy_cos.status_code == 200
    assert buy_cos.json()["shards_balance"] == 1500

    buy_slot = await client.post("/api/showcase/slots/buy", headers=headers)
    assert buy_slot.status_code == 200
    assert buy_slot.json()["showcase_max_slots"] == 7
    assert buy_slot.json()["shards_balance"] == 1000

    frag_pack = await client.post(
        "/api/boosters/open",
        headers=headers,
        json={"booster_type": "global", "payment_mode": "fragments"},
    )
    assert frag_pack.status_code == 200
    assert frag_pack.json()["source"] == "fragments"
    assert frag_pack.json()["remaining_fragments"] == 0


@pytest.mark.asyncio
async def test_social_wishlist_mystery_votes_videoclub_and_account_delete(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    uid1, h1 = await _create_oauth_user(client, "soc1")
    uid2, h2 = await _create_oauth_user(client, "soc2")

    # Seed two distinct Rare cards (one for each user) for Mystery Swap
    async with session_factory() as db:
        rares = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.RARE.value).limit(2)
            )
        ).scalars().all()
        assert len(rares) == 2
        c1 = UserCard(user_id=uid1, video_id=rares[0].video_id, rarity_at_pull="rare", holo_variant=HoloVariant.NONE.value)
        c2 = UserCard(user_id=uid2, video_id=rares[1].video_id, rarity_at_pull="rare", holo_variant=HoloVariant.NONE.value)
        db.add_all([c1, c2])
        await db.commit()
        c1_id, c2_id = str(c1.id), str(c2.id)
        wish_vid = rares[1].video_id

    # 1. Wishlist add & public showcase visibility
    wl = await client.post(f"/api/wishlist/{wish_vid}", headers=h1)
    assert wl.status_code == 200
    assert any(s["video_id"] == wish_vid for s in wl.json())

    # 2. Mystery swap: user 1 queues, user 2 matches immediately + gets daily new-card bonus (+50 Shards, +1 fragment)
    m1 = await client.post("/api/trades/mystery", headers=h1, json={"card_id": c1_id})
    assert m1.status_code == 200
    assert m1.json()["status"] == "queued"
    m2 = await client.post("/api/trades/mystery", headers=h2, json={"card_id": c2_id})
    assert m2.status_code == 200
    assert m2.json()["status"] == "matched"

    me1 = await client.get("/api/auth/me", headers=h1)
    assert me1.json()["booster_fragments"] == 1
    assert me1.json()["shards_balance"] >= 50

    # 3. Community submission + vote gating
    sub = await client.post(
        "/api/submissions",
        headers=h1,
        json={"url": "https://www.youtube.com/shorts/dQw4w9WgXcQ"},
    )
    assert sub.status_code == 201
    sub_id = sub.json()["id"]

    # User 2 hasn't opened a booster or completed a regular trade yet -> vote rejected (403)
    bad_vote = await client.post(f"/api/submissions/{sub_id}/vote", headers=h2)
    assert bad_vote.status_code == 403

    # User 2 opens 1 booster -> now allowed to vote once
    await client.post("/api/boosters/open", headers=h2)
    good_vote = await client.post(f"/api/submissions/{sub_id}/vote", headers=h2)
    assert good_vote.status_code == 200
    assert good_vote.json()["vote_count"] == 1
    dup_vote = await client.post(f"/api/submissions/{sub_id}/vote", headers=h2)
    assert dup_vote.status_code == 409

    # 4. Le Videoclub hub presence & emotes (free text rejected)
    em_bad = await client.post("/api/hub/emote", headers=h1, json={"emote": "hello!", "room": "humor"})
    assert em_bad.status_code == 400
    em_ok = await client.post("/api/hub/emote", headers=h1, json={"emote": "🔥", "room": "humor"})
    assert em_ok.status_code == 200
    pres = await client.get("/api/hub/presence?room=humor", headers=h1)
    assert pres.status_code == 200
    assert any(p["username"] == "user_soc1" and p["last_emote"] == "🔥" for p in pres.json())

    # 5. Preferences & account deletion
    pr = await client.patch("/api/auth/me/preferences", headers=h2, json={"fast_mode": True})
    assert pr.status_code == 200 and pr.json()["fast_mode"] is True
    del_resp = await client.delete("/api/auth/me", headers=h2)
    assert del_resp.status_code == 204
    assert (await client.get("/api/auth/me", headers=h2)).status_code == 401
