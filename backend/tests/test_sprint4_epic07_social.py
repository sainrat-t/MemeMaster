"""Sprint 4 EPIC-07 tests: Box-Office Hebdo percentiles (auto-renewed exclusion),
Weekly Hall of Fame (3 categories incl. Plus Gros Braquage marginal delta),
Ciné-Clubs (4–20 members, invite link, S1 lock closure, odd count + Le Projectionniste median,
draw <= 1 %, cumulative top 6/8 + champion cosmetic sticker, fog lift 17h01 Europe/Paris,
and idempotent post-correction recalculation)."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import FilmStatus, HoloVariant
from app.models.cine_club import (
    CineClub,
    CineClubDuel,
    CineClubSeason,
    CineClubStanding,
    CineClubWeekScore,
    WeeklyBoxOfficeSnapshot,
    WeeklyHallOfFameEntry,
)
from app.models.film import Film, FilmCareerStat, FilmWeeklyStat
from app.models.game import UserCard
from app.models.lineup import Lineup, LineupScore, LineupSlot, WeeklyTapeReportRun
from app.models.user import User
from app.services.cine_club_service import (
    compute_percentile_tiers,
    create_cine_club,
    evaluate_duel_outcome,
    generate_duel_schedule,
    get_cine_club_member_lineup,
    is_fog_lifted_for_week,
    join_cine_club_by_code,
    lock_cine_clubs_for_week,
    recompute_cine_clubs_for_week,
)
from app.services.cinema_tape_report_service import publish_cinema_tape_report
from app.services.film_pool_service import sync_film_to_short_catalog
from app.services.lineup_service import (
    lock_week_lineups,
    put_draft_lineup,
    week_key_from_wednesday,
    wednesday_from_week_key,
)


async def _mk_player(client: AsyncClient, db: AsyncSession, handle: str) -> tuple[dict[str, str], User]:
    resp = await client.post("/api/auth/guest")
    assert resp.status_code in (200, 201), resp.text
    token = resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    uid = uuid.UUID(resp.json()["user"]["id"])
    user = await db.get(User, uid)
    assert user is not None
    user.username = handle
    user.is_guest = False
    await db.commit()
    await db.refresh(user)
    return headers, user


async def _mk_film(
    db: AsyncSession,
    *,
    tmdb_id: int,
    title: str,
    country: str = "FR",
    genres: list[str] | None = None,
    copies: int = 200,
    runtime: int = 110,
    rarity: str = "common",
) -> Film:
    film = Film(
        tmdb_id=tmdb_id,
        video_id=f"film_{tmdb_id}",
        title=title,
        origin_country=country,
        genres_json=genres or ["DRA"],
        cast_json=[f"Acteur {tmdb_id}A", f"Acteur {tmdb_id}B", f"Acteur {tmdb_id}C"],
        directors_json=[f"Real {tmdb_id}"],
        runtime_minutes=runtime,
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        release_copies=copies,
        status=FilmStatus.IN_THEATERS.value,
        week_number=2,
        current_rarity=rarity,
        initial_rarity=rarity,
        critic_score=76,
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


def test_pure_duel_outcome_draw_margin_and_points() -> None:
    # Exact tie -> draw 1/1
    assert evaluate_duel_outcome(1000, 1000) == ("draw", "draw", 1, 1)
    # 1.0 % margin (990 vs 1000 -> 10/1000 = 1.0 %) -> draw 1/1
    assert evaluate_duel_outcome(1000, 990, draw_margin_pct=1.0) == ("draw", "draw", 1, 1)
    # 1.1 % margin (989 vs 1000 -> 1.1 %) -> win 3/0
    assert evaluate_duel_outcome(1000, 989, draw_margin_pct=1.0) == ("win", "loss", 3, 0)
    assert evaluate_duel_outcome(989, 1000, draw_margin_pct=1.0) == ("loss", "win", 0, 3)


def test_pure_duel_schedule_odd_uses_ghost_and_no_self_play() -> None:
    members_5 = [uuid.uuid4() for _ in range(5)]
    sched = generate_duel_schedule(members_5, total_weeks=8)
    assert len(sched) == 8
    for week_pairs in sched:
        assert len(week_pairs) == 3  # 2 real duels + 1 ghost match
        ghost_matches = [p for p in week_pairs if p[1] is None]
        assert len(ghost_matches) == 1
        seen: set[uuid.UUID] = set()
        for a, b in week_pairs:
            assert a not in seen
            seen.add(a)
            if b is not None:
                assert b != a
                assert b not in seen
                seen.add(b)
        assert seen == set(members_5)

    # 10 members -> 8 weeks with ZERO repeated opponents
    members_10 = [uuid.uuid4() for _ in range(10)]
    sched_10 = generate_duel_schedule(members_10, total_weeks=8)
    seen_pairs: set[frozenset[uuid.UUID]] = set()
    for week_pairs in sched_10:
        for a, b in week_pairs:
            assert b is not None
            pair = frozenset([a, b])
            assert pair not in seen_pairs
            seen_pairs.add(pair)


def test_pure_percentile_tiers() -> None:
    scores = [1000, 900, 800, 700, 600, 500, 400, 300, 200, 100]
    tiers = compute_percentile_tiers(scores, [1, 5, 15, 50])
    assert [t["threshold_pct"] for t in tiers] == [1, 5, 15, 50]
    assert tiers[0]["min_score"] == 1000  # Top 1% -> rank 1
    assert tiers[1]["min_score"] == 1000  # Top 5% -> rank 1
    assert tiers[2]["min_score"] == 900   # Top 15% -> rank 2 (ceil(1.5))
    assert tiers[3]["min_score"] == 600   # Top 50% -> rank 5


def test_fog_lift_europe_paris_timing() -> None:
    # Week 2026-W50 starts Wednesday 2026-12-09 -> current_week lock Sunday 2026-12-13 20:00 Paris (19:00 UTC)
    # Fog lifts at 20:01 Paris (19:01 UTC)
    before = datetime(2026, 12, 13, 19, 0, 30, tzinfo=timezone.utc)
    after = datetime(2026, 12, 13, 19, 1, 0, tzinfo=timezone.utc)
    lifted_before, _ = is_fog_lifted_for_week("2026-W50", run=None, now=before)
    lifted_after, _ = is_fog_lifted_for_week("2026-W50", run=None, now=after)
    assert lifted_before is False
    assert lifted_after is True


@pytest.mark.asyncio
async def test_box_office_percentiles_and_hall_of_fame_3_categories(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    week_key = "2026-W50"
    wed = wednesday_from_week_key(week_key)

    # Seed 6 films: 1 Top-1 Legendary blockbuster, 5 indie FR/COM films (not Top 3, not Legendary+)
    blockbuster = await _mk_film(db_session, tmdb_id=9101, title="Mega Blockbuster", country="US", genres=["ACT"], copies=800, rarity="legendary")
    indies = [
        await _mk_film(db_session, tmdb_id=9102 + i, title=f"Film Inde {i+1}", country="FR", genres=["COM"], copies=150, rarity="common")
        for i in range(5)
    ]

    # Weekly stats: blockbuster is Rank #1 (650k entrees), indies are ranks #6..#10 (90k..140k)
    db_session.add(FilmWeeklyStat(film_id=blockbuster.id, week_key=week_key, week_start_date=wed, entrees=650_000, salles=700, rank=1))
    for idx, f in enumerate(indies):
        db_session.add(FilmWeeklyStat(film_id=f.id, week_key=week_key, week_start_date=wed, entrees=100_000 + idx * 10_000, salles=120, rank=6 + idx))

    # 3 players:
    # - alice (active): blockbuster (Glitch x1.5!) + 4 indies -> highest overall score & massive Glitch braquage
    # - bob (active): 5 indies FR/COM (Exception Culturelle +1.0, Quinte de genre +1.0, Circuit Indé +0.6!) -> Meilleur Coup Indé
    # - carol (auto-renewed!): highest possible score (blockbuster Glitch + 4 indies Gold) -> MUST be excluded from Box-Office percentiles!
    h_alice, alice = await _mk_player(client, db_session, "alice_bo")
    h_bob, bob = await _mk_player(client, db_session, "bob_inde")
    _, carol = await _mk_player(client, db_session, "carol_auto")

    alice_shards_before = alice.shards_balance
    alice_cards = [
        await _give_card(db_session, user_id=alice.id, film=blockbuster, case_finish=HoloVariant.HOLO_GLITCH.value),
        *[await _give_card(db_session, user_id=alice.id, film=indies[i]) for i in range(4)],
    ]
    bob_cards = [
        await _give_card(db_session, user_id=bob.id, film=indies[i], case_finish=HoloVariant.HOLO_FOIL.value if i == 0 else HoloVariant.NONE.value)
        for i in range(5)
    ]
    carol_cards = [
        await _give_card(db_session, user_id=carol.id, film=blockbuster, case_finish=HoloVariant.HOLO_GLITCH.value),
        *[await _give_card(db_session, user_id=carol.id, film=indies[i], case_finish=HoloVariant.HOLO_GOLD.value) for i in range(4)],
    ]
    await db_session.commit()

    await put_draft_lineup(db_session, user=alice, week_key=week_key, slots_payload=[{"room_number": i + 1, "user_card_id": c.id} for i, c in enumerate(alice_cards)])
    await put_draft_lineup(db_session, user=bob, week_key=week_key, slots_payload=[{"room_number": i + 1, "user_card_id": c.id} for i, c in enumerate(bob_cards)])
    await put_draft_lineup(db_session, user=carol, week_key=week_key, slots_payload=[{"room_number": i + 1, "user_card_id": c.id} for i, c in enumerate(carol_cards)])
    await db_session.commit()

    await lock_week_lineups(db_session, week_key=week_key, actor="test", lift_fog_immediately=True)
    # Mark Carol's lineup as auto-renewed
    carol_lineup = (
        await db_session.execute(select(Lineup).where(Lineup.user_id == carol.id, Lineup.week_key == week_key))
    ).scalar_one()
    carol_lineup.is_auto_renewed = True
    await db_session.commit()

    pub = await publish_cinema_tape_report(db_session, week_key=week_key, actor="admin")
    await db_session.commit()

    # 1. Percentiles strictly exclude Carol (auto-renewed) -> active_players_count == 2
    assert pub["box_office_hebdo"]["active_players_count"] == 2
    carol_score = (
        await db_session.execute(select(LineupScore).where(LineupScore.user_id == carol.id, LineupScore.week_key == week_key))
    ).scalar_one()
    assert carol_score.rank_position is None
    assert carol_score.percentile_rank is None

    # Zero Bobines/packs rewarded for rank (M§11.2)
    await db_session.refresh(alice)
    assert alice.shards_balance == alice_shards_before

    # 2. Hall of Fame 3 categories
    hof_resp = await client.get(f"/api/hall-of-fame/weekly?week_key={week_key}")
    assert hof_resp.status_code == 200
    entries = {e["category"]: e for e in hof_resp.json()["entries"]}
    assert set(entries.keys()) == {"box_office_king", "meilleur_coup_inde", "plus_gros_braquage"}
    # Carol has the highest raw score overall
    assert entries["box_office_king"]["handle"] == "carol_auto"
    # Bob is the ONLY eligible Meilleur Coup Indé (no Top 3 film, no Legendary+ cassette)
    assert entries["meilleur_coup_inde"]["handle"] == "bob_inde"
    # Plus Gros Braquage is Mega Blockbuster Glitch (huge marginal delta: removing it drops 600 chips + x1.5 multi!)
    braq = entries["plus_gros_braquage"]
    assert braq["subtitle"] == "Mega Blockbuster"
    assert braq["score_value"] == braq["metadata"]["score_with"] - braq["metadata"]["score_without"]
    assert braq["score_value"] > 0

    # 3. Box-Office Hebdo API for Bob (incl. Top 10 active players, excluding auto-renewed Carol)
    bo_resp = await client.get(f"/api/box-office-hebdo?week_key={week_key}", headers=h_bob)
    assert bo_resp.status_code == 200
    bo_data = bo_resp.json()
    assert bo_data["active_players_count"] == 2
    assert bo_data["my_rank"] in (1, 2)
    assert len(bo_data["tiers"]) == 4
    top_handles = [p["handle"] for p in bo_data["top_players"]]
    assert len(top_handles) == 2
    assert "carol_auto" not in top_handles
    assert set(top_handles) == {"alice_bo", "bob_inde"}
    assert any(p["handle"] == "bob_inde" and p["is_me"] is True for p in bo_data["top_players"])

    # Public (unauthenticated) access also returns Top 10 and tiers
    bo_pub = await client.get(f"/api/box-office-hebdo?week_key={week_key}")
    assert bo_pub.status_code == 200
    assert len(bo_pub.json()["top_players"]) == 2
    assert bo_pub.json()["my_rank"] is None

    # Public published lineup detail for Bob (Meilleur Coup Indé / Top 10)
    lu_resp = await client.get(f"/api/box-office-hebdo/lineup/{bob.id}?week_key={week_key}")
    assert lu_resp.status_code == 200
    lu_data = lu_resp.json()
    assert lu_data["handle"] == "bob_inde"
    assert len(lu_data["rooms"]) == 5
    assert lu_data["final_score"] > 0

    # 4. Post-publication recalculation: boost Indie 1 to 650k and rank #2 -> Meilleur Coup Indé recalculates!
    indie1_stat = (
        await db_session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.film_id == indies[0].id, FilmWeeklyStat.week_key == week_key)
        )
    ).scalar_one()
    indie1_stat.entrees = 700_000
    indie1_stat.rank = 2  # Now Indie 1 is in Top 3!
    await db_session.commit()

    recalc = await publish_cinema_tape_report(db_session, week_key=week_key, actor="admin", is_recalc=True)
    await db_session.commit()
    assert recalc["recalc_count"] >= 1
    hof_after = await client.get(f"/api/hall-of-fame/weekly?week_key={week_key}")
    entries_after = {e["category"]: e for e in hof_after.json()["entries"]}
    # Because Indie 1 moved into Top 3, Bob is no longer eligible for Meilleur Coup Indé -> cleanly removed on recalc!
    assert "meilleur_coup_inde" not in entries_after
    assert "box_office_king" in entries_after
    assert "plus_gros_braquage" in entries_after


@pytest.mark.asyncio
@pytest.mark.usefixtures("duels_on")
async def test_cine_club_lifecycle_odd_ghost_cumulative_6_of_8_fog_and_recalc(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    # Create 5 players (odd number -> Le Projectionniste ghost at club median!)
    players = [await _mk_player(client, db_session, f"cinefan_{i+1}") for i in range(5)]
    h0, u0 = players[0]

    # Create Ciné-Club via API
    start_wk = "2026-W42"
    create_resp = await client.post(
        "/api/cine-club",
        json={"name": "Les Enfants du Paradis", "start_week_key": start_wk},
        headers=h0,
    )
    assert create_resp.status_code == 201, create_resp.text
    club_state = create_resp.json()
    club_id = uuid.UUID(club_state["club_id"])
    invite_code = club_state["invite_code"]
    assert club_state["members_count"] == 1
    assert club_state["display_mode"] == "duels"

    # Preview invite link (public)
    prev_resp = await client.get(f"/api/cine-club/invite/{invite_code}")
    assert prev_resp.status_code == 200
    assert prev_resp.json()["club_name"] == "Les Enfants du Paradis"
    assert prev_resp.json()["registrations_open"] is True

    # Under 2 members -> lock defers season start
    lock_too_early = await lock_cine_clubs_for_week(db_session, week_key=start_wk)
    await db_session.commit()
    assert lock_too_early["seasons_started"] == 0
    assert lock_too_early["seasons_deferred"] == 1

    # Reset start_week_key to start_wk and join 4 more friends -> 5 total (odd!)
    season = (await db_session.execute(select(CineClubSeason).where(CineClubSeason.club_id == club_id))).scalar_one()
    season.start_week_key = start_wk
    await db_session.commit()

    for h_i, _u_i in players[1:]:
        jr = await client.post("/api/cine-club/join", json={"invite_code": invite_code}, headers=h_i)
        assert jr.status_code == 200, jr.text
    assert jr.json()["members_count"] == 5

    # Lock week 1 -> 8-week schedule generated with Le Projectionniste!
    lock_res = await lock_cine_clubs_for_week(db_session, week_key=start_wk)
    await db_session.commit()
    assert lock_res["seasons_started"] == 1

    # Test privacy fog on member lineup: BEFORE Sunday 20h01 -> 403, AFTER -> 200 with zero scores!
    film_fog = await _mk_film(db_session, tmdb_id=9501, title="Film Secret", country="FR", genres=["DRA"])
    card_u1 = await _give_card(db_session, user_id=players[1][1].id, film=film_fog)
    await db_session.commit()
    await put_draft_lineup(
        db_session,
        user=players[1][1],
        week_key=start_wk,
        slots_payload=[{"room_number": 1, "user_card_id": card_u1.id}],
    )
    await db_session.commit()

    # Lock start_wk at Sunday 20:00 Paris (18:00/19:00 UTC); fog_lifted_at = +1 min
    start_wed = wednesday_from_week_key(start_wk)
    sun_date = start_wed + timedelta(days=4)
    sun_2000_utc = datetime(sun_date.year, sun_date.month, sun_date.day, 20, 0, tzinfo=ZoneInfo("Europe/Paris")).astimezone(timezone.utc)
    await lock_week_lineups(db_session, week_key=start_wk, actor="test", lift_fog_immediately=False, now=sun_2000_utc)
    await db_session.commit()

    # Before 20:01 -> 403
    with pytest.raises(Exception) as exc_info:
        await get_cine_club_member_lineup(
            db_session,
            club_id=club_id,
            member_user_id=players[1][1].id,
            acting_user=u0,
            week_key=start_wk,
            now=sun_2000_utc + timedelta(seconds=30),
        )
    assert getattr(exc_info.value, "status_code", None) == 403

    # After 20:01 -> visible, with rooms & ZERO score fields
    visible = await get_cine_club_member_lineup(
        db_session,
        club_id=club_id,
        member_user_id=players[1][1].id,
        acting_user=u0,
        week_key=start_wk,
        now=sun_2000_utc + timedelta(minutes=2),
    )
    assert visible["fog_lifted"] is True
    assert len(visible["rooms"]) == 1
    assert visible["rooms"][0]["title"] == "Film Secret"
    assert "final_score" not in visible
    assert "score" not in visible

    # Simulate all 8 weeks of published scores for the 5 members to test:
    # - Ghost Le Projectionniste median
    # - Top 6 best weeks out of 8 cumulative ranking
    # - Champion cosmetic decorative sticker + profile_title at week 8
    # - Idempotent recalculation
    # Give u0 a card so the Champion decorative sticker can be applied to it
    u0_card = await _give_card(db_session, user_id=u0.id, film=film_fog)
    await db_session.commit()

    # Weekly scores matrix (8 weeks x 5 players):
    # u0 has 2 bad weeks (100, 100) and 6 great weeks (1000 each) -> best 6/8 = 6000, total = 6200
    # u1 has 8 steady weeks (700 each) -> best 6/8 = 4200, total = 5600
    # u2..u4 have lower scores
    weekly_matrix = [
        [100,  700, 600, 500, 400],  # W1 (median = 500)
        [100,  700, 600, 500, 400],  # W2
        [1000, 700, 600, 500, 400],  # W3
        [1000, 700, 600, 500, 400],  # W4
        [1000, 700, 600, 500, 400],  # W5
        [1000, 700, 600, 500, 400],  # W6
        [1000, 700, 600, 500, 400],  # W7
        [1000, 700, 600, 500, 400],  # W8
    ]
    for w_idx, scores_row in enumerate(weekly_matrix):
        w_wed = start_wed + timedelta(days=7 * w_idx)
        wk = week_key_from_wednesday(w_wed)
        for p_idx, (_h, u_obj) in enumerate(players):
            existing_l = (
                await db_session.execute(select(Lineup).where(Lineup.user_id == u_obj.id, Lineup.week_key == wk))
            ).scalar_one_or_none()
            if existing_l is None:
                existing_l = Lineup(user_id=u_obj.id, week_key=wk, week_start_date=w_wed, status="scored")
                db_session.add(existing_l)
                await db_session.flush()
            else:
                existing_l.status = "scored"
            sc = LineupScore(
                lineup_id=existing_l.id,
                user_id=u_obj.id,
                week_key=wk,
                final_score=scores_row[p_idx],
                total_chips=scores_row[p_idx],
                total_multi=1.0,
                is_published=True,
            )
            db_session.add(sc)
        await db_session.flush()
        await recompute_cine_clubs_for_week(db_session, week_key=wk)
        await db_session.commit()

    # Verify week 1 ghost match played at exact club median = 500
    w1_ghost = (
        await db_session.execute(
            select(CineClubDuel).where(
                CineClubDuel.season_id == season.id,
                CineClubDuel.season_week == 1,
                CineClubDuel.is_ghost_match.is_(True),
            )
        )
    ).scalar_one()
    assert w1_ghost.score_b == 500

    # Verify cumulative top 6/8 standings & Champion reward
    standings = (
        await db_session.execute(
            select(CineClubStanding).where(CineClubStanding.season_id == season.id)
        )
    ).scalars().all()
    by_uid = {st.user_id: st for st in standings}
    assert by_uid[u0.id].cumulative_rank == 1
    assert by_uid[u0.id].best_n_score == 6000  # top 6 of 8 (dropped two 100s!)
    assert by_uid[u0.id].total_season_score == 6200
    assert by_uid[players[1][1].id].best_n_score == 4200

    await db_session.refresh(season)
    assert season.status == "completed"
    assert season.champion_user_id == u0.id
    assert season.champion_sticker_awarded is True

    await db_session.refresh(u0)
    await db_session.refresh(u0_card)
    assert u0.profile_title == "Champion du Ciné-Club"
    assert any(st.get("code") == "champion_cine_club" for st in (u0_card.decorative_stickers_json or []))

    # Verify idempotent recalc when W8 score changes (u1 surges to 5000 in W8 -> u1 best 6/8 = 5*700 + 5000 = 8500!)
    w8_wk = week_key_from_wednesday(start_wed + timedelta(days=7 * 7))
    u1_w8_score = (
        await db_session.execute(
            select(LineupScore).where(LineupScore.user_id == players[1][1].id, LineupScore.week_key == w8_wk)
        )
    ).scalar_one()
    u1_w8_score.final_score = 5000
    await db_session.flush()
    await recompute_cine_clubs_for_week(db_session, week_key=w8_wk)
    await db_session.commit()

    await db_session.refresh(by_uid[players[1][1].id])
    await db_session.refresh(by_uid[u0.id])
    assert by_uid[players[1][1].id].best_n_score == 8500
    assert by_uid[players[1][1].id].cumulative_rank == 1
    assert by_uid[u0.id].cumulative_rank == 2


@pytest.mark.asyncio
async def test_cine_club_max_20_members_enforced(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    h0, _u0 = await _mk_player(client, db_session, "cap_owner")
    r = await client.post("/api/cine-club", json={"name": "Club 20 Max", "start_week_key": "2026-W51"}, headers=h0)
    assert r.status_code == 201
    code = r.json()["invite_code"]

    for i in range(19):
        hi, _ = await _mk_player(client, db_session, f"cap_m_{i+1}")
        jr = await client.post("/api/cine-club/join", json={"invite_code": code}, headers=hi)
        assert jr.status_code == 200

    # 21st member -> 409 full
    h21, _ = await _mk_player(client, db_session, "cap_m_21")
    jr21 = await client.post("/api/cine-club/join", json={"invite_code": code}, headers=h21)
    assert jr21.status_code == 409


@pytest.mark.asyncio
async def test_hall_of_fame_pulls_enriched_and_hides_god_packs(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    from app.models.film import CardSticker
    from app.models.social import HallOfFameEntry

    _h, player = await _mk_player(client, db_session, "pull_star")
    iconic_film = await _mk_film(
        db_session,
        tmdb_id=9881,
        title="Chef-d'oeuvre Iconic",
        country="FR",
        genres=["DRA"],
        copies=400,
        rarity="iconic",
    )
    iconic_film.poster_path = "/iconic_poster.jpg"
    now = datetime(2026, 12, 22, 14, 22, tzinfo=timezone.utc)
    card = await _give_card(
        db_session,
        user_id=player.id,
        film=iconic_film,
        case_finish=HoloVariant.HOLO_GOLD.value,
    )
    card.pulled_at = now
    db_session.add(
        CardSticker(
            user_card_id=card.id,
            sticker_code="copie_zero",
            slot_index=0,
            zone="label",
            x=0,
            y=0,
            rot=0.0,
            scale=1.0,
            is_decorative=False,
        )
    )
    db_session.add(
        HallOfFameEntry(
            user_id=player.id,
            username="pull_star",
            pull_type="iconic",
            card_title=iconic_film.title,
            video_id=iconic_film.video_id,
            rarity="iconic",
            holo_variant=HoloVariant.HOLO_GOLD.value,
            pulled_at=now,
        )
    )
    db_session.add(
        HallOfFameEntry(
            user_id=player.id,
            username="pull_star",
            pull_type="god_pack",
            card_title="Secret Pack",
            video_id=iconic_film.video_id,
            rarity="iconic",
            holo_variant=HoloVariant.HOLO_GLITCH.value,
            pulled_at=now,
        )
    )
    await db_session.commit()

    # 1. `pull_type=pulls` returns enriched Iconic/Mythic with case, stickers & poster, NEVER god_pack
    res = await client.get("/api/hall-of-fame?pull_type=pulls")
    assert res.status_code == 200
    rows = res.json()
    assert all(r["pull_type"] != "god_pack" for r in rows)
    ours = [r for r in rows if r["username"] == "pull_star"]
    assert len(ours) == 1
    assert ours[0]["case_display_name"] == "Gold"
    assert ours[0]["case_tier"] == 3
    assert ours[0]["poster_path"] == "/iconic_poster.jpg"
    assert ours[0]["director"] == "Real 9881"
    assert ours[0]["release_year"] == (iconic_film.effective_release_date or iconic_film.release_date).year
    assert len(ours[0]["stickers"]) == 1
    assert ours[0]["stickers"][0]["code"] == "copie_zero"

    # 2. Direct `pull_type=god_pack` and `all` also never expose god_pack
    res_gp = await client.get("/api/hall-of-fame?pull_type=god_pack")
    assert res_gp.status_code == 200
    assert res_gp.json() == []

    res_all = await client.get("/api/hall-of-fame")
    assert res_all.status_code == 200
    assert all(r["pull_type"] != "god_pack" for r in res_all.json())
