"""End-to-end Sprint 2 integration tests: Lineup (5 fixed rooms), Tuesday 17h lock,
air-tightness, staged preview, idempotent Tape Report publication, rarity upgrades
(`UPGRADED — was X`), archival (`DERNIÈRE SÉANCE`), post-correction recalc (no downgrade,
Thibaut A2), auto-renewal, and Playtest M§20 dashboard (EPIC-04, EPIC-05, E9-S1)."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import FilmStatus, HoloVariant, Rarity
from app.models.film import Film, FilmCareerStat
from app.models.game import Trade, UserCard
from app.models.social import Notification, PushNotification
from app.models.user import User
from app.services.film_pool_service import sync_film_to_short_catalog


async def _create_user_and_auth(client: AsyncClient, username: str) -> tuple[dict[str, str], str]:
    resp = await client.post("/api/auth/guest")
    assert resp.status_code in (200, 201), resp.text
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    me = await client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    uid = me.json()["id"]
    return headers, uid


async def _seed_film(
    db: AsyncSession,
    *,
    tmdb_id: int,
    title: str,
    country: str = "FR",
    genres: list[str] | None = None,
    copies: int = 200,
    runtime: int = 115,
    rarity: str = "common",
    status: str = FilmStatus.IN_THEATERS.value,
    week_number: int = 2,
    critic_score: int = 78,
) -> Film:
    film = Film(
        tmdb_id=tmdb_id,
        video_id=f"film_{tmdb_id}",
        title=title,
        origin_country=country,
        genres_json=genres or ["COM"],
        cast_json=[f"Actor {tmdb_id}A", f"Actor {tmdb_id}B", f"Actor {tmdb_id}C"],
        directors_json=[f"Director {tmdb_id}"],
        runtime_minutes=runtime,
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        release_copies=copies,
        status=status,
        week_number=week_number,
        current_rarity=rarity,
        initial_rarity=rarity,
        critic_score=critic_score,
        source="manual",
    )
    db.add(film)
    await db.flush()
    db.add(FilmCareerStat(film_id=film.id))
    await sync_film_to_short_catalog(db, film)
    return film


async def _give_card(
    db: AsyncSession,
    *,
    user_id: uuid.UUID,
    film: Film,
    case_finish: str = HoloVariant.NONE.value,
    stickers: list[dict] | None = None,
) -> UserCard:
    card = UserCard(
        user_id=user_id,
        video_id=film.video_id,
        film_id=film.id,
        rarity_at_pull=film.current_rarity,
        holo_variant=case_finish,
        case_finish_code=case_finish,
        stickers_json=stickers or [],
    )
    db.add(card)
    await db.flush()
    return card


@pytest.mark.asyncio
async def test_sprint2_full_weekly_loop_lock_publish_upgrades_recalc_and_metrics(
    client: AsyncClient,
    db_session: AsyncSession,
    admin_headers: dict[str, str],
) -> None:
    # 1. Create 2 players & 6 films (5 active FR comedies + 1 ARCHIVED)
    p1_headers, p1_id = await _create_user_and_auth(client, "alice")
    p2_headers, p2_id = await _create_user_and_auth(client, "bob")
    p1_uuid = uuid.UUID(p1_id)
    p2_uuid = uuid.UUID(p2_id)

    films = [
        await _seed_film(db_session, tmdb_id=90001, title="Comédie FR #1", country="FR", genres=["COM"], copies=180, rarity="common"),
        await _seed_film(db_session, tmdb_id=90002, title="Comédie FR #2", country="FR", genres=["COM"], copies=210, rarity="common"),
        await _seed_film(db_session, tmdb_id=90003, title="Comédie FR #3", country="FR", genres=["COM"], copies=150, rarity="uncommon"),
        await _seed_film(db_session, tmdb_id=90004, title="Comédie FR #4", country="FR", genres=["COM"], copies=240, rarity="common"),
        await _seed_film(db_session, tmdb_id=90005, title="Comédie FR #5", country="FR", genres=["COM"], copies=260, rarity="common"),
        await _seed_film(db_session, tmdb_id=90006, title="Vieux Film Archivé", country="FR", genres=["DRA"], status=FilmStatus.ARCHIVED.value),
    ]

    p1_cards = [
        await _give_card(
            db_session,
            user_id=p1_uuid,
            film=films[0],
            case_finish=HoloVariant.HOLO_GOLD.value,  # +0.4 multi
            stickers=[{"id": "ticket_stub", "zone": "top_left", "x": 150, "y": 118, "rot": 0.0, "scale": 1.0}],
        ),
        await _give_card(db_session, user_id=p1_uuid, film=films[1]),
        await _give_card(db_session, user_id=p1_uuid, film=films[2]),
        await _give_card(db_session, user_id=p1_uuid, film=films[3]),
        await _give_card(db_session, user_id=p1_uuid, film=films[4]),
        await _give_card(db_session, user_id=p1_uuid, film=films[0]),  # duplicate film for dup rejection test
        await _give_card(db_session, user_id=p1_uuid, film=films[5]),  # ARCHIVED film for rejection test
    ]
    p2_cards = [
        await _give_card(db_session, user_id=p2_uuid, film=films[0]),
        await _give_card(db_session, user_id=p2_uuid, film=films[1]),
        await _give_card(db_session, user_id=p2_uuid, film=films[2]),
    ]
    # Give p2 an extra card of film[0] locked in an OPEN trade to verify trade cancellation on rarity upgrade!
    p2_trade_card = await _give_card(db_session, user_id=p2_uuid, film=films[0])
    open_trade = Trade(
        initiator_user_id=p2_uuid,
        initiator_card_id=p2_trade_card.id,
        desired_video_id=films[1].video_id,
        required_rarity=Rarity.COMMON.value,
        expires_at=datetime(2027, 1, 1, tzinfo=timezone.utc),
    )
    db_session.add(open_trade)
    await db_session.flush()
    p2_trade_card.locked_by_trade_id = open_trade.id
    film_ids = [f.id for f in films]
    p1_card_ids = [c.id for c in p1_cards]
    open_trade_id = open_trade.id
    await db_session.commit()

    week_key = "2026-W50"

    # 2. E4-S2: Validation rejections (duplicate film & ARCHIVED)
    r_dup = await client.put(
        "/api/lineup/draft",
        headers=p1_headers,
        json={
            "week_key": week_key,
            "slots": [
                {"room_number": 1, "user_card_id": str(p1_cards[0].id)},
                {"room_number": 2, "user_card_id": str(p1_cards[5].id)},  # same film_0!
            ],
        },
    )
    assert r_dup.status_code == 422

    r_arch = await client.put(
        "/api/lineup/draft",
        headers=p1_headers,
        json={
            "week_key": week_key,
            "slots": [{"room_number": 3, "user_card_id": str(p1_cards[6].id)}],
        },
    )
    assert r_arch.status_code == 422

    # 3. E4-S2: Valid 5-room draft for P1 (Exception Culturelle +1.0, Quinte COM +1.0, Gold +0.4, ticket_stub +0.1 -> 3.5x)
    r_p1 = await client.put(
        "/api/lineup/draft",
        headers=p1_headers,
        json={
            "week_key": week_key,
            "slots": [
                {"room_number": i + 1, "user_card_id": str(p1_cards[i].id)}
                for i in range(5)
            ],
        },
    )
    assert r_p1.status_code == 200, r_p1.text
    draft_data = r_p1.json()
    assert len(draft_data["rooms"]) == 5
    assert [rm["room_number"] for rm in draft_data["rooms"]] == [1, 2, 3, 4, 5]
    combo_codes = {c["code"] for c in draft_data["preview"]["combos"]}
    assert combo_codes == {"exception_culturelle", "quinte_de_genre"}
    assert draft_data["preview"]["static_total_multi"] == pytest.approx(3.5)
    # Strictly no chips leaked
    assert "total_chips" not in draft_data["preview"]

    # P2 puts cards ONLY in rooms 2, 4, 5 to verify fixed room numbers stay fixed!
    r_p2 = await client.put(
        "/api/lineup/draft",
        headers=p2_headers,
        json={
            "week_key": week_key,
            "slots": [
                {"room_number": 2, "user_card_id": str(p2_cards[0].id)},
                {"room_number": 4, "user_card_id": str(p2_cards[1].id)},
                {"room_number": 5, "user_card_id": str(p2_cards[2].id)},
            ],
        },
    )
    assert r_p2.status_code == 200
    assert r_p2.json()["rooms"][0]["slot"] is None  # room 1 empty
    assert r_p2.json()["rooms"][1]["slot"]["video_id"] == films[0].video_id  # room 2 filled
    assert r_p2.json()["rooms"][2]["slot"] is None  # room 3 empty

    # 4. E4-S3: Atomic Tuesday 17h00 Lock (fog NOT lifted immediately first)
    r_lock = await client.post(
        f"/api/admin/lineups/weeks/{week_key}/lock",
        headers=admin_headers,
        json={"lift_fog_immediately": False},
    )
    assert r_lock.status_code == 200, r_lock.text
    lock_res = r_lock.json()
    assert lock_res["already_locked"] is False
    assert lock_res["locked_count"] == 2
    assert lock_res["frozen_cards_count"] == 8  # 5 + 3

    # Verify cards are frozen for recycling!
    r_rec = await client.post(
        f"/api/cards/{p1_cards[0].id}/recycle",
        headers=p1_headers,
    )
    assert r_rec.status_code in (400, 409, 422)

    # Verify fog is NOT lifted yet
    r_align_before = await client.get(f"/api/lineup/weeks/{week_key}/alignment", headers=p1_headers)
    assert r_align_before.status_code == 200
    assert r_align_before.json()["fog_lifted"] is False
    assert r_align_before.json()["films"] == {}

    # Verify player can STILL place the same locked exemplar in NEXT week's draft (2026-W51, M§8)
    r_next = await client.put(
        "/api/lineup/draft",
        headers=p1_headers,
        json={
            "week_key": "2026-W51",
            "slots": [{"room_number": 1, "user_card_id": str(p1_cards[0].id)}],
        },
    )
    assert r_next.status_code == 200

    # 5. E5-S1: Stage Wednesday weekly stats (UNPUBLISHED) & verify TOTAL AIRTIGHTNESS
    r_stage = await client.post(
        "/api/admin/pool/weekly-stats",
        headers=admin_headers,
        json={
            "week_key": week_key,
            "week_start_date": "2026-12-09",
            "session_duration_seconds": 420,
            "rows": [
                {"film_id": str(films[0].id), "entrees": 450_000, "salles": 400, "rank": 2},   # 350 + 150 = 500 -> Top 3 -> Legendary!
                {"film_id": str(films[1].id), "entrees": 200_000, "salles": 300, "rank": 8},   # 250 + 100 = 350 -> Top 10 -> Epic!
                {"film_id": str(films[2].id), "entrees": 90_000, "salles": 200, "rank": 15},   # 160 + 50  = 210 -> Top 20 -> Rare!
                {"film_id": str(films[3].id), "entrees": 40_000, "salles": 150, "rank": 25},   # 90 + 0    = 90
                {"film_id": str(films[4].id), "entrees": 15_000, "salles": 80, "rank": None},  # 60 + 0    = 60
            ],
        },
    )
    assert r_stage.status_code == 200, r_stage.text

    # Admin staged preview shows simulated scores & pending upgrades
    r_prev = await client.get(
        f"/api/admin/tape-report/weeks/{week_key}/preview",
        headers=admin_headers,
    )
    assert r_prev.status_code == 200, r_prev.text
    prev_data = r_prev.json()
    assert prev_data["is_already_published"] is False
    assert prev_data["locked_lineups_count"] == 2
    # P1 chips = 500 + 350 + 210 + 90 + 60 = 1210; multi = 3.5; score = round(1210 * 3.5) = 4235
    p1_prev = next(p for p in prev_data["player_previews"] if p["user_id"] == p1_id)
    assert p1_prev["total_chips"] == 1210
    assert p1_prev["final_score"] == 4235
    assert len(prev_data["pending_upgrades"]) == 3
    assert any(u["new_rarity"] == "legendary" and u["open_trades_to_cancel"] == 1 for u in prev_data["pending_upgrades"])

    # AIRTIGHTNESS CHECK: Player MUST see waiting state & ZERO scores before publish!
    r_tr_wait = await client.get(f"/api/tape-report/weeks/{week_key}", headers=p1_headers)
    assert r_tr_wait.status_code == 200
    assert r_tr_wait.json()["published"] is False
    assert "lineup_score" not in r_tr_wait.json()

    r_cur_before = await client.get("/api/lineup/current", headers=p1_headers)
    assert r_cur_before.status_code == 200
    assert r_cur_before.json()["in_theaters"]["week_key"] == week_key
    assert r_cur_before.json()["latest_published_report"] is None

    # 6. E5-S1 & E5-S2: Validate & Publish Tape Report (idempotent)
    r_pub = await client.post(
        f"/api/admin/tape-report/weeks/{week_key}/publish",
        headers=admin_headers,
        json={},
    )
    assert r_pub.status_code == 200, r_pub.text
    pub_data = r_pub.json()
    assert pub_data["already_published"] is False
    assert pub_data["scored_lineups"] == 2
    assert pub_data["unfrozen_cards"] == 8
    assert pub_data["cancelled_trades"] == 1
    assert len(pub_data["upgrades"]) == 3
    assert len(pub_data["archives"]) == 1

    # Idempotency check: second publish returns `already_published: True` without duplicating pushes
    r_pub2 = await client.post(
        f"/api/admin/tape-report/weeks/{week_key}/publish",
        headers=admin_headers,
        json={},
    )
    assert r_pub2.status_code == 200
    assert r_pub2.json()["already_published"] is True

    db_session.expire_all()
    pushes = (
        await db_session.execute(select(PushNotification).where(PushNotification.user_id == p1_uuid))
    ).scalars().all()
    assert len(pushes) == 1

    # Verify rarity upgrades, `UPGRADED — was X`, `DERNIÈRE SÉANCE`, trade cancelled, and cards unfrozen!
    f0 = await db_session.get(Film, film_ids[0])
    f1 = await db_session.get(Film, film_ids[1])
    f2 = await db_session.get(Film, film_ids[2])
    assert f0 is not None and f0.current_rarity == "legendary"
    assert f1 is not None and f1.current_rarity == "epic"
    assert f2 is not None and f2.current_rarity == "rare"

    c0 = await db_session.get(UserCard, p1_card_ids[0])
    assert c0 is not None
    assert c0.locked_in_top5_week is None
    assert any(
        d.get("code") == "upgraded" and d.get("label") == "UPGRADED — was Common"
        for d in (c0.decorative_stickers_json or [])
    )
    # Bonus stickers untouched (strict separation M§5.4)
    assert len(c0.stickers_json) == 1 and c0.stickers_json[0]["id"] == "ticket_stub"

    c_arch = await db_session.get(UserCard, p1_card_ids[6])
    assert c_arch is not None
    assert any(
        d.get("code") == "derniere_seance" and "DERNIÈRE SÉANCE" in str(d.get("label", ""))
        for d in (c_arch.decorative_stickers_json or [])
    )

    tr_after = await db_session.get(Trade, open_trade_id)
    assert tr_after is not None and tr_after.status == "cancelled"

    # Player reads published Tape Report (E5-S4)
    r_tr = await client.get(f"/api/tape-report/weeks/{week_key}", headers=p1_headers)
    assert r_tr.status_code == 200, r_tr.text
    tr_data = r_tr.json()
    assert tr_data["published"] is True
    assert tr_data["lineup_score"]["final_score"] == 4235
    assert tr_data["lineup_score"]["rank_position"] == 1
    assert tr_data["lineup_score"]["percentile_rank"] == 50.0  # 1 of 2
    assert len(tr_data["collection_events"]["upgrades"]) == 3
    assert len(tr_data["collection_events"]["archives"]) == 1

    # 7. E5-S3: Post-publication correction & Recalc — Thibaut A2: NEVER DOWNGRADE!
    # Suppose film[0]'s rank was mistakenly entered as #2 and corrected to #25 (entrees 450k -> 35k)
    r_corr = await client.post(
        "/api/admin/pool/weekly-stats",
        headers=admin_headers,
        json={
            "week_key": week_key,
            "week_start_date": "2026-12-09",
            "rows": [
                {"film_id": str(film_ids[0]), "entrees": 35_000, "salles": 120, "rank": 25},
            ],
        },
    )
    assert r_corr.status_code == 200
    assert r_corr.json()["post_publication_edits"] == 1

    r_recalc = await client.post(
        f"/api/admin/tape-report/weeks/{week_key}/recalculate",
        headers=admin_headers,
        json={"notes": "Correction erreur rang film #1"},
    )
    assert r_recalc.status_code == 200, r_recalc.text
    rec_data = r_recalc.json()
    assert rec_data["recalc_count"] == 1
    assert len(rec_data["recalc_deltas"]) == 2  # both P1 and P2 impacted!

    # STRICT CHECK Thibaut A2: film[0] MUST STAY `legendary` (never downgrade!)
    db_session.expire_all()
    f0_after = await db_session.get(Film, film_ids[0])
    assert f0_after is not None and f0_after.current_rarity == "legendary"

    # Impacted player received a correction notification
    corr_notifs = (
        await db_session.execute(
            select(Notification).where(
                Notification.user_id == p1_uuid,
                Notification.kind == "tape_report_correction",
            )
        )
    ).scalars().all()
    assert len(corr_notifs) == 1

    # New score reflected in player Tape Report: film[0] went from 500 -> 90 chips (-410 -> 800 * 3.5 = 2800)
    r_tr_after = await client.get(f"/api/tape-report/weeks/{week_key}", headers=p1_headers)
    assert r_tr_after.json()["lineup_score"]["final_score"] == 2800
    assert r_tr_after.json()["recalc_count"] == 1

    # 8. E4-S3: Auto-renewal on W51 for P2 (who did NOT submit a draft for W51)
    r_lock_w51 = await client.post(
        "/api/admin/lineups/weeks/2026-W51/lock",
        headers=admin_headers,
        json={"lift_fog_immediately": True},
    )
    assert r_lock_w51.status_code == 200
    assert r_lock_w51.json()["locked_drafts_count"] == 1  # P1 submitted a draft
    assert r_lock_w51.json()["auto_renewed_count"] == 1   # P2 auto-renewed!

    # Fog lifted immediately for W51 -> alignment % visible!
    r_align_w51 = await client.get("/api/lineup/weeks/2026-W51/alignment", headers=p1_headers)
    assert r_align_w51.status_code == 200
    assert r_align_w51.json()["fog_lifted"] is True
    assert r_align_w51.json()["films"][str(film_ids[0])]["pct"] == 100.0

    # 9. E9-S1: Config versioning & Playtest M§20 dashboard
    r_cfg = await client.put(
        "/api/admin/config/weekly_metric",
        headers=admin_headers,
        json={
            "value_json": {
                "metric": "entrees",
                "entrees_tiers": [{"min": 0, "chips": 60}],
                "seances_tiers": [{"min": 0, "chips": 60}],
                "top20_bonus": {"1": 200, "2-3": 150, "4-10": 100, "11-20": 50},
            }
        },
    )
    assert r_cfg.status_code == 200
    assert r_cfg.json()["config_version"] == "v2"

    r_dash = await client.get("/api/admin/playtest/metrics", headers=admin_headers)
    assert r_dash.status_code == 200, r_dash.text
    dash = r_dash.json()
    assert dash["config_version"] == "v2"
    assert dash["operational_totals"]["total_manual_entry_duration_seconds"] >= 420
    assert dash["operational_totals"]["total_post_publish_corrections_count"] >= 2
    assert len(dash["weekly_metrics"]) >= 1
    w50_m = next(w for w in dash["weekly_metrics"] if w["week_key"] == week_key)
    assert w50_m["total_lineups"] == 2
    assert w50_m["small_film_top5_pct"] is not None


@pytest.mark.asyncio
async def test_put_draft_lineup_sequential_updates_return_fresh_slots(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    """Regression test: sequential PUT /api/lineup/draft calls must immediately return fresh slots
    (never stale slots cached in SQLAlchemy's session when `expire_on_commit=False`)."""
    headers, uid = await _create_user_and_auth(client, "charlie")
    user_uuid = uuid.UUID(uid)

    film_a = await _seed_film(db_session, tmdb_id=91001, title="Film A", country="FR", genres=["DRA"])
    film_b = await _seed_film(db_session, tmdb_id=91002, title="Film B", country="US", genres=["COM"])
    card_a = await _give_card(db_session, user_id=user_uuid, film=film_a)
    card_b = await _give_card(db_session, user_id=user_uuid, film=film_b)
    await db_session.commit()

    week_key = "2026-W50"

    def _room_map(payload: dict) -> dict[int, str | None]:
        return {
            r["room_number"]: (r["slot"]["user_card_id"] if r["slot"] else None)
            for r in payload["rooms"]
        }

    # 1. Room 1 = A
    r1 = await client.put(
        "/api/lineup/draft",
        headers=headers,
        json={"week_key": week_key, "slots": [{"room_number": 1, "user_card_id": str(card_a.id)}]},
    )
    assert r1.status_code == 200, r1.text
    assert _room_map(r1.json()) == {1: str(card_a.id), 2: None, 3: None, 4: None, 5: None}

    # 2. Room 1 = A, Room 2 = B
    r2 = await client.put(
        "/api/lineup/draft",
        headers=headers,
        json={
            "week_key": week_key,
            "slots": [
                {"room_number": 1, "user_card_id": str(card_a.id)},
                {"room_number": 2, "user_card_id": str(card_b.id)},
            ],
        },
    )
    assert r2.status_code == 200, r2.text
    assert _room_map(r2.json()) == {1: str(card_a.id), 2: str(card_b.id), 3: None, 4: None, 5: None}

    # 3. Move B from Room 2 to Room 4 (Room 1 = A, Room 4 = B)
    r3 = await client.put(
        "/api/lineup/draft",
        headers=headers,
        json={
            "week_key": week_key,
            "slots": [
                {"room_number": 1, "user_card_id": str(card_a.id)},
                {"room_number": 2, "user_card_id": None},
                {"room_number": 4, "user_card_id": str(card_b.id)},
            ],
        },
    )
    assert r3.status_code == 200, r3.text
    assert _room_map(r3.json()) == {1: str(card_a.id), 2: None, 3: None, 4: str(card_b.id), 5: None}

    # 4. Clear Room 1 (only Room 4 = B)
    r4 = await client.put(
        "/api/lineup/draft",
        headers=headers,
        json={
            "week_key": week_key,
            "slots": [
                {"room_number": 1, "user_card_id": None},
                {"room_number": 4, "user_card_id": str(card_b.id)},
            ],
        },
    )
    assert r4.status_code == 200, r4.text
    assert _room_map(r4.json()) == {1: None, 2: None, 3: None, 4: str(card_b.id), 5: None}


@pytest.mark.asyncio
async def test_put_draft_lineup_keeps_film_archived_after_being_programmed(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    """Un film archivé après avoir été programmé ne bloque pas les autres salles.

    Il garde sa salle, sans rien rapporter ; on ne peut ni l'y remettre, ni le changer de salle.
    """
    headers, uid = await _create_user_and_auth(client, "dana")
    user_uuid = uuid.UUID(uid)
    parti = await _seed_film(db_session, tmdb_id=92001, title="Film Parti", country="FR", genres=["DRA"])
    autre = await _seed_film(db_session, tmdb_id=92002, title="Film Autre", country="US", genres=["COM"])
    carte_partie = await _give_card(
        db_session, user_id=user_uuid, film=parti, case_finish=HoloVariant.HOLO_GOLD.value
    )
    double_parti = await _give_card(db_session, user_id=user_uuid, film=parti)
    carte_autre = await _give_card(db_session, user_id=user_uuid, film=autre)
    await db_session.commit()

    async def programmer(salles: dict[int, UserCard]):
        return await client.put(
            "/api/lineup/draft",
            headers=headers,
            json={
                "week_key": "2026-W50",
                "slots": [
                    {"room_number": n, "user_card_id": str(salles[n].id) if n in salles else None}
                    for n in range(1, 6)
                ],
            },
        )

    r = await programmer({5: carte_partie})
    assert r.status_code == 200, r.text
    assert r.json()["preview"]["static_total_multi"] > 1.0

    parti.status = FilmStatus.ARCHIVED.value
    await db_session.commit()

    # Une autre salle se remplit, la salle 5 garde le film archivé sans son boîtier Gold
    r = await programmer({1: carte_autre, 5: carte_partie})
    assert r.status_code == 200, r.text
    salles = {s["room_number"]: s["slot"] for s in r.json()["rooms"]}
    assert salles[1]["user_card_id"] == str(carte_autre.id)
    assert salles[5]["user_card_id"] == str(carte_partie.id)
    assert salles[5]["film_status"] == FilmStatus.ARCHIVED.value
    assert r.json()["preview"]["static_total_multi"] == pytest.approx(1.0)

    # Ni changement de salle, ni autre exemplaire
    assert (await programmer({1: carte_autre, 2: carte_partie})).status_code == 422
    assert (await programmer({1: carte_autre, 5: double_parti})).status_code == 422

    # Une fois retiré, il ne revient pas
    assert (await programmer({1: carte_autre})).status_code == 200
    assert (await programmer({1: carte_autre, 5: carte_partie})).status_code == 422
