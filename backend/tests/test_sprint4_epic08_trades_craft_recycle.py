"""Sprint 4 EPIC-08 tests: 1v1 & Mystery Trades on exact exemplar (boîtier + stickers + rules + decorative),
locked programmation freeze across trade/accept/recycle, auto-cancellation + dual notifications on
Tape Report rarity upgrade, Craft strictly IN_THEATERS (1/day, 20x cost, Standard/0 stickers/no Early Pull),
ARCHIVED recycle at normal rate (no x2.5) with case_tiers multiplier, and shard_ledger audit trail."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import FilmStatus, HoloVariant, ShardLedgerMotif, TradeStatus
from app.models.film import Film, FilmCareerStat, FilmWeeklyStat, ShardLedger
from app.models.game import Trade, UserCard
from app.models.lineup import Lineup, LineupSlot
from app.models.social import Notification
from app.models.user import User
from app.services.cinema_tape_report_service import publish_cinema_tape_report
from app.services.film_pool_service import sync_film_to_short_catalog
from app.services.lineup_service import lock_week_lineups, put_draft_lineup, wednesday_from_week_key


async def _mk_linked_user(
    client: AsyncClient, db: AsyncSession, handle: str, *, shards: int = 3000
) -> tuple[dict[str, str], User]:
    resp = await client.post("/api/auth/guest")
    assert resp.status_code in (200, 201), resp.text
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    uid = uuid.UUID(resp.json()["user"]["id"])
    user = await db.get(User, uid)
    assert user is not None
    user.username = handle
    user.is_guest = False
    user.shards_balance = shards
    await db.commit()
    await db.refresh(user)
    return headers, user


async def _mk_film(
    db: AsyncSession,
    *,
    tmdb_id: int,
    title: str,
    rarity: str = "rare",
    status: str = FilmStatus.IN_THEATERS.value,
) -> Film:
    film = Film(
        tmdb_id=tmdb_id,
        video_id=f"film_{tmdb_id}",
        title=title,
        origin_country="FR",
        genres_json=["DRA", "COM"],
        cast_json=["Omar Sy", "Léa Seydoux", "Pierre Niney"],
        directors_json=["Céline Sciamma"],
        runtime_minutes=112,
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        release_copies=220,
        status=status,
        week_number=2,
        current_rarity=rarity,
        initial_rarity=rarity,
        critic_score=80,
        source="manual",
    )
    db.add(film)
    await db.flush()
    db.add(FilmCareerStat(film_id=film.id))
    await sync_film_to_short_catalog(db, film)
    return film


async def _give_exemplar(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    film: Film,
    case_finish: str = HoloVariant.NONE.value,
    stickers: list[dict] | None = None,
    sticker_params: dict | None = None,
    decorative: list[dict] | None = None,
    pulled_before_release: bool = False,
    rarity_at_pull: str | None = None,
) -> UserCard:
    card = UserCard(
        user_id=user_id,
        video_id=film.video_id,
        film_id=film.id,
        rarity_at_pull=rarity_at_pull or film.current_rarity,
        holo_variant=case_finish,
        case_finish_code=case_finish,
        stickers_json=stickers or [],
        sticker_params_json=sticker_params or {},
        decorative_stickers_json=decorative or [],
        pulled_before_release=pulled_before_release,
    )
    db.add(card)
    await db.flush()
    return card


@pytest.mark.asyncio
async def test_trade_serializes_full_exemplar_and_records_echange_ledger(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    h_alice, alice = await _mk_linked_user(client, db_session, "alice_e8", shards=500)
    h_bob, bob = await _mk_linked_user(client, db_session, "bob_e8", shards=500)

    film_a = await _mk_film(db_session, tmdb_id=8801, title="Anatomie d'une Bobine", rarity="rare")
    film_b = await _mk_film(db_session, tmdb_id=8802, title="Le Dernier Séance", rarity="rare")

    card_a = await _give_exemplar(
        db_session,
        user_id=alice.id,
        film=film_a,
        case_finish=HoloVariant.HOLO_GOLD.value,
        stickers=[
            {"id": "marquee_cameo", "zone": "top_left", "x": 150, "y": 118, "rot": 0.0, "scale": 1.0, "actor_name": "OMAR SY"},
            {"id": "cyanotype_auteur", "zone": "top_right", "x": 616, "y": 118, "rot": 0.0, "scale": 1.0, "director_name": "Justine Triet"},
        ],
        sticker_params={
            "marquee_cameo": {"actor_name": "OMAR SY"},
            "cyanotype_auteur": {"director_name": "Justine Triet"},
        },
        decorative=[{"code": "upgraded", "label": "UPGRADED — was Common"}],
        pulled_before_release=True,
        rarity_at_pull="common",
    )
    card_b = await _give_exemplar(
        db_session,
        user_id=bob.id,
        film=film_b,
        case_finish=HoloVariant.HOLO_FOIL.value,
        stickers=[{"id": "ticket_stub", "zone": "bottom_left", "x": 156, "y": 1018, "rot": 0.0, "scale": 1.0}],
    )
    await db_session.commit()

    # 1. Create trade offer -> full exemplar serialized
    cr = await client.post("/api/trades", json={"initiator_card_id": str(card_a.id)}, headers=h_alice)
    assert cr.status_code == 201, cr.text
    trade_data = cr.json()
    code = trade_data["share_code"]
    assert trade_data["initiator_username"] == "alice_e8"
    ic = trade_data["initiator_card"]
    assert ic is not None
    assert ic["short"]["clean_title"] == "Anatomie d'une Bobine"
    assert ic["rarity_at_pull"] == "common"
    assert ic["case_impact"]["display_name"] == "Gold"
    assert ic["case_impact"]["multi_add"] == pytest.approx(0.4)
    assert ic["pulled_before_release"] is True
    assert any(d.get("code") == "upgraded" for d in ic["decorative_stickers"])
    impacts = {st["code"]: st for st in ic["sticker_impacts"]}
    assert "marquee_cameo" in impacts and impacts["marquee_cameo"]["actor_name"] == "OMAR SY"
    assert "OMAR SY" in impacts["marquee_cameo"]["rule_text"]
    assert "cyanotype_auteur" in impacts and impacts["cyanotype_auteur"]["director_name"] == "Justine Triet"
    assert "Justine Triet" in impacts["cyanotype_auteur"]["rule_text"]

    # 2. Public inspect /api/trades/{code} (powers /t/:code) returns same full exemplar
    insp = await client.get(f"/api/trades/{code}")
    assert insp.status_code == 200
    assert insp.json()["initiator_card"]["case_impact"]["display_name"] == "Gold"

    # 3. Bob proposes counterpart -> recipient_card also serialized
    pr = await client.post(
        f"/api/trades/{code}/propose",
        json={"recipient_card_id": str(card_b.id)},
        headers=h_bob,
    )
    assert pr.status_code == 200, pr.text
    assert pr.json()["recipient_username"] == "bob_e8"
    assert pr.json()["recipient_card"]["case_impact"]["display_name"] == "Foil"

    # 4. Alice accepts -> atomic swap, provenance set, daily trade bonus (+50 Bobines) logged in shard_ledger!
    ac = await client.post(f"/api/trades/{code}/accept", headers=h_alice)
    assert ac.status_code == 200, ac.text
    assert ac.json()["status"] == TradeStatus.COMPLETED.value
    assert ac.json()["bonus_shards"] == 50
    col = await client.post(f"/api/trades/{code}/collect", headers=h_bob)
    assert col.status_code == 200 and col.json()["bonus_shards"] == 50

    await db_session.refresh(alice)
    await db_session.refresh(bob)
    await db_session.refresh(card_a)
    await db_session.refresh(card_b)
    assert card_a.user_id == bob.id
    assert card_a.traded_from_username == "alice_e8"
    assert card_b.user_id == alice.id
    assert card_b.traded_from_username == "bob_e8"
    # 500 + 50 (daily trade bonus) + 100 (first_trade achievement) = 650
    assert alice.shards_balance == 650
    assert bob.shards_balance == 650

    ledger_rows = (
        await db_session.execute(
            select(ShardLedger).where(ShardLedger.motif == ShardLedgerMotif.ECHANGE.value)
        )
    ).scalars().all()
    assert len(ledger_rows) == 2
    assert {r.user_id for r in ledger_rows} == {alice.id, bob.id}
    assert all(r.delta == 50 and r.balance_after == 550 for r in ledger_rows)


@pytest.mark.asyncio
async def test_frozen_lineup_blocks_trade_accept_and_recycle(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    h_alice, alice = await _mk_linked_user(client, db_session, "alice_frz")
    h_bob, bob = await _mk_linked_user(client, db_session, "bob_frz")
    week_key = "2026-W50"

    film1 = await _mk_film(db_session, tmdb_id=8811, title="Gel 1", rarity="rare")
    film2 = await _mk_film(db_session, tmdb_id=8812, title="Gel 2", rarity="rare")

    c_alice = await _give_exemplar(db_session, user_id=alice.id, film=film1)
    c_bob = await _give_exemplar(db_session, user_id=bob.id, film=film2)
    await db_session.commit()

    # Put Alice's card in draft and lock week -> freezes c_alice
    await put_draft_lineup(
        db_session,
        user=alice,
        week_key=week_key,
        slots_payload=[{"room_number": 1, "user_card_id": c_alice.id}],
    )
    await db_session.commit()
    await lock_week_lineups(db_session, week_key=week_key, actor="test", lift_fog_immediately=True)
    await db_session.commit()

    # 1. Create trade on frozen card -> 409
    r_trade = await client.post("/api/trades", json={"initiator_card_id": str(c_alice.id)}, headers=h_alice)
    assert r_trade.status_code == 409

    # 2. Mystery swap on frozen card -> 409
    r_myst = await client.post("/api/trades/mystery", json={"card_id": str(c_alice.id)}, headers=h_alice)
    assert r_myst.status_code == 409

    # 3. Recycle frozen card -> 409
    r_rec = await client.post(f"/api/cards/{c_alice.id}/recycle", headers=h_alice)
    assert r_rec.status_code == 409

    # 4. Propose frozen card as counterpart on Bob's open trade -> 409
    bob_trade = await client.post("/api/trades", json={"initiator_card_id": str(c_bob.id)}, headers=h_bob)
    assert bob_trade.status_code == 201
    code = bob_trade.json()["share_code"]
    r_prop = await client.post(
        f"/api/trades/{code}/propose",
        json={"recipient_card_id": str(c_alice.id)},
        headers=h_alice,
    )
    assert r_prop.status_code == 409

    # 5. Even if a trade was PENDING_CONFIRM and a card gets frozen before accept -> accept returns 409!
    c_alice_free = await _give_exemplar(db_session, user_id=alice.id, film=film1)
    await db_session.commit()
    r_prop_ok = await client.post(
        f"/api/trades/{code}/propose",
        json={"recipient_card_id": str(c_alice_free.id)},
        headers=h_alice,
    )
    assert r_prop_ok.status_code == 200
    c_alice_free.locked_in_top5_week = week_key
    await db_session.commit()
    r_acc_blocked = await client.post(f"/api/trades/{code}/accept", headers=h_bob)
    assert r_acc_blocked.status_code == 409


@pytest.mark.asyncio
async def test_rarity_upgrade_at_tape_report_cancels_trades_and_notifies_both(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    h_alice, alice = await _mk_linked_user(client, db_session, "alice_upg")
    h_bob, bob = await _mk_linked_user(client, db_session, "bob_upg")
    week_key = "2026-W51"
    wed = wednesday_from_week_key(week_key)

    film_rising = await _mk_film(db_session, tmdb_id=8821, title="Sleeper Hit", rarity="common")
    film_other = await _mk_film(db_session, tmdb_id=8822, title="Film Calme", rarity="common")

    c_a = await _give_exemplar(db_session, user_id=alice.id, film=film_rising)
    c_b = await _give_exemplar(db_session, user_id=bob.id, film=film_other)
    await db_session.commit()

    cr = await client.post("/api/trades", json={"initiator_card_id": str(c_a.id)}, headers=h_alice)
    assert cr.status_code == 201
    code = cr.json()["share_code"]
    pr = await client.post(f"/api/trades/{code}/propose", json={"recipient_card_id": str(c_b.id)}, headers=h_bob)
    assert pr.status_code == 200

    # Film reaches Rank #2 at Tape Report -> upgrades Common -> Legendary!
    db_session.add(
        FilmWeeklyStat(
            film_id=film_rising.id,
            week_key=week_key,
            week_start_date=wed,
            entrees=420_000,
            salles=500,
            rank=2,
        )
    )
    await db_session.commit()

    pub = await publish_cinema_tape_report(db_session, week_key=week_key, actor="admin")
    await db_session.commit()
    assert pub["cancelled_trades"] >= 1

    t_row = (await db_session.execute(select(Trade).where(Trade.share_code == code))).scalar_one()
    assert t_row.status == TradeStatus.CANCELLED.value
    await db_session.refresh(c_a)
    await db_session.refresh(c_b)
    assert c_a.locked_by_trade_id is None
    assert c_b.locked_by_trade_id is None

    notifs = (
        await db_session.execute(
            select(Notification).where(
                Notification.user_id.in_([alice.id, bob.id]),
                Notification.kind == "trade_offer",
                Notification.video_id == film_rising.video_id,
            )
        )
    ).scalars().all()
    assert {n.user_id for n in notifs} == {alice.id, bob.id}


@pytest.mark.asyncio
async def test_craft_in_theaters_only_daily_cap_plain_exemplar_and_ledger(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user = await _mk_linked_user(client, db_session, "crafter_e8", shards=6000)
    user.pity_epic = 12
    user.pity_legendary = 33
    await db_session.commit()

    f_in = await _mk_film(db_session, tmdb_id=8831, title="En Salle Rare", rarity="rare", status=FilmStatus.IN_THEATERS.value)
    f_up = await _mk_film(db_session, tmdb_id=8832, title="Mercredi Prochain", rarity="common", status=FilmStatus.UPCOMING.value)
    f_post = await _mk_film(db_session, tmdb_id=8833, title="Reporté", rarity="epic", status=FilmStatus.POSTPONED.value)
    f_arch = await _mk_film(db_session, tmdb_id=8834, title="Archivé", rarity="legendary", status=FilmStatus.ARCHIVED.value)
    f_iconic = await _mk_film(db_session, tmdb_id=8835, title="Iconic En Salle", rarity="iconic", status=FilmStatus.IN_THEATERS.value)
    await db_session.commit()

    # Before meeting Émile: status reports has_met_emile=False and POST /api/cards/craft rejects with 409
    st_before = await client.get("/api/cards/craft/status", headers=headers)
    assert st_before.status_code == 200
    assert st_before.json()["has_met_emile"] is False
    assert st_before.json()["can_craft_today"] is False
    locked = await client.post("/api/cards/craft", json={"film_id": str(f_in.id)}, headers=headers)
    assert locked.status_code == 409

    # Meet Émile (receive headphones) -> unlocks the workshop
    meet = await client.post("/api/cabin/headphones", headers=headers)
    assert meet.status_code == 200

    # Status lists IN_THEATERS + UPCOMING across all 7 rarities with the recalibrated Bobines schedule
    st = await client.get("/api/cards/craft/status", headers=headers)
    assert st.status_code == 200
    st_data = st.json()
    assert st_data["has_met_emile"] is True
    assert st_data["can_craft_today"] is True
    assert st_data["daily_limit"] is None
    assert st_data["costs_by_rarity"] == {
        "common": 100,
        "uncommon": 200,
        "rare": 400,
        "epic": 750,
        "legendary": 1500,
        "mythic": 3000,
        "iconic": 5000,
    }
    listed_ids = {f["film_id"] for f in st_data["films"]}
    assert str(f_in.id) in listed_ids
    assert str(f_up.id) in listed_ids
    assert str(f_iconic.id) in listed_ids
    assert str(f_post.id) not in listed_ids
    assert str(f_arch.id) not in listed_ids

    # Reject POSTPONED and ARCHIVED
    for bad_film in (f_post, f_arch):
        bad = await client.post("/api/cards/craft", json={"film_id": str(bad_film.id)}, headers=headers)
        assert bad.status_code == 400, f"Expected 400 for {bad_film.title}, got {bad.status_code}"

    # Craft IN_THEATERS Rare -> 400 Bobines, Standard case, 0 bonus stickers, SubBadger™ decorative sticker, no Early Pull, pity untouched
    ok = await client.post("/api/cards/craft", json={"film_id": str(f_in.id)}, headers=headers)
    assert ok.status_code == 200, ok.text
    res = ok.json()
    assert res["cost_shards"] == 400
    assert res["new_shards_balance"] == 5600
    card = res["card"]
    assert card["holo_variant"] == HoloVariant.NONE.value
    assert card["case_tier"] == 0
    assert card["stickers"] == []
    assert card["sticker_impacts"] == []
    assert card["decorative_stickers"] == [{"code": "sub_badger", "label": "Sticker promo SubBadger™"}]
    assert card["pulled_before_release"] is False
    assert card["is_early_pull"] is False
    assert card["acquisition_source"] == "craft"

    await db_session.refresh(user)
    assert user.pity_epic == 12
    assert user.pity_legendary == 33

    # Ledger entry recorded with motif 'craft'
    ledger = (
        await db_session.execute(
            select(ShardLedger).where(
                ShardLedger.user_id == user.id,
                ShardLedger.motif == ShardLedgerMotif.CRAFT.value,
            )
        )
    ).scalar_one()
    assert ledger.delta == -400
    assert ledger.balance_after == 5600
    assert ledger.ref_id == card["id"]

    # No daily limit: can craft UPCOMING Common (100 Bobines) and IN_THEATERS Iconic (5000 Bobines) the same day
    ok_up = await client.post("/api/cards/craft", json={"film_id": str(f_up.id)}, headers=headers)
    assert ok_up.status_code == 200, ok_up.text
    assert ok_up.json()["cost_shards"] == 100
    assert ok_up.json()["card"]["pulled_before_release"] is False
    assert ok_up.json()["card"]["decorative_stickers"] == [{"code": "sub_badger", "label": "Sticker promo SubBadger™"}]

    ok_iconic = await client.post("/api/cards/craft", json={"film_id": str(f_iconic.id)}, headers=headers)
    assert ok_iconic.status_code == 200, ok_iconic.text
    assert ok_iconic.json()["cost_shards"] == 5000
    assert ok_iconic.json()["new_shards_balance"] == 500


@pytest.mark.asyncio
async def test_recycle_archived_no_2_5x_bonus_uses_case_tiers_and_logs_ledger(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user = await _mk_linked_user(client, db_session, "recycler_e8", shards=100)

    f_arch = await _mk_film(
        db_session, tmdb_id=8841, title="Vieux Classique", rarity="rare", status=FilmStatus.ARCHIVED.value
    )
    # Rare base = 25, Gold tier recycle_multiplier = 5.0 -> 25 * 5 = 125 (NO x2.5 = 312!)
    c_arch_gold = await _give_exemplar(
        db_session,
        user_id=user.id,
        film=f_arch,
        case_finish=HoloVariant.HOLO_GOLD.value,
    )
    await db_session.commit()

    rec = await client.post(f"/api/cards/{c_arch_gold.id}/recycle", headers=headers)
    assert rec.status_code == 200, rec.text
    data = rec.json()
    assert data["shards_awarded"] == 125
    assert data["was_lost_media"] is False
    assert data["new_shards_balance"] == 225

    ledger = (
        await db_session.execute(
            select(ShardLedger).where(
                ShardLedger.user_id == user.id,
                ShardLedger.motif == ShardLedgerMotif.RECYCLAGE.value,
                ShardLedger.ref_id == str(c_arch_gold.id),
            )
        )
    ).scalar_one()
    assert ledger.delta == 125
    assert ledger.balance_after == 225


@pytest.mark.asyncio
async def test_bulk_recycle_keeps_selected_combo_awards_exact_shards_and_enforces_locks(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    headers, user = await _mk_linked_user(client, db_session, "bulk_rec_u1", shards=100)
    other_headers, other_user = await _mk_linked_user(client, db_session, "bulk_rec_u2", shards=0)

    film = await _mk_film(db_session, tmdb_id=8851, title="Vingt Fois Le Film", rarity="common")
    other_film = await _mk_film(db_session, tmdb_id=8852, title="Autre Film", rarity="rare")

    # 5 standard copies (5 Bobines each = 25), 1 foil copy (5 * 2 = 10), 1 kept gold+sticker copy
    standards = [
        await _give_exemplar(db_session, user_id=user.id, film=film, case_finish=HoloVariant.NONE.value)
        for _ in range(5)
    ]
    foil_copy = await _give_exemplar(
        db_session, user_id=user.id, film=film, case_finish=HoloVariant.HOLO_FOIL.value
    )
    kept_gold_sticker = await _give_exemplar(
        db_session,
        user_id=user.id,
        film=film,
        case_finish=HoloVariant.HOLO_GOLD.value,
        stickers=[{"id": "ticket_stub", "zone": "bottom_left", "x": 156, "y": 1018, "rot": 0.0, "scale": 1.0}],
    )
    locked_copy = await _give_exemplar(
        db_session, user_id=user.id, film=film, case_finish=HoloVariant.NONE.value
    )
    locked_copy.locked_in_top5_week = "2026-W50"

    # Unrelated film owned by user, plus card owned by another user
    await _give_exemplar(db_session, user_id=user.id, film=other_film, case_finish=HoloVariant.NONE.value)
    foreign_card = await _give_exemplar(
        db_session, user_id=other_user.id, film=film, case_finish=HoloVariant.NONE.value
    )
    await db_session.commit()

    # Inventory filter by video_id returns only copies of `film`
    inv_res = await client.get(f"/api/inventory?video_id={film.video_id}&limit=500", headers=headers)
    assert inv_res.status_code == 200, inv_res.text
    inv_items = inv_res.json()
    assert len(inv_items) == 8
    assert all(item["video_id"] == film.video_id for item in inv_items)

    # Atomic rejection if batch includes a frozen copy -> nothing recycled
    bad_locked = await client.post(
        "/api/cards/recycle/bulk",
        json={"card_ids": [str(standards[0].id), str(locked_copy.id)]},
        headers=headers,
    )
    assert bad_locked.status_code == 409

    # Atomic rejection if batch includes another user's card -> 404, nothing recycled
    bad_foreign = await client.post(
        "/api/cards/recycle/bulk",
        json={"card_ids": [str(standards[0].id), str(foreign_card.id)]},
        headers=headers,
    )
    assert bad_foreign.status_code == 404

    # Recycle all 5 standard copies + 1 foil copy in one batch, keeping gold+sticker and locked copy
    batch_ids = [str(c.id) for c in standards] + [str(foil_copy.id), str(standards[0].id)]  # includes duplicate ID
    res = await client.post(
        "/api/cards/recycle/bulk",
        json={"card_ids": batch_ids},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    payload = res.json()
    assert payload["recycled_count"] == 6
    assert len(payload["recycled_card_ids"]) == 6
    # Common = 5 Bobines; Foil multiplier = 1.5 -> round(5 * 1.5) = 8 -> 5*5 + 8 = 33
    assert payload["total_shards_awarded"] == 33
    assert payload["new_shards_balance"] == 133
    # Global remaining copies of `film`: kept_gold_sticker + locked_copy + foreign_card = 3
    assert payload["copies_left_by_video"][film.video_id] == 3

    # Verify kept copy is still active, recycled copies are marked recycled, ledger has 6 entries
    await db_session.refresh(kept_gold_sticker)
    assert kept_gold_sticker.is_recycled is False
    for c in standards + [foil_copy]:
        await db_session.refresh(c)
        assert c.is_recycled is True

    ledgers = (
        await db_session.execute(
            select(ShardLedger)
            .where(
                ShardLedger.user_id == user.id,
                ShardLedger.motif == ShardLedgerMotif.RECYCLAGE.value,
            )
            .order_by(ShardLedger.balance_after.asc())
        )
    ).scalars().all()
    assert len(ledgers) == 6
    assert sum(entry.delta for entry in ledgers) == 33
    assert ledgers[-1].balance_after == 133

    # Re-recycling any already-recycled card returns 409
    again = await client.post(
        "/api/cards/recycle/bulk",
        json={"card_ids": [str(standards[0].id)]},
        headers=headers,
    )
    assert again.status_code == 409

    # Sanity check: other_user still owns foreign_card untouched
    inv_other = await client.get(f"/api/inventory?video_id={film.video_id}", headers=other_headers)
    assert inv_other.status_code == 200
    assert len(inv_other.json()) == 1
