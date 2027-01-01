"""Fishing (M§22.9): the rod is given once, worms are daily, a catch must fit its depth."""

from __future__ import annotations

import re
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import func, select

from app.core.constants import DEFAULT_GAME_CONFIGS
from app.models.film import ShardLedger
from app.models.fishing import FishingCast, FishingPlayer
from app.models.user import User
from app.services.fishing_service import EXCEPTIONAL, SPECIES


async def _player(client):
    r = (await client.post("/api/auth/guest")).json()
    return {"Authorization": f"Bearer {r['access_token']}"}, uuid.UUID(r["user"]["id"])


async def _cast(client, h):
    r = await client.post("/api/fishing/casts", headers=h)
    assert r.status_code == 200, r.text
    return r.json()["cast_id"]


@pytest.mark.asyncio
async def test_rod_then_daily_worms(client, db_session) -> None:
    h, uid = await _player(client)
    assert (await client.get("/api/fishing", headers=h)).json()["has_rod"] is False
    assert (await client.post("/api/fishing/casts", headers=h)).status_code == 409

    state = (await client.post("/api/fishing/rod", headers=h)).json()
    assert (state["has_rod"], state["baits"]) == (True, 3)
    for _ in range(3):
        await _cast(client, h)
    assert (await client.post("/api/fishing/casts", headers=h)).status_code == 409
    # Redemander la canne ne rend pas de vers
    assert (await client.post("/api/fishing/rod", headers=h)).json()["baits"] == 0

    row = await db_session.get(FishingPlayer, uid)
    row.refilled_on -= timedelta(days=1)
    await db_session.commit()
    assert (await client.get("/api/fishing", headers=h)).json()["baits"] == 3

    # Des vers gagnés en plus ne sont jamais repris le lendemain
    await db_session.refresh(row)
    row.baits, row.refilled_on = 8, row.refilled_on - timedelta(days=1)
    await db_session.commit()
    assert (await client.get("/api/fishing", headers=h)).json()["baits"] == 8


@pytest.mark.asyncio
async def test_catch_once_at_its_depth(client, db_session) -> None:
    h, uid = await _player(client)
    other, _ = await _player(client)
    await client.post("/api/fishing/rod", headers=h)

    async def end(cid, species, depth, headers=h):
        return await client.post(f"/api/fishing/casts/{cid}", json={"species": species, "depth": depth}, headers=headers)

    cid = await _cast(client, h)
    assert (await end(cid, "sardine", 5, other)).status_code == 404
    assert (await end(cid, "coelacanthe", 40)).status_code == 422
    assert (await end(cid, "licorne", 40)).status_code == 422
    assert (await end(cid, "rouget", 19)).status_code == 422
    assert (await end(cid, "sardine", 999)).status_code == 422
    r = (await end(cid, "rouget", 22)).json()
    assert r["is_first"] and 18 <= r["size_cm"] <= 38
    assert (await end(cid, "rouget", 22)).status_code == 409

    # Ligne cassée : la profondeur compte, pas de prise
    assert (await end(await _cast(client, h), None, 87)).json()["size_cm"] is None
    second = (await end(await _cast(client, h), "rouget", 25)).json()
    assert second["is_first"] is False
    assert second["is_record"] is (second["size_cm"] > r["size_cm"])

    # Chaque prise paie une fois, et le registre dit la même chose que le solde
    balance = await db_session.scalar(select(User.shards_balance).where(User.id == uid))
    paid = await db_session.scalar(
        select(func.sum(ShardLedger.delta)).where(ShardLedger.user_id == uid, ShardLedger.motif == "peche")
    )
    assert (r["bobines"], second["bobines"], paid) == (15, 15, 30)
    assert (r["shards_balance"], second["shards_balance"]) == (balance - 15, balance)

    log = (await client.get("/api/fishing/catches", headers=h)).json()
    assert [c["size_cm"] for c in log] == [second["size_cm"], r["size_cm"]]
    assert [c["is_first"] for c in log] == [False, True]
    assert log[0]["is_record"] is second["is_record"]
    assert (await client.get("/api/fishing/catches?species=sardine", headers=h)).json() == []
    assert (await client.get("/api/fishing/catches", headers=other)).json() == []

    state = (await client.get("/api/fishing", headers=h)).json()
    assert state["best_depth"] == 87
    assert state["catches"] == [
        {"species": "rouget", "count": 2, "best_cm": max(r["size_cm"], second["size_cm"])}
    ]


@pytest.mark.asyncio
async def test_exceptional_fish_only_when_drawn(client, db_session) -> None:
    h, _ = await _player(client)
    await client.post("/api/fishing/rod", headers=h)
    cid = await _cast(client, h)
    cast = await db_session.get(FishingCast, uuid.UUID(cid))
    end = {"species": "megalodon", "depth": 270}
    cast.rares = []
    await db_session.commit()
    assert (await client.post(f"/api/fishing/casts/{cid}", json=end, headers=h)).status_code == 422
    cast.rares = ["megalodon"]
    await db_session.commit()
    assert (await client.post(f"/api/fishing/casts/{cid}", json=end, headers=h)).json()["bobines"] == 1000


def test_every_species_has_a_price() -> None:
    assert DEFAULT_GAME_CONFIGS["fishing_prices"].keys() == SPECIES.keys()
    assert EXCEPTIONAL.keys() < SPECIES.keys()


def test_same_species_as_the_app() -> None:
    source = Path(__file__).parents[2] / "app/src/components/peche/poissons.ts"
    if not source.exists():
        pytest.skip("sources de l'app absentes du conteneur")
    found = re.findall(r"id: '(\w+)'.*?niveau: (\d),.*?cm: \[(\d+), (\d+)\]", source.read_text())
    assert {i: (int(e), int(a), int(b)) for i, e, a, b in found} == SPECIES
