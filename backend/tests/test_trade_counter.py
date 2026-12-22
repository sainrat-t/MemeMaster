"""Exchange counter rules (22/12, M§12): offer slots, club offers, expiry, blind queue, refusals, programmation."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.models.cine_club import CineClub, CineClubMember
from app.models.game import Trade, UserCard
from app.models.lineup import Lineup, LineupSlot
from app.models.social import MysteryTradeEntry, Notification
from test_sprint4_epic08_trades_craft_recycle import _give_exemplar, _mk_film, _mk_linked_user

_ids = iter(range(990_001, 999_999))


async def _tapes(db, user, n=1, rarity="rare"):
    out = []
    for _ in range(n):
        i = next(_ids)
        out.append(
            await _give_exemplar(db, user_id=user.id, film=await _mk_film(db, tmdb_id=i, title=f"Film {i}", rarity=rarity))
        )
    await db.commit()
    return out


async def _club(db, *users):
    club = CineClub(name="Les Mardis", owner_user_id=users[0].id)
    db.add(club)
    await db.flush()
    for u in users:
        db.add(CineClubMember(club_id=club.id, user_id=u.id, role="owner" if u is users[0] else "member"))
    await db.commit()
    return club


async def _offer(client, headers, card, **extra):
    return await client.post("/api/trades", json={"initiator_card_id": str(card.id), **extra}, headers=headers)


async def _reply(client, headers, code, card):
    return await client.post(
        f"/api/trades/{code}/propose", json={"recipient_card_id": str(card.id)}, headers=headers
    )


async def _titles(db, user):
    return (await db.execute(select(Notification.title).where(Notification.user_id == user.id))).scalars().all()


async def _locked(db, card):
    await db.refresh(card)
    return card.locked_by_trade_id is not None


@pytest.mark.asyncio
async def test_one_public_and_one_club_offer(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "slot_a")
    _, b = await _mk_linked_user(client, db_session, "slot_b")
    c1, c2, c3, c4 = await _tapes(db_session, a, 4)

    # No club yet: no club offer
    assert (await _offer(client, ha, c1, audience="club")).status_code == 403
    await _club(db_session, a, b)

    pub = await _offer(client, ha, c1)
    assert pub.status_code == 201 and pub.json()["audience"] == "public"
    assert (await _offer(client, ha, c2)).status_code == 409
    # The blind exchange uses the same slot as the offer for everyone
    assert (await client.post("/api/trades/mystery", json={"card_id": str(c2.id)}, headers=ha)).status_code == 409
    assert (await _offer(client, ha, c2, audience="club")).status_code == 201
    assert (await _offer(client, ha, c3, audience="club")).status_code == 409

    st = (await client.get("/api/trades/status", headers=ha)).json()
    assert st["public_offer_code"] == pub.json()["share_code"] and st["club_offer_code"]
    assert "daily_bonus_fragments" not in st

    # Taking the offer back frees the slot
    await client.post(f"/api/trades/{pub.json()['share_code']}/cancel", headers=ha)
    assert (await _offer(client, ha, c4)).status_code == 201


@pytest.mark.asyncio
async def test_both_offers_when_alone_in_the_club(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "seul_au_club")
    c1, c2 = await _tapes(db_session, a, 2)
    await _club(db_session, a)
    assert (await _offer(client, ha, c1)).status_code == 201
    assert (await _offer(client, ha, c2, audience="club")).status_code == 201
    st = (await client.get("/api/trades/status", headers=ha)).json()
    assert st["public_offer_code"] and st["club_offer_code"]


@pytest.mark.asyncio
async def test_market_and_direct_club_offer(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "mk_a")
    hb, b = await _mk_linked_user(client, db_session, "mk_b")
    hc, c = await _mk_linked_user(client, db_session, "mk_c")
    hd, d = await _mk_linked_user(client, db_session, "mk_d")
    await _club(db_session, a, b, c)
    a1, a2 = await _tapes(db_session, a, 2)
    (b1,), (c1,), (d1,) = [await _tapes(db_session, u) for u in (b, c, d)]

    pub = (await _offer(client, ha, a1)).json()["share_code"]
    assert (await _offer(client, ha, a2, audience="club", target_user_id=str(d.id))).status_code == 403
    direct = (await _offer(client, ha, a2, audience="club", target_user_id=str(b.id))).json()
    assert direct["target_username"] == "mk_b"
    assert "@mk_a te propose un échange" in await _titles(db_session, b)

    async def codes(h, scope):
        r = await client.get(f"/api/trades/market?scope={scope}", headers=h)
        assert r.status_code == 200, r.text
        return [t["share_code"] for t in r.json()]

    assert await codes(ha, "public") == []  # never my own
    assert await codes(hd, "public") == [pub]
    assert await codes(hb, "club") == [direct["share_code"]]
    assert await codes(hc, "club") == [] and await codes(hd, "club") == []
    assert direct["share_code"] not in [o["share_code"] for o in (await client.get("/api/hub/offers")).json()]

    # Only the addressed member can answer
    assert (await _reply(client, hc, direct["share_code"], c1)).status_code == 403
    assert (await _reply(client, hd, direct["share_code"], d1)).status_code == 403
    # She refuses: the offer closes, the tape is free, the sender knows
    r = await client.post(f"/api/trades/{direct['share_code']}/decline", headers=hb)
    assert r.json()["status"] == "cancelled"
    assert not await _locked(db_session, a2)
    assert "@mk_b a refusé ton offre" in await _titles(db_session, a)


@pytest.mark.asyncio
async def test_refused_or_withdrawn_reply_reopens_the_offer(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "re_a")
    hb, b = await _mk_linked_user(client, db_session, "re_b")
    (a1,), (b1,) = await _tapes(db_session, a), await _tapes(db_session, b)
    code = (await _offer(client, ha, a1)).json()["share_code"]
    trade = (await db_session.execute(select(Trade).where(Trade.share_code == code))).scalar_one()
    trade.expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
    await db_session.commit()

    r = await _reply(client, hb, code, b1)
    assert r.status_code == 200
    # A late reply still leaves a full day to confirm
    assert datetime.fromisoformat(r.json()["expires_at"]) > datetime.now(timezone.utc) + timedelta(hours=23)

    refused = await client.post(f"/api/trades/{code}/decline", headers=ha)
    assert refused.json()["status"] == "open" and refused.json()["recipient_card_id"] is None
    assert not await _locked(db_session, b1) and await _locked(db_session, a1)
    assert "@re_a a refusé ta cassette" in await _titles(db_session, b)

    # The other player taking the tape back (old « cancel » route) does not kill the offer either
    await _reply(client, hb, code, b1)
    assert (await client.post(f"/api/trades/{code}/cancel", headers=hb)).json()["status"] == "open"
    assert "@re_b a repris sa cassette" in await _titles(db_session, a)

    # The initiator takes the whole offer back: both tapes free, the other one is told
    await _reply(client, hb, code, b1)
    assert (await client.post(f"/api/trades/{code}/cancel", headers=ha)).json()["status"] == "cancelled"
    assert not await _locked(db_session, a1) and not await _locked(db_session, b1)
    assert "@re_a a retiré son offre" in await _titles(db_session, b)


@pytest.mark.asyncio
async def test_expired_offers_free_the_tapes(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "ex_a")
    hb, b = await _mk_linked_user(client, db_session, "ex_b")
    (a1,), (b1, b2) = await _tapes(db_session, a), await _tapes(db_session, b, 2)
    code = (await _offer(client, ha, a1)).json()["share_code"]
    await _reply(client, hb, code, b1)
    assert (await client.post("/api/trades/mystery", json={"card_id": str(b2.id)}, headers=hb)).json()["status"] == "queued"

    past = datetime.now(timezone.utc) - timedelta(minutes=1)
    trade = (await db_session.execute(select(Trade).where(Trade.share_code == code))).scalar_one()
    entry = (await db_session.execute(select(MysteryTradeEntry))).scalar_one()
    trade.expires_at = entry.expires_at = past
    await db_session.commit()

    # Opening the Vidéothèque is enough to get the tapes back, for both players
    inv = (await client.get("/api/inventory", headers=hb)).json()
    assert inv and all(not c["is_locked_for_trade_or_recycle"] for c in inv)
    assert not await _locked(db_session, a1)
    await db_session.refresh(trade)
    assert trade.status == "expired"
    assert "Échange expiré" in await _titles(db_session, a)
    assert {"Échange expiré", "Échange à l'aveugle expiré"} <= set(await _titles(db_session, b))
    assert (await _offer(client, hb, b2)).status_code == 201


@pytest.mark.asyncio
async def test_blind_withdraw_match_and_history(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "bl_a")
    hb, b = await _mk_linked_user(client, db_session, "bl_b")
    (a1,), (b1,) = await _tapes(db_session, a), await _tapes(db_session, b)
    blind = lambda h, c: client.post("/api/trades/mystery", json={"card_id": str(c.id)}, headers=h)  # noqa: E731

    assert (await blind(ha, a1)).json()["status"] == "queued"
    assert (await client.get("/api/trades/status", headers=ha)).json()["blind_offer"]["card_id"] == str(a1.id)
    assert (await client.delete("/api/trades/mystery", headers=ha)).status_code == 204
    assert not await _locked(db_session, a1)
    assert (await client.delete("/api/trades/mystery", headers=ha)).status_code == 404

    await blind(ha, a1)
    m = (await blind(hb, b1)).json()
    assert m["status"] == "matched"
    assert (await client.get(f"/api/trades/{m['share_code']}")).json()["audience"] == "blind"
    for h in (ha, hb):
        assert (await client.get("/api/trades/status", headers=h)).json()["daily_trades_used"] == 1
    # A was away: the received tape waits at the counter
    assert (await blind(hb, a1)).status_code == 200
    await client.delete("/api/trades/mystery", headers=hb)
    assert (await client.post(f"/api/trades/{m['share_code']}/collect", headers=ha)).status_code == 200
    # The same tape can go back to the blind counter with its new owner
    assert (await blind(hb, a1)).json()["status"] == "queued"


@pytest.mark.asyncio
async def test_programmed_and_exchanged_tapes_exclude_each_other(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "pr_a")
    a1, a2 = await _tapes(db_session, a, 2)

    def draft(card):
        slots = [{"room_number": 1, "user_card_id": str(card.id)}] if card else []
        return client.put("/api/lineup/draft", json={"slots": slots}, headers=ha)

    assert (await draft(a1)).status_code == 200
    assert (await _offer(client, ha, a1)).status_code == 409
    assert (await client.post("/api/trades/mystery", json={"card_id": str(a1.id)}, headers=ha)).status_code == 409

    code = (await _offer(client, ha, a2)).json()["share_code"]
    assert (await draft(a2)).status_code == 409
    await client.post(f"/api/trades/{code}/cancel", headers=ha)
    assert (await draft(a2)).status_code == 200
    assert (await _offer(client, ha, a1)).status_code == 201

    # A draft of a past week, never locked, holds nothing
    lineup = (await db_session.execute(select(Lineup).join(LineupSlot).where(LineupSlot.user_card_id == a2.id))).scalar_one()
    lineup.week_start_date -= timedelta(days=60)
    await db_session.commit()
    await client.post(f"/api/trades/{(await client.get('/api/trades/status', headers=ha)).json()['public_offer_code']}/cancel", headers=ha)
    assert (await _offer(client, ha, a2)).status_code == 201


@pytest.mark.asyncio
async def test_waiting_replies_count_in_the_daily_cap(client, db_session) -> None:
    hb, b = await _mk_linked_user(client, db_session, "cap_b")
    tapes = await _tapes(db_session, b, 6)
    for i, tape in enumerate(tapes):
        h, u = await _mk_linked_user(client, db_session, f"cap_{i}")
        (card,) = await _tapes(db_session, u)
        code = (await _offer(client, h, card)).json()["share_code"]
        assert (await _reply(client, hb, code, tape)).status_code == (200 if i < 5 else 429)
    held = (await db_session.execute(select(UserCard).where(UserCard.user_id == b.id, UserCard.locked_by_trade_id.is_not(None)))).scalars().all()
    assert len(held) == 5


@pytest.mark.asyncio
async def test_exchange_concluded_while_away_waits_at_the_counter(client, db_session) -> None:
    ha, a = await _mk_linked_user(client, db_session, "pk_a")
    hb, b = await _mk_linked_user(client, db_session, "pk_b")
    hc, _ = await _mk_linked_user(client, db_session, "pk_c")
    (a1,), (b1,) = await _tapes(db_session, a), await _tapes(db_session, b)
    code = (await _offer(client, ha, a1)).json()["share_code"]
    await _reply(client, hb, code, b1)
    assert (await client.post(f"/api/trades/{code}/collect", headers=hb)).status_code == 409  # not concluded yet

    async def owned(h):
        return {c["id"] for c in (await client.get("/api/inventory", headers=h)).json()}

    async def balance(h):
        return (await client.get("/api/auth/me", headers=h)).json()["shards_balance"]

    async def pickups(h):
        return (await client.get("/api/trades/status", headers=h)).json()["pickup_codes"]

    before = await balance(hb)
    # A is at the counter: gets the tape at once
    assert (await client.post(f"/api/trades/{code}/accept", headers=ha)).status_code == 200
    assert str(b1.id) in await owned(ha) and await pickups(ha) == []

    # B is away: nothing in the Vidéothèque yet, no Bobines, tape unusable, but told to visit Erickson
    assert str(a1.id) not in await owned(hb)
    assert await balance(hb) == before and await pickups(hb) == [code]
    assert (await _offer(client, hb, a1)).status_code == 409
    assert (await client.post(f"/api/cards/{a1.id}/recycle", headers=hb)).status_code == 409
    assert "@pk_a a validé l'échange" in await _titles(db_session, b)

    # Back at the counter
    assert (await client.post(f"/api/trades/{code}/collect", headers=hc)).status_code == 403
    first = (await client.post(f"/api/trades/{code}/collect", headers=hb)).json()
    assert first["bonus_shards"] == 50 and first["recipient_collected_at"]
    assert str(a1.id) in await owned(hb) and await pickups(hb) == []
    after = await balance(hb)
    # A second tap gives nothing more
    again = await client.post(f"/api/trades/{code}/collect", headers=hb)
    assert again.status_code == 200 and again.json()["bonus_shards"] == 0
    assert await balance(hb) == after
    assert (await _offer(client, hb, a1)).status_code == 201
