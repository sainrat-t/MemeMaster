"""Ciné-Club board (M§11.3, 22/12): colours, post-its, scores without running total, leaving."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

import pytest
from sqlalchemy import func, select

from app.models.cine_club import CineClubBoardNote, CineClubPaper
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.user import User
from app.services import club_board_service as board
from app.services.cine_club_service import lock_cine_clubs_for_week

pytestmark = pytest.mark.asyncio


async def _player(client, db, handle):
    r = (await client.post("/api/auth/guest")).json()
    user = await db.get(User, uuid.UUID(r["user"]["id"]))
    user.username, user.is_guest = handle, False
    await db.commit()
    return {"Authorization": f"Bearer {r['access_token']}"}, user


async def _club(client, *headers, name="Les Projos"):
    c = (await client.post("/api/cine-club", json={"name": name}, headers=headers[0])).json()
    for h in headers[1:]:
        assert (await client.post("/api/cine-club/join", json={"invite_code": c["invite_code"]}, headers=h)).status_code == 200
    return c["club_id"], c["invite_code"]


async def _pin(client, cid, h, text="Salut", x=400, y=300):
    return await client.post(f"/api/cine-club/{cid}/board", json={"x": x, "y": y, "message": text}, headers=h)


async def _read(client, cid, h):
    r = await client.get(f"/api/cine-club/{cid}/board", headers=h)
    assert r.status_code == 200, r.text
    return r.json()


async def test_one_colour_per_member_kept_for_life(client, db_session) -> None:
    players = [await _player(client, db_session, f"p{i}") for i in range(20)]
    hs = [h for h, _ in players]
    cid, code = await _club(client, *hs)
    papers = {m["user_id"]: m["paper"] for m in (await _read(client, cid, hs[0]))["members"]}
    assert sorted(papers.values()) == list(range(20))
    mine = papers[str(players[3][1].id)]

    assert (await client.post(f"/api/cine-club/{cid}/leave", headers=hs[3])).status_code == 204
    assert (await client.get(f"/api/cine-club/{cid}/board", headers=hs[3])).status_code == 403
    await client.post("/api/cine-club/join", json={"invite_code": code}, headers=hs[3])
    back = {m["user_id"]: m["paper"] for m in (await _read(client, cid, hs[3]))["members"]}
    assert back[str(players[3][1].id)] == mine


async def test_colour_taken_meanwhile_is_replaced(client, db_session) -> None:
    ha, a = await _player(client, db_session, "alice")
    hb, b = await _player(client, db_session, "bob")
    cid, code = await _club(client, ha, hb)
    await _read(client, cid, ha)
    await client.post(f"/api/cine-club/{cid}/leave", headers=hb)
    rows = {p.user_id: p for p in (await db_session.execute(select(CineClubPaper))).scalars()}
    rows[b.id].paper = rows[a.id].paper
    await db_session.commit()
    await client.post("/api/cine-club/join", json={"invite_code": code}, headers=hb)
    got = [m["paper"] for m in (await _read(client, cid, hb))["members"]]
    assert len(set(got)) == 2


async def test_pin_read_and_remove(client, db_session) -> None:
    ha, _ = await _player(client, db_session, "alice")
    hb, _ = await _player(client, db_session, "bob")
    ho, _ = await _player(client, db_session, "outsider")
    cid, _code = await _club(client, ha, hb)

    first = (await _pin(client, cid, ha, "  Bon,\n qui   a fait ça ? ", x=-50, y=5000)).json()
    assert (first["message"], first["x"], first["y"]) == ("Bon, qui a fait ça ?", 88, 902)
    second = (await _pin(client, cid, hb, "Pas moi", x=88, y=902)).json()  # on top of the other one
    assert (await _pin(client, cid, ha, "   ")).status_code == 422
    assert (await _pin(client, cid, ha, "x" * 141)).status_code == 422
    assert (await _pin(client, cid, ho)).status_code == 403

    notes = (await _read(client, cid, ha))["notes"]
    assert [n["id"] for n in notes] == [first["id"], second["id"]]
    assert [(n["is_mine"], n["is_new"]) for n in notes] == [(True, False), (False, True)]
    assert (await client.get("/api/cine-club/mine", headers=ha)).json()["clubs"][0]["new_notes"] == 1
    assert (await client.post(f"/api/cine-club/{cid}/board/seen", headers=ha)).status_code == 204
    assert (await client.get("/api/cine-club/mine", headers=ha)).json()["clubs"][0]["new_notes"] == 0

    assert (await client.delete(f"/api/cine-club/{cid}/board/{second['id']}", headers=ha)).status_code == 403
    assert (await client.delete(f"/api/cine-club/{cid}/board/{first['id']}", headers=ha)).status_code == 204
    assert [n["id"] for n in (await _read(client, cid, hb))["notes"]] == [second["id"]]


async def test_oldest_notes_fall_off(client, db_session, monkeypatch) -> None:
    monkeypatch.setattr(board, "MAX_NOTES", 3)
    ha, _ = await _player(client, db_session, "alice")
    cid, _code = await _club(client, ha)
    for i in range(5):
        await _pin(client, cid, ha, str(i))
    assert [n["message"] for n in (await _read(client, cid, ha))["notes"]] == ["2", "3", "4"]
    assert (await db_session.execute(select(func.count(CineClubBoardNote.id)))).scalar_one() == 3


async def test_scores_of_the_last_report_only(client, db_session) -> None:
    ha, a = await _player(client, db_session, "alice")
    hb, b = await _player(client, db_session, "bob")
    hc, c = await _player(client, db_session, "chloe")
    cid, _code = await _club(client, ha, hb, hc)
    for wk, start, pts in (("2026-W49", date(2026, 12, 2), {a: 9000, b: 100}), ("2026-W50", date(2026, 12, 9), {a: 1500, b: 2500})):
        db_session.add(WeeklyTapeReportRun(week_key=wk, week_start_date=start, status="published", published_at=datetime.now(timezone.utc)))
        for u, score in pts.items():
            lineup = Lineup(user_id=u.id, week_key=wk, week_start_date=start, status="scored")
            db_session.add(lineup)
            await db_session.flush()
            db_session.add(LineupSlot(lineup_id=lineup.id, room_number=1, video_id=f"film_{wk}", snapshot_json={"title": f"Film {wk}"}))
            db_session.add(LineupScore(lineup_id=lineup.id, user_id=u.id, week_key=wk, final_score=score, is_published=True))
    await db_session.commit()
    data = await _read(client, cid, hc)
    assert data["week_key"] == "2026-W50"
    assert [(m["handle"], m["score"]) for m in data["members"]] == [("bob", 2500), ("alice", 1500), ("chloe", None)]
    assert data["members"][0]["first_film"] == "Film 2026-W50"
    old = (await client.get("/api/cine-club/mine?week_key=2026-W49", headers=ha)).json()
    assert [m["score"] for m in old["clubs"][0]["members"]] == [9000, 100, None]


async def test_founder_leaves_then_the_club_closes(client, db_session) -> None:
    ha, _ = await _player(client, db_session, "alice")
    hb, _ = await _player(client, db_session, "bob")
    cid, code = await _club(client, ha, hb)
    await _pin(client, cid, ha, "Je pars")
    await client.post(f"/api/cine-club/{cid}/leave", headers=ha)
    preview = (await client.get(f"/api/cine-club/invite/{code}")).json()
    assert preview["owner_handle"] == "bob" and [m["handle"] for m in preview["members"]] == ["bob"]
    assert (await _read(client, cid, hb))["notes"][0]["handle"] == "alice"  # the post-it stays
    await client.post(f"/api/cine-club/{cid}/leave", headers=hb)
    assert (await client.get(f"/api/cine-club/invite/{code}")).status_code == 404
    assert (await client.get("/api/cine-club/mine", headers=hb)).json()["clubs"] == []


async def test_duels_are_dormant(client, db_session) -> None:
    ha, _ = await _player(client, db_session, "alice")
    hb, _ = await _player(client, db_session, "bob")
    await _club(client, ha, hb)
    assert (await lock_cine_clubs_for_week(db_session, week_key="2030-W01"))["seasons_started"] == 0


async def test_leaving_takes_back_the_club_offer(client, db_session) -> None:
    from test_trade_counter import _locked, _offer, _tapes

    ha, a = await _player(client, db_session, "alice")
    hb, _ = await _player(client, db_session, "bob")
    cid, _code = await _club(client, ha, hb)
    (card,) = await _tapes(db_session, a)
    r = await _offer(client, ha, card, audience="club", club_id=cid)
    assert r.status_code in (200, 201), r.text
    assert (await client.get("/api/cine-club/mine", headers=ha)).json()["clubs"][0]["has_trade_offer"] is True
    assert await _locked(db_session, card)
    assert (await client.post(f"/api/cine-club/{cid}/leave", headers=ha)).status_code == 204
    assert not await _locked(db_session, card)
