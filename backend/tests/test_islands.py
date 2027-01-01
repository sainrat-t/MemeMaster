"""Island visits (Lot 1 backend): access policy, invitations, fog-of-war airtightness,
read-only host collection sanitization, host timezone, trade offers & friends filtering.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import select

from app.core.constants import TradeAudience, TradeStatus
from app.models.cine_club import CineClub, CineClubMember
from app.models.film import Film
from app.models.game import Trade, UserCard
from app.models.island import IslandInvitation
from app.models.user import User
from app.services.island_service import (
    get_island_card_detail,
    get_island_inventory,
    get_island_snapshot,
)
from app.services.lineup_service import lock_week_lineups, put_draft_lineup
from test_sprint4_epic08_trades_craft_recycle import _give_exemplar, _mk_film, _mk_linked_user

PARIS = ZoneInfo("Europe/Paris")
_ids = iter(range(990_001, 999_999))


async def _mk_tapes(db, user: User, n: int, *, rarity: str = "rare", trailer_prefix: str | None = None):
    out = []
    for idx in range(n):
        tid = next(_ids)
        film = await _mk_film(db, tmdb_id=tid, title=f"Island Film {tid}", rarity=rarity)
        if trailer_prefix:
            film.trailer_youtube_key = f"{trailer_prefix}_{idx + 1}"
        out.append(await _give_exemplar(db, user_id=user.id, film=film))
    await db.commit()
    return out


async def _mk_club(db, owner: User, name: str, members: list[User]) -> CineClub:
    club = CineClub(name=name, owner_user_id=owner.id, is_active=True)
    db.add(club)
    await db.flush()
    db.add(CineClubMember(club_id=club.id, user_id=owner.id, role="owner"))
    for m in members:
        if m.id != owner.id:
            db.add(CineClubMember(club_id=club.id, user_id=m.id, role="member"))
    await db.commit()
    return club


@pytest.mark.asyncio
async def test_island_access_needs_an_invitation_and_single_use_code(client, db_session) -> None:
    h_host, host = await _mk_linked_user(client, db_session, "ile_hote")
    h_v1, _v1 = await _mk_linked_user(client, db_session, "ile_visiteur1")
    h_v2, _v2 = await _mk_linked_user(client, db_session, "ile_visiteur2")
    (card,) = await _mk_tapes(db_session, host, 1)

    # Uninvited visitors get 403 on snapshot, inventory & card detail
    r_denied = await client.get("/api/islands/ile_hote", headers=h_v1)
    assert r_denied.status_code == 403
    detail = r_denied.json()["detail"]
    assert detail["code"] == "ISLAND_INVITE_REQUIRED"
    assert detail["host"]["username"] == "ile_hote"

    assert (await client.get("/api/islands/ile_hote/inventory", headers=h_v1)).status_code == 403
    assert (await client.get(f"/api/islands/ile_hote/cards/{card.id}", headers=h_v1)).status_code == 403

    # Owner can always read their own island endpoint (`is_me = True`)
    r_self = await client.get("/api/islands/ile_hote", headers=h_host)
    assert r_self.status_code == 200
    assert r_self.json()["host"]["is_me"] is True
    assert r_self.json()["access_reason"] == "owner"

    # Nonexistent or guest account returns 404
    assert (await client.get("/api/islands/inconnu_total", headers=h_v1)).status_code == 404
    guest_auth = (await client.post("/api/auth/guest")).json()
    guest_u = await db_session.get(User, guest_auth["user"]["id"])
    guest_u.username = "guest_temp"
    await db_session.commit()
    assert (await client.get("/api/islands/guest_temp", headers=h_v1)).status_code == 404

    # Create a single-use shareable invite code
    r_inv = await client.post("/api/islands/me/invitations", json={"max_uses": 1}, headers=h_host)
    assert r_inv.status_code == 201
    inv = r_inv.json()
    code = inv["code"]

    # Visitor 1 enters with the code -> succeeds and consumes 1 use
    r_ok = await client.get(f"/api/islands/ile_hote?code={code}", headers=h_v1)
    assert r_ok.status_code == 200
    assert r_ok.json()["access_reason"] == "invitation"

    # Visitor 1 refreshing or browsing inventory/cards stays allowed (even without repeating ?code=)
    assert (await client.get(f"/api/islands/ile_hote?code={code}", headers=h_v1)).status_code == 200
    inv_list = (await client.get("/api/islands/ile_hote/inventory", headers=h_v1)).json()
    assert len(inv_list) == 1 and inv_list[0]["id"] == str(card.id)
    card_resp = await client.get(f"/api/islands/ile_hote/cards/{card.id}", headers=h_v1)
    assert card_resp.status_code == 200 and card_resp.json()["id"] == str(card.id)

    # use_count remained 1 (idempotent per visitor)
    my_invs = (await client.get("/api/islands/me/invitations", headers=h_host)).json()
    assert my_invs["invitations"][0]["use_count"] == 1

    # Visitor 2 trying the exhausted single-use code is rejected on ALL endpoints
    assert (await client.get(f"/api/islands/ile_hote?code={code}", headers=h_v2)).status_code == 403
    assert (await client.get(f"/api/islands/ile_hote/inventory?code={code}", headers=h_v2)).status_code == 403
    assert (await client.get(f"/api/islands/ile_hote/cards/{card.id}?code={code}", headers=h_v2)).status_code == 403

    # Revoking the invitation immediately cuts off Visitor 1's access
    r_del = await client.delete(f"/api/islands/me/invitations/{inv['id']}", headers=h_host)
    assert r_del.status_code == 204
    assert (await client.get("/api/islands/ile_hote", headers=h_v1)).status_code == 403
    assert (await client.get(f"/api/islands/ile_hote?code={code}", headers=h_v1)).status_code == 403


@pytest.mark.asyncio
async def test_island_ticket_destinations_and_club_access(client, db_session) -> None:
    h_host, host = await _mk_linked_user(client, db_session, "acc_host")
    h_guest, guest = await _mk_linked_user(client, db_session, "acc_guest")
    h_mate, mate = await _mk_linked_user(client, db_session, "acc_mate")
    h_other, _other = await _mk_linked_user(client, db_session, "acc_other")
    await _mk_club(db_session, host, "Club Accès", [mate])

    # Self-invite rejected
    assert (
        await client.post("/api/islands/me/invitations", json={"guest_username": "acc_host"}, headers=h_host)
    ).status_code == 400

    # Nominative invitation works for guest without code, and blocks others even with the code
    r_nom = await client.post(
        "/api/islands/me/invitations",
        json={"guest_username": "@acc_guest", "expires_in_hours": 24},
        headers=h_host,
    )
    assert r_nom.status_code == 201
    nom = r_nom.json()
    assert nom["guest_username"] == "acc_guest"

    # The ticket is in the guest's Courrier, and the island in Lazare's list; inviting twice is refused
    async def tickets():
        items = (await client.get("/api/notifications", headers=h_guest)).json()
        return [n["link_path"] for n in items if n["kind"] == "island"]

    assert await tickets() == [f"/ile/@acc_host?code={nom['code']}"]
    dest = (await client.get("/api/islands/me/destinations", headers=h_guest)).json()
    assert [(d["username"], d["reason"]) for d in dest] == [("acc_host", "invitation")]
    assert dest[0]["expires_at"]
    # Only the whole username finds someone: a few letters never list players
    async def find(name):
        return (await client.get("/api/islands/me/guest", params={"username": name}, headers=h_host)).json()

    found = await find("@ACC_guést ")
    assert (found["username"], found["access"]) == ("acc_guest", "invited")
    for partial in ("acc_gues", "acc", "%", "acc_host"):
        assert await find(partial) is None

    again = {"guest_username": "acc_guest"}
    assert (await client.post("/api/islands/me/invitations", json=again, headers=h_host)).status_code == 409

    # Cancelling takes the ticket back; a new invitation lasts a week by default
    assert (
        await client.delete(f"/api/islands/me/invitations/{nom['id']}", headers=h_host)
    ).status_code == 204
    assert await tickets() == []
    # ... but not on the same day, or cancelling in a loop would fill the Courrier
    assert (await find("acc_guest"))["access"] == "today"
    assert (await client.post("/api/islands/me/invitations", json=again, headers=h_host)).status_code == 409
    first = await db_session.get(IslandInvitation, nom["id"])
    first.created_at = datetime.now(timezone.utc) - timedelta(days=1)
    await db_session.commit()
    assert (await find("acc_guest"))["access"] is None
    nom = (await client.post("/api/islands/me/invitations", json=again, headers=h_host)).json()
    left = datetime.fromisoformat(nom["expires_at"]) - datetime.now(timezone.utc)
    assert timedelta(days=6) < left <= timedelta(days=7)

    assert (await client.get("/api/islands/acc_host", headers=h_guest)).status_code == 200
    assert (
        await client.get(f"/api/islands/acc_host?code={nom['code']}", headers=h_other)
    ).status_code == 403

    # Expire the nominative invite in DB -> guest loses access
    inv_row = await db_session.get(IslandInvitation, nom["id"])
    inv_row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=5)
    await db_session.commit()
    assert (await client.get("/api/islands/acc_host", headers=h_guest)).status_code == 403

    assert (await client.get("/api/islands/me/destinations", headers=h_guest)).json() == []

    # A club mate always gets in, without any setting; an outsider never does
    r_mate = await client.get("/api/islands/acc_host", headers=h_mate)
    assert r_mate.status_code == 200 and r_mate.json()["access_reason"] == "club"
    assert (await client.get("/api/islands/acc_host", headers=h_other)).status_code == 403
    dest = (await client.get("/api/islands/me/destinations", headers=h_mate)).json()
    assert [(d["username"], d["reason"], d["expires_at"]) for d in dest] == [("acc_host", "club", None)]
    assert (await find("acc_mate"))["access"] == "club"
    r_useless = await client.post(
        "/api/islands/me/invitations", json={"guest_username": "acc_mate"}, headers=h_host
    )
    assert r_useless.status_code == 409


@pytest.mark.asyncio
async def test_island_named_invitations_are_capped_but_links_are_not(client, db_session) -> None:
    h_host, _host = await _mk_linked_user(client, db_session, "cap_host")
    for i in range(6):
        await _mk_linked_user(client, db_session, f"cap_guest{i}")

    async def invite(body):
        return await client.post("/api/islands/me/invitations", json=body, headers=h_host)

    sent = [await invite({"guest_username": f"cap_guest{i}"}) for i in range(6)]
    assert [r.status_code for r in sent] == [201] * 5 + [409]
    assert (await invite({})).status_code == 201


@pytest.mark.asyncio
async def test_island_fog_of_war_secret_programming_and_inventory_sanitization(client, db_session) -> None:
    h_host, host = await _mk_linked_user(client, db_session, "fog_host")
    h_viewer, viewer = await _mk_linked_user(client, db_session, "fog_viewer")
    await _mk_club(db_session, host, "Club Brouillard", [viewer])

    tapes = await _mk_tapes(db_session, host, 6, trailer_prefix="YTKEY")
    # Mark 6th tape as recycled so we verify it is excluded from visitor inventory & card detail
    recycled = tapes[5]
    recycled.is_recycled = True
    await db_session.commit()

    week = "2026-W50"
    lock_dt = datetime(2026, 12, 13, 20, 0, tzinfo=PARIS)
    before_fog = lock_dt - timedelta(minutes=1)
    after_fog = lock_dt + timedelta(minutes=2)

    await put_draft_lineup(
        db_session,
        user=host,
        slots_payload=[{"room_number": i + 1, "user_card_id": tapes[i].id} for i in range(5)],
        week_key=week,
        now=before_fog.astimezone(timezone.utc),
    )
    await lock_week_lineups(db_session, week_key=week, now=lock_dt.astimezone(timezone.utc))
    await db_session.commit()

    # BEFORE Sunday 20h01 (both 19h59 before lock AND 20h00:30 between lock & fog lift):
    # programming is SECRET and inventory leaks zero Top-5 locks
    for check_time in (before_fog, lock_dt + timedelta(seconds=30)):
        snap_before = await get_island_snapshot(
            db_session, username="fog_host", viewer=viewer, now=check_time
        )
        assert snap_before["programming"]["secret"] is True
        assert snap_before["programming"]["fog_lifted"] is False
        assert snap_before["programming"]["rooms"] == []

        inv_before = await get_island_inventory(
            db_session, username="fog_host", viewer=viewer, now=check_time
        )
        assert len(inv_before) == 5  # recycled tape excluded
        assert all(c.locked_in_top5_week is None for c in inv_before)
        assert all(c.is_locked_for_trade_or_recycle is False for c in inv_before)

    detail_before = await get_island_card_detail(
        db_session, username="fog_host", card_id=tapes[0].id, viewer=viewer, now=before_fog
    )
    assert detail_before.locked_in_top5_week is None
    assert detail_before.is_locked_for_trade_or_recycle is False

    # Recycled card is 404 for visitor
    assert (await client.get(f"/api/islands/fog_host/cards/{recycled.id}", headers=h_viewer)).status_code == 404

    # Visitor cannot mutate host's cards via normal mutation endpoints
    assert (await client.post(f"/api/cards/{tapes[0].id}/recycle", headers=h_viewer)).status_code == 404

    # AFTER Sunday 20h01: programming unveils with trailer_youtube_key included directly
    snap_after = await get_island_snapshot(
        db_session, username="fog_host", viewer=viewer, now=after_fog
    )
    assert snap_after["programming"]["secret"] is False
    assert snap_after["programming"]["fog_lifted"] is True
    rooms = snap_after["programming"]["rooms"]
    assert len(rooms) == 5
    assert [r["room_number"] for r in rooms] == [1, 2, 3, 4, 5]
    assert [r["trailer_youtube_key"] for r in rooms] == [f"YTKEY_{i}" for i in range(1, 6)]

    # After fog lift, locked_in_top5_week is allowed while action lock flag stays False (read-only)
    inv_after = await get_island_inventory(
        db_session, username="fog_host", viewer=viewer, now=after_fog
    )
    assert all(c.locked_in_top5_week == week for c in inv_after)
    assert all(c.is_locked_for_trade_or_recycle is False for c in inv_after)


@pytest.mark.asyncio
async def test_island_timezone_offers_visibility_and_friends_filtering(client, db_session) -> None:
    h_host, host = await _mk_linked_user(client, db_session, "social_host")
    h_mate, mate = await _mk_linked_user(client, db_session, "social_mate")
    h_out, outsider = await _mk_linked_user(client, db_session, "social_outsider")
    _, f2 = await _mk_linked_user(client, db_session, "social_f2")
    _, f3 = await _mk_linked_user(client, db_session, "social_f3")
    _, f4 = await _mk_linked_user(client, db_session, "social_f4")
    _, f5 = await _mk_linked_user(client, db_session, "social_f5")

    host.timezone = "Asia/Tokyo"
    for u in (host, mate, f2, f3, f4, f5):
        u.avatar_json = {"espece": "lapin", "fourrure": 0, "tenue": "aucune"}
    await db_session.commit()

    club = await _mk_club(db_session, host, "Club Social", [mate, f2, f3, f4, f5])

    c_pub, c_club, c_blind = await _mk_tapes(db_session, host, 3)
    now = datetime.now(timezone.utc)
    exp = now + timedelta(hours=48)
    t_pub = Trade(
        share_code="PUB11111",
        initiator_user_id=host.id,
        initiator_card_id=c_pub.id,
        required_rarity="rare",
        audience=TradeAudience.PUBLIC.value,
        status=TradeStatus.OPEN.value,
        expires_at=exp,
    )
    t_club = Trade(
        share_code="CLB22222",
        initiator_user_id=host.id,
        initiator_card_id=c_club.id,
        required_rarity="rare",
        audience=TradeAudience.CLUB.value,
        club_id=club.id,
        status=TradeStatus.OPEN.value,
        expires_at=exp,
    )
    t_blind = Trade(
        share_code="BLD33333",
        initiator_user_id=host.id,
        initiator_card_id=c_blind.id,
        required_rarity="rare",
        audience=TradeAudience.BLIND.value,
        status=TradeStatus.OPEN.value,
        expires_at=exp,
    )
    db_session.add_all([t_pub, t_club, t_blind])
    await db_session.flush()
    c_pub.locked_by_trade_id = t_pub.id
    c_club.locked_by_trade_id = t_club.id
    c_blind.locked_by_trade_id = t_blind.id
    await db_session.commit()

    invited = await client.post(
        "/api/islands/me/invitations", json={"guest_username": "social_outsider"}, headers=h_host
    )
    assert invited.status_code == 201

    # Outsider sees host's Asia/Tokyo timezone, only PUBLIC offer, and max 3 friends (excluding host)
    r_out = await client.get("/api/islands/social_host", headers=h_out)
    assert r_out.status_code == 200
    body_out = r_out.json()
    assert body_out["host"]["timezone"] == "Asia/Tokyo"
    assert [o["share_code"] for o in body_out["offers"]] == ["PUB11111"]
    assert len(body_out["friends"]) == 3
    assert all(f["username"] not in {"social_host", "social_outsider"} for f in body_out["friends"])

    # In outsider's view of host inventory, only the public trade lock is visible (club & blind stripped)
    inv_out = {
        c["id"]: c["locked_by_trade_id"]
        for c in (await client.get("/api/islands/social_host/inventory", headers=h_out)).json()
    }
    assert inv_out[str(c_pub.id)] == str(t_pub.id)
    assert inv_out[str(c_club.id)] is None
    assert inv_out[str(c_blind.id)] is None

    # Club mate sees BOTH public and club offers (never blind), and is strictly excluded from friends
    r_mate = await client.get("/api/islands/social_host", headers=h_mate)
    assert r_mate.status_code == 200
    body_mate = r_mate.json()
    assert {o["share_code"] for o in body_mate["offers"]} == {"PUB11111", "CLB22222"}
    assert len(body_mate["friends"]) == 3
    assert all(f["username"] not in {"social_host", "social_mate"} for f in body_mate["friends"])

    inv_mate = {
        c["id"]: c["locked_by_trade_id"]
        for c in (await client.get("/api/islands/social_host/inventory", headers=h_mate)).json()
    }
    assert inv_mate[str(c_pub.id)] == str(t_pub.id)
    assert inv_mate[str(c_club.id)] == str(t_club.id)
    assert inv_mate[str(c_blind.id)] is None
