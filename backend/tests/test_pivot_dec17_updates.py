"""Tests for Dec 17 2026 game-design updates:
- Current-week single schedule locked Sunday 20:00 Europe/Paris + fog-lift 20:01
- Live Balatro combo_progress gauges in scoring_engine.evaluate_draft_preview
- 4h booster cadence / retired daily quests config
- Ciné-Club open mid-season join, weekly duels, & Hall Notes (/hall-notes)
- Monthly Events opt-in, score backfill, and Tape Report weekly recomputation
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import DEFAULT_GAME_CONFIGS, FilmStatus, HoloVariant
from app.models.cine_club import MonthlyEvent
from app.models.lineup import Lineup, LineupScore, WeeklyTapeReportRun
from app.models.user import User
from app.services.cine_club_service import (
    is_fog_lifted_for_week,
    lock_cine_clubs_for_week,
    recompute_cine_clubs_for_week,
)
from app.services.lineup_service import (
    compute_cinema_week_schedule,
    week_key_from_wednesday,
    wednesday_from_week_key,
)
from app.services.monthly_event_service import (
    create_monthly_event,
    recompute_monthly_events_for_week,
)
from app.services.scoring_engine import (
    SlotSnapshotInput,
    SlotWeeklyData,
    evaluate_combo_progress,
    evaluate_draft_preview,
)

PARIS_TZ = ZoneInfo("Europe/Paris")


def _slot(
    room: int,
    *,
    country: str = "FR",
    genres: tuple[str, ...] = ("DRA",),
    cast: tuple[str, ...] = ("Jean Dupont",),
    directors: tuple[str, ...] = ("Céline Sciamma",),
    runtime: int = 110,
    copies: int | None = 180,
) -> SlotSnapshotInput:
    return SlotSnapshotInput(
        room_number=room,
        film_id=f"film-{room}",
        video_id=f"film_{room}",
        title=f"Film {room}",
        origin_country=country,
        genres=genres,
        cast=cast,
        directors=directors,
        runtime_minutes=runtime,
        release_copies=copies,
        week_number=2,
        current_rarity="common",
        rarity_at_pull="common",
        case_finish_code="none",
        case_tier=0,
        case_display_name="none",
        case_multi_add=0.0,
        case_multi_times=1.0,
        stickers=(),
        film_status=FilmStatus.IN_THEATERS.value,
        weekly=SlotWeeklyData(),
    )


def _utc_from_paris(y: int, m: int, d: int, hh: int, mm: int) -> datetime:
    return datetime(y, m, d, hh, mm, tzinfo=PARIS_TZ).astimezone(timezone.utc)


def test_schedule_current_week_sunday_20h_paris() -> None:
    # Wednesday 2026-12-16 12:00 Paris -> in current_week 2026-W51, before Sunday 2026-12-20 20:00 lock
    wed_noon = _utc_from_paris(2026, 12, 16, 12, 0)
    sched_wed = compute_cinema_week_schedule(now=wed_noon)
    assert sched_wed["current_week_key"] == "2026-W51"
    assert sched_wed["draft_week_key"] == "2026-W51"
    assert sched_wed["in_theaters_week_key"] == "2026-W50"
    assert sched_wed["is_current_week_locked"] is False
    next_lock_paris = sched_wed["next_lock_at"].astimezone(PARIS_TZ)
    assert (next_lock_paris.year, next_lock_paris.month, next_lock_paris.day, next_lock_paris.hour, next_lock_paris.minute) == (2026, 12, 20, 20, 0)

    # Sunday 2026-12-20 19:59 Paris -> still unlocked for 2026-W51
    sun_1959 = _utc_from_paris(2026, 12, 20, 19, 59)
    sched_before = compute_cinema_week_schedule(now=sun_1959)
    assert sched_before["current_week_key"] == "2026-W51"
    assert sched_before["draft_week_key"] == "2026-W51"
    assert sched_before["is_current_week_locked"] is False

    # Sunday 2026-12-20 20:05 Paris -> 2026-W51 is now locked! Next lock moves to Sunday 2026-12-27 20:00.
    sun_2005 = _utc_from_paris(2026, 12, 20, 20, 5)
    sched_after = compute_cinema_week_schedule(now=sun_2005)
    assert sched_after["current_week_key"] == "2026-W51"
    assert sched_after["in_theaters_week_key"] == "2026-W51"
    assert sched_after["draft_week_key"] == "2026-W52"
    assert sched_after["is_current_week_locked"] is True
    next_after_paris = sched_after["next_lock_at"].astimezone(PARIS_TZ)
    assert (next_after_paris.year, next_after_paris.month, next_after_paris.day, next_after_paris.hour) == (2026, 12, 27, 20)


def test_fog_lifts_sunday_20h01_paris() -> None:
    week_key = "2026-W51"  # Wednesday 2026-12-16 -> Sunday 2026-12-20
    sun_2000 = _utc_from_paris(2026, 12, 20, 20, 0)
    sun_2001 = _utc_from_paris(2026, 12, 20, 20, 1)

    lifted_before, lift_dt = is_fog_lifted_for_week(week_key, now=sun_2000)
    assert lifted_before is False
    lift_paris = lift_dt.astimezone(PARIS_TZ)
    assert (lift_paris.day, lift_paris.hour, lift_paris.minute) == (20, 20, 1)

    lifted_after, _ = is_fog_lifted_for_week(week_key, now=sun_2001)
    assert lifted_after is True


def test_combo_progress_and_draft_preview_gauges() -> None:
    # 3 FR films + 2 US films -> Exception Culturelle at 3/5 (60%)
    partial_slots = [
        _slot(1, country="FR", genres=("DRA",), directors=("Real A",), cast=("Acteur 1",)),
        _slot(2, country="FR", genres=("COM",), directors=("Real B",), cast=("Acteur 2",)),
        _slot(3, country="FR", genres=("HOR",), directors=("Real C",), cast=("Acteur 3",)),
        _slot(4, country="US", genres=("ACT",), directors=("Real D",), cast=("Acteur 4",)),
        _slot(5, country="US", genres=("SCI",), directors=("Real E",), cast=("Acteur 5",)),
    ]
    progress = evaluate_combo_progress(partial_slots)
    by_code = {p["code"]: p for p in progress}
    assert by_code["exception_culturelle"]["current"] == 3
    assert by_code["exception_culturelle"]["target"] == 5
    assert by_code["exception_culturelle"]["pct"] == 60
    assert by_code["exception_culturelle"]["triggered"] is False
    assert by_code["exception_culturelle"]["matching_rooms"] == [1, 2, 3]

    # Full 5 FR films -> Exception Culturelle triggered (100%)
    full_fr = [
        _slot(i, country="FR", genres=("DRA",), directors=(f"Real {i}",), cast=(f"Acteur {i}",))
        for i in range(1, 6)
    ]
    preview = evaluate_draft_preview(full_fr)
    assert "combo_progress" in preview
    p_by_code = {p["code"]: p for p in preview["combo_progress"]}
    assert p_by_code["exception_culturelle"]["triggered"] is True
    assert p_by_code["exception_culturelle"]["pct"] == 100
    assert p_by_code["quinte_de_genre"]["triggered"] is True
    assert p_by_code["quinte_de_genre"]["pct"] == 100
    assert p_by_code["circuit_inde"]["current"] == 5


def test_dec17_default_constants() -> None:
    econ = DEFAULT_GAME_CONFIGS["economy"]
    assert econ["booster_recharge_hours"] == 4
    assert econ["booster_max_charges"] == 2
    assert econ["global_booster_cost_shards"] == 250

    sched = DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    assert sched["lock_day_of_week"] == "sunday"
    assert sched["lock_hour"] == 20
    assert sched["lock_target_mode"] == "current_week"

    flags = DEFAULT_GAME_CONFIGS["feature_flags"]
    assert flags["daily_quests_enabled"] is False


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


@pytest.mark.asyncio
async def test_config_exposes_sunday_lock_and_4h_recharge(client: AsyncClient) -> None:
    resp = await client.get("/api/config")
    assert resp.status_code == 200
    data = resp.json()
    assert data["economy"]["booster_recharge_hours"] == 4
    assert data["schedule"]["lock_day"] == 0
    assert data["schedule"]["lock_hour"] == 20
    assert data["schedule"]["lock_target_mode"] == "current_week"


@pytest.mark.asyncio
@pytest.mark.usefixtures("duels_on")
async def test_cine_club_mid_season_join_duels_and_hall_notes(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    h1, u1 = await _mk_player(client, db_session, "club_alice")
    h2, u2 = await _mk_player(client, db_session, "club_bob")
    h3, u3 = await _mk_player(client, db_session, "club_charlie")
    h_out, _u_out = await _mk_player(client, db_session, "outsider")

    start_wk = "2026-W50"
    create_resp = await client.post(
        "/api/cine-club",
        json={"name": "Club du Dimanche", "start_week_key": start_wk},
        headers=h1,
    )
    assert create_resp.status_code in (200, 201), create_resp.text
    club = create_resp.json()
    club_id = uuid.UUID(club["club_id"])
    invite_code = club["invite_code"]
    assert club["display_mode"] == "duels"

    # Bob joins -> 2 members (minimum required!)
    j2 = await client.post("/api/cine-club/join", json={"invite_code": invite_code}, headers=h2)
    assert j2.status_code == 200, j2.text
    assert j2.json()["members_count"] == 2

    # Lock week 1 -> season starts in duels mode with 2 members
    lock1 = await lock_cine_clubs_for_week(db_session, week_key=start_wk)
    await db_session.commit()
    assert lock1["seasons_started"] == 1

    # Charlie joins mid-season -> succeeds because allow_mid_season_join is enabled!
    j3 = await client.post("/api/cine-club/join", json={"invite_code": invite_code}, headers=h3)
    assert j3.status_code == 200, j3.text
    assert j3.json()["members_count"] == 3

    # Hall Notes: Alice leaves a note on Bob's hall
    note_resp = await client.post(
        f"/api/cine-club/{club_id}/hall-notes",
        json={"target_user_id": str(u2.id), "emoji": "🍿", "message": "Grosse affiche ce dimanche !"},
        headers=h1,
    )
    assert note_resp.status_code == 201, note_resp.text
    note_data = note_resp.json()
    assert note_data["emoji"] == "🍿"
    assert note_data["message"] == "Grosse affiche ce dimanche !"
    assert note_data["author_user_id"] == str(u1.id)
    assert note_data["target_user_id"] == str(u2.id)

    # Read hall notes for club
    list_resp = await client.get(f"/api/cine-club/{club_id}/hall-notes", headers=h2)
    assert list_resp.status_code == 200
    notes = list_resp.json()
    assert len(notes) == 1
    assert notes[0]["message"] == "Grosse affiche ce dimanche !"

    # Outsider cannot read or post hall notes -> 403
    out_get = await client.get(f"/api/cine-club/{club_id}/hall-notes", headers=h_out)
    assert out_get.status_code == 403
    out_post = await client.post(
        f"/api/cine-club/{club_id}/hall-notes",
        json={"target_user_id": str(u2.id), "emoji": "🔥", "message": "Coucou"},
        headers=h_out,
    )
    assert out_post.status_code == 403


@pytest.mark.asyncio
async def test_monthly_event_opt_in_backfill_and_weekly_recompute(
    client: AsyncClient, db_session: AsyncSession
) -> None:
    h1, u1 = await _mk_player(client, db_session, "evt_alice")
    h2, u2 = await _mk_player(client, db_session, "evt_bob")

    # Seed two scored lineups for W48 and W49
    for uid, wk, score in [
        (u1.id, "2026-W48", 12000),
        (u1.id, "2026-W49", 18000),
        (u2.id, "2026-W48", 25000),
    ]:
        lineup = Lineup(
            user_id=uid,
            week_key=wk,
            week_start_date=wednesday_from_week_key(wk),
            status="locked",
        )
        db_session.add(lineup)
        await db_session.flush()
        db_session.add(
            LineupScore(
                lineup_id=lineup.id,
                user_id=uid,
                week_key=wk,
                metric_used="entrees",
                total_chips=score,
                base_multi=1.0,
                times_multi=1.0,
                total_multi=1.0,
                final_score=score,
                combos_json=[],
                breakdown_json={},
                is_published=True,
            )
        )
    await db_session.commit()

    ev = await create_monthly_event(
        db_session,
        slug="festival-test",
        title="Festival Test",
        theme_code="festival",
        subtitle="3 semaines cumulées",
        description="Test 3 semaines cumulées",
        accent_color="#D49A3A",
        week_keys=["2026-W48", "2026-W49", "2026-W50"],
        reward_title="Palme Test",
    )
    await db_session.commit()

    # Both list & join via HTTP API
    list_r = await client.get("/api/monthly-events", headers=h1)
    assert list_r.status_code == 200
    assert any(item["slug"] == ev.slug and not item["joined"] for item in list_r.json())

    join1 = await client.post(f"/api/monthly-events/{ev.slug}/join", headers=h1)
    assert join1.status_code == 200, join1.text
    assert join1.json()["joined"] is True
    # Alice's W48 (12k) + W49 (18k) = 30k automatically backfilled
    assert join1.json()["my_entry"]["total_score"] == 30000
    assert join1.json()["my_entry"]["weeks_played"] == 2

    join2 = await client.post(f"/api/monthly-events/{ev.slug}/join", headers=h2)
    assert join2.status_code == 200
    assert join2.json()["my_entry"]["total_score"] == 25000

    # Now add W50 score for Bob (20k) -> Bob passes Alice (45k > 30k) after Tape Report recompute
    lineup_b50 = Lineup(
        user_id=u2.id,
        week_key="2026-W50",
        week_start_date=wednesday_from_week_key("2026-W50"),
        status="locked",
    )
    db_session.add(lineup_b50)
    await db_session.flush()
    db_session.add(
        LineupScore(
            lineup_id=lineup_b50.id,
            user_id=u2.id,
            week_key="2026-W50",
            metric_used="entrees",
            total_chips=20000,
            base_multi=1.0,
            times_multi=1.0,
            total_multi=1.0,
            final_score=20000,
            combos_json=[],
            breakdown_json={},
            is_published=True,
        )
    )
    await db_session.commit()

    recomp = await recompute_monthly_events_for_week(db_session, week_key="2026-W50")
    await db_session.commit()
    assert recomp["events_updated"] >= 1

    detail = await client.get(f"/api/monthly-events/{ev.slug}", headers=h1)
    assert detail.status_code == 200
    lb = detail.json()["leaderboard"]
    assert lb[0]["handle"] == "evt_bob"
    assert lb[0]["total_score"] == 45000
    assert lb[0]["rank"] == 1
    assert lb[1]["handle"] == "evt_alice"
    assert lb[1]["total_score"] == 30000
    assert lb[1]["rank"] == 2
