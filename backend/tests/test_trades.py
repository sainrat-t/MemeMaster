"""1v1 Direct Trades tests: OAuth gate, equal-rarity anti-alt-farming, card locking, atomic swap & daily cap."""

from __future__ import annotations

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import HoloVariant, Rarity
from app.models.catalog import ShortCatalog
from app.models.game import UserCard


async def _create_oauth_user(client: AsyncClient, sub: str) -> tuple[str, dict[str, str]]:
    client.cookies.clear()
    resp = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": sub, "mock_email": f"{sub}@example.com"},
    )
    assert resp.status_code == 200
    data = resp.json()
    client.cookies.clear()
    return data["user"]["id"], {"Authorization": f"Bearer {data['access_token']}"}


@pytest.mark.asyncio
async def test_trade_1v1_full_lifecycle_and_equal_rarity_enforcement(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    # 1. Guest is forbidden from trading
    guest = await client.post("/api/auth/guest")
    g_headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}
    b_resp = await client.post("/api/boosters/open", headers=g_headers)
    g_card_id = b_resp.json()["cards"][0]["id"]
    denied = await client.post(
        "/api/trades", json={"initiator_card_id": g_card_id}, headers=g_headers
    )
    assert denied.status_code == 403

    # 2. Two OAuth users A and B
    user_a_id, headers_a = await _create_oauth_user(client, "trader-a")
    user_b_id, headers_b = await _create_oauth_user(client, "trader-b")

    async with session_factory() as db:
        rares = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.RARE.value)
            )
        ).scalars().all()
        common = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.COMMON.value)
            )
        ).scalars().first()
        assert len(rares) >= 2 and common is not None

        card_a = UserCard(
            user_id=user_a_id,
            video_id=rares[0].video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.HOLO_FOIL.value,
        )
        card_b_common = UserCard(
            user_id=user_b_id,
            video_id=common.video_id,
            rarity_at_pull=Rarity.COMMON.value,
            holo_variant=HoloVariant.NONE.value,
        )
        card_b_rare = UserCard(
            user_id=user_b_id,
            video_id=rares[1].video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.NONE.value,
        )
        db.add_all([card_a, card_b_common, card_b_rare])
        await db.commit()
        cid_a, cid_b_common, cid_b_rare = card_a.id, card_b_common.id, card_b_rare.id

    # 3. User A creates trade offer -> locks card A
    create_resp = await client.post(
        "/api/trades",
        json={"initiator_card_id": str(cid_a)},
        headers=headers_a,
    )
    assert create_resp.status_code == 201
    share_code = create_resp.json()["share_code"]
    assert create_resp.json()["required_rarity"] == "rare"

    # Locked card A cannot be recycled while in an active trade
    recycle_locked = await client.post(f"/api/cards/{cid_a}/recycle", headers=headers_a)
    assert recycle_locked.status_code == 409

    # 4. User B tries to offer a Common for A's Rare -> MUST BE REJECTED (anti-alt-farming)
    bad_prop = await client.post(
        f"/api/trades/{share_code}/propose",
        json={"recipient_card_id": str(cid_b_common)},
        headers=headers_b,
    )
    assert bad_prop.status_code == 400

    # 5. User B offers a Rare -> trade enters pending_confirm
    good_prop = await client.post(
        f"/api/trades/{share_code}/propose",
        json={"recipient_card_id": str(cid_b_rare)},
        headers=headers_b,
    )
    assert good_prop.status_code == 200
    assert good_prop.json()["status"] == "pending_confirm"

    # Recipient cannot accept on initiator's behalf
    wrong_accept = await client.post(f"/api/trades/{share_code}/accept", headers=headers_b)
    assert wrong_accept.status_code == 403

    # 6. Initiator A accepts -> atomic ownership swap!
    acc_resp = await client.post(f"/api/trades/{share_code}/accept", headers=headers_a)
    assert acc_resp.status_code == 200
    assert acc_resp.json()["status"] == "completed"

    # B was away: the tape waits at the counter until collected
    assert (await client.post(f"/api/trades/{share_code}/collect", headers=headers_b)).status_code == 200

    # Verify ownership swapped cleanly & locks cleared
    async with session_factory() as db:
        refreshed_a = await db.get(UserCard, cid_a)
        refreshed_b = await db.get(UserCard, cid_b_rare)
        assert refreshed_a is not None and refreshed_b is not None
        assert str(refreshed_a.user_id) == user_b_id
        assert str(refreshed_b.user_id) == user_a_id
        assert refreshed_a.locked_by_trade_id is None
        assert refreshed_b.locked_by_trade_id is None


@pytest.mark.asyncio
async def test_trade_cancel_unlocks_cards(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    user_a_id, headers_a = await _create_oauth_user(client, "canceller-a")
    async with session_factory() as db:
        s = (await db.execute(select(ShortCatalog))).scalars().first()
        assert s is not None
        card = UserCard(
            user_id=user_a_id,
            video_id=s.video_id,
            rarity_at_pull=s.current_rarity,
            holo_variant=HoloVariant.NONE.value,
        )
        db.add(card)
        await db.commit()
        cid = card.id

    t = await client.post("/api/trades", json={"initiator_card_id": str(cid)}, headers=headers_a)
    code = t.json()["share_code"]

    c = await client.post(f"/api/trades/{code}/cancel", headers=headers_a)
    assert c.status_code == 200
    assert c.json()["status"] == "cancelled"

    # Now card can be recycled again
    rec = await client.post(f"/api/cards/{cid}/recycle", headers=headers_a)
    assert rec.status_code == 200
