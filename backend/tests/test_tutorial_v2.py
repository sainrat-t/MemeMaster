"""Integration & engine tests for Tutorial v2 and First Tape / Day One sticker rules (Manifeste §4.6, §16)."""

from __future__ import annotations

import random

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import HoloVariant, RARITY_RANK, Rarity
from app.services.booster_service import BoosterRngEngine


def test_tutorial_pack_1_engine_composition() -> None:
    engine = BoosterRngEngine(rng=random.Random(123))
    roll = engine.roll_tutorial_pack_1()
    assert roll.is_god_pack is False
    assert [(s.rarity, s.holo_variant) for s in roll.slots] == [
        (Rarity.COMMON.value, HoloVariant.NONE.value),
        (Rarity.COMMON.value, HoloVariant.NONE.value),
        (Rarity.UNCOMMON.value, HoloVariant.NONE.value),
        (Rarity.UNCOMMON.value, HoloVariant.NONE.value),
        (Rarity.RARE.value, HoloVariant.HOLO_FOIL.value),
    ]


def test_tutorial_pack_2_engine_has_guaranteed_epic_no_god_pack() -> None:
    engine = BoosterRngEngine(rng=random.Random(456))
    for _ in range(200):
        roll = engine.roll_tutorial_pack_2()
        assert roll.is_god_pack is False
        assert len(roll.slots) == 5
        assert any(s.rarity == Rarity.EPIC.value for s in roll.slots)
        ranks = [RARITY_RANK[s.rarity] for s in roll.slots]
        assert ranks == sorted(ranks)


@pytest.mark.asyncio
async def test_tutorial_v2_full_flow_first_tape_and_day_one(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    # 1. Guest starts with tutorial_completed=False and 5 bonus boosters
    guest = await client.post("/api/auth/guest")
    assert guest.status_code == 201
    headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}
    assert guest.json()["user"]["tutorial_completed"] is False

    # 2. Eligible tutorial themes endpoint returns themes with >=5 active cards & >=1 Epic
    themes_resp = await client.get("/api/boosters/tutorial-themes")
    assert themes_resp.status_code == 200
    eligible_themes = themes_resp.json()["themes"]
    assert len(eligible_themes) >= 1
    chosen_theme = eligible_themes[0]

    # 3. Sticker drop table exposes collection, rarity, and is_live
    stickers_resp = await client.get("/api/boosters/stickers")
    assert stickers_resp.status_code == 200
    stickers_by_code = {s["code"]: s for s in stickers_resp.json()}
    assert "first_tape" in stickers_by_code
    assert stickers_by_code["rewind"]["collection"] == "permanent"
    assert stickers_by_code["rewind"]["rarity"] == "common"
    assert stickers_by_code["first_comment"]["collection"] == "founder"
    assert stickers_by_code["first_comment"]["rarity"] == "common"

    # 4. Pack 1 (scripted): 2C + 2U + 1R Foil, first_tape ONLY on index 0, no day_one yet
    p1 = await client.post("/api/boosters/open", headers=headers, json={"booster_type": "global", "payment_mode": "bonus"})
    assert p1.status_code == 200
    d1 = p1.json()
    assert d1["is_god_pack"] is False
    assert d1["tutorial_pack_number"] == 1
    c1 = d1["cards"]
    assert [c["current_rarity"] for c in c1] == ["common", "common", "uncommon", "uncommon", "rare"]
    assert c1[4]["holo_variant"] == "holo_foil"
    assert [st["id"] for st in c1[0]["stickers"]] == ["first_tape"]
    assert c1[0]["pulled_at"] is not None
    assert all("day_one" not in [st["id"] for st in c["stickers"]] for c in c1)

    # 5. Pack 2 (thematic bonus during tutorial): chosen archetype, >=1 Epic, no God Pack, no first_tape, no day_one
    p2 = await client.post(
        "/api/boosters/open",
        headers=headers,
        json={"booster_type": f"theme:{chosen_theme}", "payment_mode": "bonus"},
    )
    assert p2.status_code == 200
    d2 = p2.json()
    assert d2["is_god_pack"] is False
    assert d2["tutorial_pack_number"] == 2
    assert d2["remaining_bonus_boosters"] >= 3  # 5 - 2 opened (+1 if lucky Legendary/Mythic achievement)
    c2 = d2["cards"]
    assert all(c["short"]["theme"] == chosen_theme for c in c2)
    assert any(c["current_rarity"] == "epic" for c in c2)
    assert all("first_tape" not in [st["id"] for st in c["stickers"]] for c in c2)
    assert all("day_one" not in [st["id"] for st in c["stickers"]] for c in c2)

    # 6. Complete tutorial -> open 1st post-tutorial pack -> receives day_one on index 0
    comp = await client.post("/api/auth/tutorial/complete", headers=headers)
    assert comp.status_code == 200
    assert comp.json()["tutorial_completed"] is True

    p3 = await client.post("/api/boosters/open", headers=headers, json={"booster_type": "global", "payment_mode": "auto"})
    assert p3.status_code == 200
    d3 = p3.json()
    assert d3["tutorial_pack_number"] is None
    c3 = d3["cards"]
    assert "day_one" in [st["id"] for st in c3[0]["stickers"]]
    assert "first_tape" not in [st["id"] for st in c3[0]["stickers"]]

    # 7. 2nd post-tutorial pack does NOT get day_one again
    p4 = await client.post("/api/boosters/open", headers=headers, json={"booster_type": "global", "payment_mode": "auto"})
    assert p4.status_code == 200
    c4 = p4.json()["cards"]
    assert all("day_one" not in [st["id"] for st in c["stickers"]] for c in c4)


@pytest.mark.asyncio
async def test_founder_skipping_tutorial_before_pack_1_gets_both_first_tape_and_day_one(
    client: AsyncClient,
) -> None:
    guest = await client.post("/api/auth/guest")
    assert guest.status_code == 201
    headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}

    # Skip tutorial before opening any pack
    comp = await client.post("/api/auth/tutorial/complete", headers=headers)
    assert comp.status_code == 200
    assert comp.json()["bonus_boosters"] == 5

    # First pack opened outside tutorial: receives BOTH first_tape and day_one on index 0, and NO random stickers on index 0
    p1 = await client.post("/api/boosters/open", headers=headers, json={"booster_type": "global", "payment_mode": "auto"})
    assert p1.status_code == 200
    d1 = p1.json()
    assert d1["tutorial_pack_number"] is None
    assert d1["remaining_bonus_boosters"] == 4
    first_stickers = {st["id"] for st in d1["cards"][0]["stickers"]}
    assert first_stickers == {"first_tape", "day_one"}
