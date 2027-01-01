"""FloydBook (M§22.8): Album rules, trophies, airtightness, common facts, visits and « coup de bec »."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import select

from app.models.catalog import ShortCatalog
from app.models.game import UserCard
from app.models.lineup import Lineup, LineupScore
from app.models.social import Notification, WishlistEntry
from app.models.user import User
from app.services.floydbook_service import get_profile
from app.services.lineup_service import lock_week_lineups, put_draft_lineup, wednesday_from_week_key
from test_sprint4_epic08_trades_craft_recycle import _give_exemplar, _mk_film, _mk_linked_user

PARIS = ZoneInfo("Europe/Paris")
_ids = iter(range(980_001, 989_999))


async def _tapes(db, user, n, rarity="rare"):
    out = []
    for _ in range(n):
        i = next(_ids)
        film = await _mk_film(db, tmdb_id=i, title=f"Film {i}", rarity=rarity)
        out.append(await _give_exemplar(db, user_id=user.id, film=film))
    await db.commit()
    return out


async def _album(client, headers, *cards):
    return await client.put("/api/floydbook/me/album", json={"card_ids": [str(c.id) for c in cards]}, headers=headers)


async def _published(db, user, week, *, score, percentile, combos, auto=False):
    lineup = Lineup(
        user_id=user.id, week_key=week, week_start_date=wednesday_from_week_key(week), status="scored", is_auto_renewed=auto
    )
    db.add(lineup)
    await db.flush()
    db.add(
        LineupScore(
            lineup_id=lineup.id,
            user_id=user.id,
            week_key=week,
            final_score=score,
            total_chips=score,
            percentile_rank=percentile,
            combos_json=[{"code": c, "display_name": c.title()} for c in combos],
            is_published=True,
            published_at=datetime.combine(wednesday_from_week_key(week), datetime.min.time(), timezone.utc),
        )
    )
    await db.commit()


@pytest.mark.asyncio
async def test_album_locks_exchange_and_recycling(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "album_a")
    c1, c2, c3 = await _tapes(db_session, a, 3)

    # Until the first choice the Album fills itself, and locks nothing
    mine = (await client.get("/api/floydbook/me", headers=ha)).json()
    assert mine["album"]["chosen"] is False and len(mine["album"]["cards"]) == 3
    offer = await client.post("/api/trades", json={"initiator_card_id": str(c3.id)}, headers=ha)
    assert offer.status_code == 201

    assert (await _album(client, ha, c1, c2)).status_code == 204
    assert (await _album(client, ha, c1, c3)).status_code == 409  # already in an exchange
    mine = (await client.get("/api/floydbook/me", headers=ha)).json()
    assert mine["album"]["chosen"] and [x["card"]["id"] for x in mine["album"]["cards"]] == [str(c1.id), str(c2.id)]
    inv = {c["id"]: c["in_album"] for c in (await client.get("/api/inventory", headers=ha)).json()}
    assert inv[str(c1.id)] is True and inv[str(c3.id)] is False

    await client.post(f"/api/trades/{offer.json()['share_code']}/cancel", headers=ha)
    trade = await client.post("/api/trades", json={"initiator_card_id": str(c1.id)}, headers=ha)
    assert trade.status_code == 409 and "Album" in trade.json()["detail"]
    blind = await client.post("/api/trades/mystery", json={"card_id": str(c1.id)}, headers=ha)
    assert blind.status_code == 409 and "Album" in blind.json()["detail"]
    one = await client.post(f"/api/cards/{c1.id}/recycle", headers=ha)
    assert one.status_code == 409 and "Album" in one.json()["detail"]
    bulk = await client.post("/api/cards/recycle/bulk", json={"card_ids": [str(c1.id), str(c3.id)]}, headers=ha)
    assert bulk.status_code == 409 and "Album" in bulk.json()["detail"]

    # Taken off the Album, it is free again
    assert (await _album(client, ha, c2)).status_code == 204
    assert (await client.post("/api/trades", json={"initiator_card_id": str(c1.id)}, headers=ha)).status_code == 201


@pytest.mark.asyncio
async def test_album_six_different_films_of_mine(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "album_six")
    _, b = await _mk_linked_user(client, db_session, "album_autre")
    cards = await _tapes(db_session, a, 7)
    (foreign,) = await _tapes(db_session, b, 1)
    twin = UserCard(user_id=a.id, video_id=cards[0].video_id, film_id=cards[0].film_id, rarity_at_pull="rare")
    db_session.add(twin)
    await db_session.commit()

    assert (await _album(client, ha, *cards)).status_code == 422
    assert (await _album(client, ha, cards[0], twin)).status_code == 400
    assert (await _album(client, ha, foreign)).status_code == 400
    assert (await _album(client, ha, *cards[:6])).status_code == 204
    assert (await _album(client, ha)).status_code == 204
    assert (await client.get("/api/floydbook/me", headers=ha)).json()["album"]["chosen"] is False


@pytest.mark.asyncio
async def test_trophies_from_bronze_and_for_good(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "trophees")
    hb, _ = await _mk_linked_user(client, db_session, "curieux")
    assert (await client.get("/api/floydbook/me", headers=ha)).json()["trophies"] == []

    await _published(db_session, a, "2026-W40", score=900, percentile=33.3, combos=["a", "b"])
    await _published(db_session, a, "2026-W41", score=2000, percentile=12.5, combos=["b", "c"], auto=True)
    mine = {t["family"]: t for t in (await client.get("/api/floydbook/me", headers=ha)).json()["trophies"]}
    assert set(mine) == {"habitue", "enchaineur", "coupe"}
    # A renewed programmation does not count as a week played
    assert (mine["habitue"]["goal"], mine["habitue"]["count"], mine["habitue"]["progress"]) == (1, 1, 0)
    assert mine["enchaineur"]["week_key"] == "2026-W41"
    # A rank gets better as it goes down: 12.5 % is a quarter of the way from 15 % to 5 %
    assert (mine["coupe"]["tier"], mine["coupe"]["goal"], mine["coupe"]["progress"]) == ("argent", 15, 0.25)
    assert not any("next" in t for t in mine.values())  # the next threshold stays a secret

    # What is earned stays, and a visitor sees no progress
    for s in (await db_session.execute(select(LineupScore).where(LineupScore.user_id == a.id))).scalars():
        await db_session.delete(s)
    await db_session.commit()
    seen = (await client.get("/api/floydbook/players/trophees", headers=hb)).json()
    assert {t["family"] for t in seen["trophies"]} == {"habitue", "enchaineur", "coupe"}
    assert all("goal" in t and not {"count", "progress"} & set(t) for t in seen["trophies"]) and "neighbours" not in seen


@pytest.mark.asyncio
async def test_next_programmation_never_leaks_and_common_film(client, db_session) -> None:
    _, a = await _mk_linked_user(client, db_session, "affiche_a")
    _, b = await _mk_linked_user(client, db_session, "affiche_b")
    cards = await _tapes(db_session, a, 5)
    shared = UserCard(user_id=b.id, video_id=cards[0].video_id, film_id=cards[0].film_id, rarity_at_pull="rare")
    db_session.add(shared)
    await db_session.commit()

    week = "2026-W50"
    lock = datetime(2026, 12, 13, 20, 0, tzinfo=PARIS)
    before, after = lock - timedelta(minutes=1), lock + timedelta(minutes=2)
    for user, tapes in ((a, cards), (b, [shared])):
        await put_draft_lineup(
            db_session,
            user=user,
            slots_payload=[{"room_number": i + 1, "user_card_id": c.id} for i, c in enumerate(tapes)],
            week_key=week,
            now=before.astimezone(timezone.utc),
        )
    await lock_week_lineups(db_session, week_key=week, now=lock.astimezone(timezone.utc))
    await db_session.commit()

    for at in (before, lock + timedelta(seconds=30)):
        p = await get_profile(db_session, a, b, now=at.astimezone(timezone.utc))
        assert p["programmation"] is None and p["letter"]["week_key"] == week
        assert "same_week" not in p["common"] and "genres" not in p["facts"]
        assert not any(x["on_screen"] for x in p["album"]["cards"])

    p = await get_profile(db_session, a, b, now=after.astimezone(timezone.utc))
    assert len(p["programmation"]["rooms"]) == 5 and p["letter"]["week_key"] == "2026-W51"
    assert p["programmation"]["rooms"][0]["card"]["id"] == str(cards[0].id)
    assert p["common"]["same_week"]["count"] == 1 and p["common"]["films"] == 1
    assert p["facts"]["genres"][0] == {"genre": "DRA", "pct": 100}
    assert p["facts"]["fan"]["times"] == 5
    assert p["record"] is None and all(x["on_screen"] for x in p["album"]["cards"])


@pytest.mark.asyncio
async def test_visits_mood_and_coup_de_bec(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "visitee")
    hb, _ = await _mk_linked_user(client, db_session, "visiteur")
    url = "/api/floydbook/players/visitee"
    client.cookies.clear()  # the test client keeps the last session
    for headers in (ha, hb, hb, {}):
        assert (await client.get(url, headers=headers)).status_code == 200
    seen = (await client.get(url, headers=hb)).json()
    assert seen["visits"] == 1 and seen["poked_today"] is False

    assert (await client.put("/api/floydbook/me/mood", json={"mood": "popcorn"}, headers=ha)).status_code == 204
    assert (await client.put("/api/floydbook/me/mood", json={"mood": "coucou !"}, headers=ha)).status_code == 422

    assert (await client.post(f"{url}/coup-de-bec")).status_code == 401
    assert (await client.post(f"{url}/coup-de-bec", headers=ha)).status_code == 400
    assert (await client.post(f"{url}/coup-de-bec", headers=hb)).status_code == 204
    assert (await client.post(f"{url}/coup-de-bec", headers=hb)).status_code == 409
    notes = (await db_session.execute(select(Notification).where(Notification.user_id == a.id))).scalars().all()
    assert [n.link_path for n in notes if n.kind == "floydbook"] == ["/@visiteur"]
    seen = (await client.get(url, headers=hb)).json()
    assert seen["poked_today"] is True and seen["mood"] == "popcorn"

    # A guest has a page of their own, without an address
    g = await client.post("/api/auth/guest")
    mine = (await client.get("/api/floydbook/me", headers={"Authorization": f"Bearer {g.json()['access_token']}"})).json()
    assert mine["is_guest"] and mine["username"] is None and (await db_session.get(User, a.id)) is not None


@pytest.mark.asyncio
async def test_four_wishes_at_most_shown_on_the_profile(client, db_session) -> None:
    ha, _ = await _mk_linked_user(client, db_session, "souhaits")
    hb, b = await _mk_linked_user(client, db_session, "voisin")
    films = [c.video_id for c in await _tapes(db_session, b, 5)]
    assert (await client.get("/api/floydbook/me", headers=ha)).json()["wishes"] == []

    for v in films[:4]:
        assert (await client.post(f"/api/wishlist/{v}", headers=ha)).status_code == 200
    fifth = await client.post(f"/api/wishlist/{films[4]}", headers=ha)
    assert fifth.status_code == 409 and "4 souhaits" in fifth.json()["detail"]
    assert (await client.post(f"/api/wishlist/{films[0]}", headers=ha)).status_code == 200  # already there
    seen = (await client.get("/api/floydbook/players/souhaits", headers=hb)).json()["wishes"]
    assert {w["video_id"] for w in seen} == set(films[:4])

    assert (await client.delete(f"/api/wishlist/{films[0]}", headers=ha)).status_code == 204
    assert (await client.post(f"/api/wishlist/{films[4]}", headers=ha)).status_code == 200


@pytest.mark.asyncio
async def test_a_wish_leaves_when_the_film_arrives(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "comble_a")
    hb, b = await _mk_linked_user(client, db_session, "comble_b")
    (a1,), (b1, b2) = await _tapes(db_session, a, 1), await _tapes(db_session, b, 2)

    async def wishes(h) -> set[str]:
        return {w["video_id"] for w in (await client.get("/api/wishlist", headers=h)).json()}

    for v in (b1.video_id, b2.video_id):
        await client.post(f"/api/wishlist/{v}", headers=ha)
    await client.post(f"/api/wishlist/{a1.video_id}", headers=hb)

    # By exchange: at once for the one at the counter, at the pick-up for the other
    code = (await client.post("/api/trades", json={"initiator_card_id": str(a1.id)}, headers=ha)).json()["share_code"]
    reply = await client.post(f"/api/trades/{code}/propose", json={"recipient_card_id": str(b1.id)}, headers=hb)
    assert reply.status_code == 200, reply.text
    assert (await client.post(f"/api/trades/{code}/accept", headers=ha)).status_code == 200
    assert await wishes(ha) == {b2.video_id} and await wishes(hb) == {a1.video_id}
    assert (await client.post(f"/api/trades/{code}/collect", headers=hb)).status_code == 200
    assert await wishes(hb) == set()

    # Another copy of a film already owned can still be wished for
    assert (await client.post(f"/api/wishlist/{a1.video_id}", headers=hb)).status_code == 200
    assert await wishes(hb) == {a1.video_id}


@pytest.mark.asyncio
async def test_a_wish_leaves_when_a_pack_holds_the_film(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "comble_pack")
    everything = set((await db_session.execute(select(ShortCatalog.video_id))).scalars())
    db_session.add_all(WishlistEntry(user_id=a.id, video_id=v) for v in everything)
    await db_session.commit()

    opened = await client.post("/api/boosters/open", headers=ha)
    assert opened.status_code == 200, opened.text
    pulled = {c["short"]["video_id"] for c in opened.json()["cards"]}
    left = set((await db_session.execute(select(WishlistEntry.video_id).where(WishlistEntry.user_id == a.id))).scalars())
    assert pulled and left == everything - pulled
