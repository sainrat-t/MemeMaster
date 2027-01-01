"""« En cabine ! », Émile's rhythm mini-game: headphones, sessions, pay and sanity checks."""

from __future__ import annotations

import re
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import func, select

from app.core.constants import DEFAULT_GAME_CONFIGS
from app.models.cabin import CabinPlayer, CabinSession
from app.models.film import ShardLedger
from app.models.user import User
from app.services import cabin_service as cabin

PERFECT_RUN = {
    "passed": [3] * 7, "perfect": 83, "excellent": 0, "good": 0, "misses": 0, "best_streak": 83, "finished": True,
}


async def _player(client):
    r = (await client.post("/api/auth/guest")).json()
    return {"Authorization": f"Bearer {r['access_token']}"}, uuid.UUID(r["user"]["id"])


async def _play(client, db, h, seconds, *, machine=2, **end):
    r = await client.post("/api/cabin/sessions", json={"machine": machine}, headers=h)
    assert r.status_code == 200, r.text
    sid = r.json()["session_id"]
    row = await db.get(CabinSession, uuid.UUID(sid))
    row.started_at -= timedelta(seconds=seconds)
    await db.commit()
    r = await client.post(f"/api/cabin/sessions/{sid}", json={**PERFECT_RUN, **end}, headers=h)
    assert r.status_code == 200, r.text
    return sid, r.json()


@pytest.mark.asyncio
async def test_headphones_sessions_and_pay(client, db_session) -> None:
    h, uid = await _player(client)
    state = (await client.get("/api/cabin", headers=h)).json()
    assert (state["has_headphones"], state["sessions"], state["daily_sessions"]) == (False, 3, 3)

    # No headphones, no session; asking for them twice changes nothing
    assert (await client.post("/api/cabin/sessions", json={"machine": 1}, headers=h)).status_code == 409
    for _ in range(2):
        state = (await client.post("/api/cabin/headphones", headers=h)).json()
        assert (state["has_headphones"], state["sessions"]) == (True, 3)
    assert (await client.post("/api/cabin/sessions", json={"machine": 6}, headers=h)).status_code == 422

    # A jam keeps what was earned: 3 × 2 + 1 × 2, and no finale even if the app claims one
    jam = {"passed": [3, 1, 0, 0, 0, 0, 0], "perfect": 8, "excellent": 2, "good": 1, "misses": 5, "best_streak": 9}
    sid, res = await _play(client, db_session, h, 60, **jam)
    assert (res["finished"], res["level"], res["bobines"], res["precision"]) == (False, 2, 8, 61)
    assert (res["is_record"], res["machine_sessions"]) == (False, 1)
    assert (await client.post(f"/api/cabin/sessions/{sid}", json=PERFECT_RUN, headers=h)).status_code == 409

    # The machine changes nothing but its own count
    _, res = await _play(client, db_session, h, 110, machine=2)
    assert (res["finished"], res["level"], res["bobines"], res["precision"]) == (True, 7, 117, 100)
    assert (res["is_record"], res["machine_sessions"]) == (True, 2)
    _, res = await _play(client, db_session, h, 110, machine=5)
    assert (res["bobines"], res["machine_sessions"], res["is_record"]) == (117, 1, False)
    assert (await client.post("/api/cabin/sessions", json={"machine": 1}, headers=h)).status_code == 409

    paid = await db_session.scalar(
        select(func.sum(ShardLedger.delta)).where(ShardLedger.user_id == uid, ShardLedger.motif == "cabine")
    )
    balance = await db_session.scalar(select(User.shards_balance).where(User.id == uid))
    assert (paid, res["shards_balance"]) == (8 + 117 + 117, balance)

    row = await db_session.get(CabinPlayer, uid)
    row.refilled_on -= timedelta(days=1)
    await db_session.commit()
    assert (await client.get("/api/cabin", headers=h)).json()["sessions"] == 3


@pytest.mark.asyncio
async def test_a_result_must_fit_in_the_time_played(client, db_session) -> None:
    h, _ = await _player(client)
    await client.post("/api/cabin/headphones", headers=h)
    # A perfect run claimed after 20 seconds: only the first level was playable
    _, res = await _play(client, db_session, h, 20)
    assert (res["finished"], res["level"], res["bobines"]) == (False, 1, 6)
    # The credits can't roll with exchanges missing and no miss to explain them
    _, res = await _play(client, db_session, h, 110, passed=[3, 3, 3, 0, 0, 0, 0])
    assert (res["finished"], res["bobines"]) == (False, 21)


@pytest.mark.asyncio
async def test_logbook_history_and_ranking(client, db_session) -> None:
    h, uid = await _player(client)
    empty = (await client.get("/api/cabin/logbook", headers=h)).json()
    assert (empty["best"], empty["my_rank"], empty["recent"], empty["favourite"]) == (None, None, [], None)

    await client.post("/api/cabin/headphones", headers=h)
    jam = {"passed": [3, 1, 0, 0, 0, 0, 0], "perfect": 8, "excellent": 2, "good": 1, "misses": 5, "best_streak": 9}
    await _play(client, db_session, h, 110, machine=2)
    await _play(client, db_session, h, 60, machine=4, **jam, finished=False)
    await _play(client, db_session, h, 60, machine=4, **jam, finished=False)

    other, _ = await _player(client)
    await client.post("/api/cabin/headphones", headers=other)
    # Same pay for the exchanges, but notes a little off: a smaller finale
    await _play(client, db_session, other, 110, machine=1, perfect=60, excellent=23)

    book = (await client.get("/api/cabin/logbook", headers=h)).json()
    assert [(s["machine"], s["finished"], s["jammed"], s["bobines"]) for s in book["recent"]] == [
        (4, False, True, 8), (4, False, True, 8), (2, True, False, 117),
    ]
    assert (book["best"]["bobines"], book["best"]["level"], book["best"]["precision"]) == (117, 7, 100)
    assert (book["total_sessions"], book["best_streak"]) == (3, 83)
    assert book["favourite"] == {"machine": 4, "sessions": 2}
    mine = next(e for e in book["hall_of_fame"] if e["is_me"])
    assert (mine["rank"], mine["bobines"], mine["sessions_played"]) == (book["my_rank"], 117, 3)
    theirs = (await client.get("/api/cabin/logbook", headers=other)).json()
    assert theirs["my_rank"] > book["my_rank"]
    assert [e["rank"] for e in theirs["hall_of_fame"]] == sorted(e["rank"] for e in theirs["hall_of_fame"])


def test_cabin_rules_match_app() -> None:
    conf = DEFAULT_GAME_CONFIGS["cabin_pay"]
    assert len(conf["per_exchange"]) == cabin.LEVELS == len(cabin.TEMPOS)
    # 50 bars in the app, less the closing one
    assert 100 < cabin.seconds_to_reach(7, 3) < 104
    source = Path(__file__).parents[2] / "app/src/components/cabine/regles.ts"
    if not source.exists():
        pytest.skip("sources de l'app absentes du conteneur")
    text = source.read_text()

    def number(name: str) -> int:
        return int(re.search(rf"{name} = (\d+);", text).group(1))

    pay = re.search(r"PAIE_DEFAUT: readonly number\[\] = \[([^\]]+)\]", text).group(1)
    assert [int(v) for v in pay.split(",")] == conf["per_exchange"]
    assert number("PRIME_DEFAUT") == conf["finale"]
    assert number("ERREURS_MAX") == cabin.MAX_MISSES
    assert number("ECHANGES_PAR_NIVEAU") == cabin.EXCHANGES_PER_LEVEL
    assert tuple(int(v) for v in re.findall(r"bpm: (\d+)", text)) == cabin.TEMPOS
    weights = re.search(r"POIDS: [^=]+= \{ perfect: ([\d.]+), excellent: ([\d.]+), good: ([\d.]+), miss: ([\d.]+)", text)
    assert [float(v) for v in weights.groups()] == list(cabin.WEIGHTS.values())
