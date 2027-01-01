"""Postal sorting mini-game (La Poste / Floyd) and FloydBook trophies for fishing & postal."""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from sqlalchemy import func, select

from app.core.constants import DEFAULT_GAME_CONFIGS
from app.models.film import ShardLedger
from app.models.fishing import FishingCast
from app.models.postal import PostalPlayer, PostalShift
from app.models.user import User
from app.services.postal_service import LEVEL_THRESHOLDS, bobines_for_count, level_for_count


async def _player(client):
    r = (await client.post("/api/auth/guest")).json()
    return {"Authorization": f"Bearer {r['access_token']}"}, uuid.UUID(r["user"]["id"])


async def _start(client, h):
    r = await client.post("/api/postal/shifts", headers=h)
    assert r.status_code == 200, r.text
    return r.json()["shift_id"]


@pytest.mark.asyncio
async def test_daily_shifts_and_payouts(client, db_session) -> None:
    h, uid = await _player(client)
    state0 = (await client.get("/api/postal", headers=h)).json()
    assert (state0["shifts"], state0["daily_shifts"], state0["best_sorted"]) == (3, 3, 0)

    # Sans le tampon de Floyd, pas de tournée ; le redemander ne change rien
    assert state0["has_stamp"] is False
    assert (await client.post("/api/postal/shifts", headers=h)).status_code == 409
    for _ in range(2):
        state0 = (await client.post("/api/postal/stamp", headers=h)).json()
        assert (state0["has_stamp"], state0["shifts"]) == (True, 3)

    sid1 = await _start(client, h)
    # Recule started_at de 20s pour que 12 colis soit dans la borne de plausibilité
    s1 = await db_session.get(PostalShift, uuid.UUID(sid1))
    s1.started_at -= timedelta(seconds=20)
    await db_session.commit()

    res1 = (
        await client.post(
            f"/api/postal/shifts/{sid1}",
            json={"sorted_count": 12, "errors_count": 1, "best_combo": 7},
            headers=h,
        )
    ).json()
    assert (res1["sorted_count"], res1["level"], res1["bobines"], res1["is_record"]) == (12, 3, 14, True)
    # Terminer deux fois la même tournée échoue
    assert (
        await client.post(f"/api/postal/shifts/{sid1}", json={"sorted_count": 12}, headers=h)
    ).status_code == 409

    # Deux autres tournées consomment le quota du jour
    sid2 = await _start(client, h)
    await _start(client, h)
    assert (await client.post("/api/postal/shifts", headers=h)).status_code == 409

    s2 = await db_session.get(PostalShift, uuid.UUID(sid2))
    s2.started_at -= timedelta(seconds=10)
    await db_session.commit()
    res2 = (
        await client.post(
            f"/api/postal/shifts/{sid2}",
            json={"sorted_count": 5, "errors_count": 2, "best_combo": 4},
            headers=h,
        )
    ).json()
    assert (res2["level"], res2["bobines"], res2["is_record"]) == (2, 5, False)

    paid = await db_session.scalar(
        select(func.sum(ShardLedger.delta)).where(ShardLedger.user_id == uid, ShardLedger.motif == "poste")
    )
    balance = await db_session.scalar(select(User.shards_balance).where(User.id == uid))
    assert paid == 19
    assert res2["shards_balance"] == balance

    # Recharge le lendemain
    row = await db_session.get(PostalPlayer, uid)
    row.refilled_on -= timedelta(days=1)
    await db_session.commit()
    state1 = (await client.get("/api/postal", headers=h)).json()
    assert state1["shifts"] == 3
    assert (state1["best_sorted"], state1["best_level"]) == (12, 3)
    assert state1["total_sorted"] == 17
    assert state1["my_rank"] == 1
    assert state1["hall_of_fame"][0]["is_me"] is True


@pytest.mark.asyncio
async def test_floydbook_trophies_for_fishing_and_postal(client, db_session) -> None:
    h, uid = await _player(client)
    now = datetime.now(timezone.utc)
    # 3 espèces distinctes -> Pêcheur bronze (3, 10, 16)
    for i, sp in enumerate(("sardine", "rouget", "coffre")):
        db_session.add(
            FishingCast(
                id=uuid.uuid4(),
                user_id=uid,
                cast_at=now - timedelta(minutes=10 - i),
                ended_at=now - timedelta(minutes=9 - i),
                depth=40,
                species=sp,
                size_cm=20,
                bobines=10,
            )
        )
    # 18 colis triés -> Postier bronze (15, 100, 300)
    db_session.add(
        PostalShift(
            id=uuid.uuid4(),
            user_id=uid,
            started_at=now - timedelta(minutes=5),
            ended_at=now - timedelta(minutes=4),
            sorted_count=18,
            errors_count=1,
            best_combo=9,
            tier=4,
            bobines=60,
        )
    )
    await db_session.commit()

    fb = (await client.get("/api/floydbook/me", headers=h)).json()
    trophies = {t["family"]: t for t in fb["trophies"]}
    assert trophies["pecheur"]["tier"] == "bronze"
    assert trophies["pecheur"]["count"] == 3
    assert trophies["postier"]["tier"] == "bronze"
    assert trophies["postier"]["count"] == 18


def test_postal_levels_and_pay_match_app() -> None:
    pay = DEFAULT_GAME_CONFIGS["postal_pay"]["per_parcel"]
    assert len(pay) == len(LEVEL_THRESHOLDS)
    assert [level_for_count(n) for n in (0, 4, 5, 39, 40, 80)] == [1, 1, 2, 6, 7, 7]
    # 10 colis à 1, puis 2 à 2
    assert [bobines_for_count(n, pay) for n in (0, 5, 12)] == [0, 5, 14]
    source = Path(__file__).parents[2] / "app/src/components/poste/regles.ts"
    if not source.exists():
        pytest.skip("sources de l'app absentes du conteneur")
    text = source.read_text()
    for name, expected in (("SEUILS", list(LEVEL_THRESHOLDS)), ("PAIE_DEFAUT", pay)):
        m = re.search(name + r": readonly number\[\] = \[([^\]]+)\]", text)
        assert m is not None
        assert [int(v.strip()) for v in m.group(1).split(",")] == expected
