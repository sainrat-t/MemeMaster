"""Sprint 6 Backend Tests — Automated Pipeline (E1-A3, E1-A4) & Auto Tape Report (E5-S7).

Uses 100% mocked HTTP payloads for TMDB, MDBList, YouTube Data API v3, and api-cinema.com
backed by the real PostgreSQL 16 test database.
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import FilmStatus, HoloVariant, Rarity
from app.models.catalog import ShortCatalog
from app.models.film import Film, FilmCareerStat, FilmDailyShowtime, FilmWeeklyStat
from app.models.game import UserCard
from app.models.lineup import Lineup, WeeklyTapeReportRun
from app.models.social import Notification
from app.services.auto_pipeline_service import (
    apply_auto_archival_for_week,
    backfill_missing_week_showtimes,
    compute_film_yt_fr_views,
    compute_wave_hype_and_rarities,
    detect_postponed_and_activate_releases,
    freeze_first_day_seances_for_releases,
    ingest_daily_showtimes_for_date,
    ingest_french_release_wave,
    resolve_target_wave_wednesday,
    run_auto_lock_tick,
    run_auto_tape_report_tick,
    update_automation_config,
)
from app.services.film_pool_service import sync_film_to_short_catalog, update_film_pool_fields
from app.services.lineup_service import compute_film_week_number_for_target_week, lock_week_lineups
from app.services.tmdb_service import evaluate_non_film_filter

PARIS_TZ = ZoneInfo("Europe/Paris")


def _tmdb_payload(
    tmdb_id: int,
    title: str,
    *,
    fr_date: str = "2026-12-16",
    fr_type: int = 3,
    fr_note: str = "",
    extra_fr_releases: list[dict] | None = None,
    world_date: str | None = None,
    runtime: int | None = 110,
    popularity: float = 10.0,
    origin_country: list[str] | None = None,
    genres: list[dict] | None = None,
    keywords: list[str] | None = None,
    yt_videos: list[dict] | None = None,
) -> dict:
    fr_entries = [
        {"release_date": f"{fr_date}T00:00:00.000Z", "type": fr_type, "certification": "TP", "note": fr_note}
    ]
    if extra_fr_releases:
        fr_entries.extend(extra_fr_releases)
    return {
        "id": tmdb_id,
        "title": title,
        "original_title": title,
        "tagline": f"Accroche de {title}",
        "poster_path": f"/poster_{tmdb_id}.jpg",
        "origin_country": origin_country or ["FR"],
        "original_language": "fr",
        "genres": genres if genres is not None else [{"id": 18, "name": "Drame"}, {"id": 35, "name": "Comédie"}],
        "runtime": runtime,
        "release_date": world_date or fr_date,
        "popularity": popularity,
        "vote_average": 7.2,
        "credits": {
            "cast": [{"name": f"Acteur {tmdb_id}A", "order": 0}, {"name": f"Acteur {tmdb_id}B", "order": 1}],
            "crew": [{"name": f"Réal {tmdb_id}", "job": "Director"}],
        },
        "release_dates": {"results": [{"iso_3166_1": "FR", "release_dates": fr_entries}]},
        "images": {"posters": [{"iso_639_1": "fr", "file_path": f"/poster_{tmdb_id}.jpg", "vote_count": 5}]},
        "videos": {"results": yt_videos or []},
        "keywords": {"keywords": [{"id": i, "name": kw} for i, kw in enumerate(keywords or [], 1)]},
    }


def test_non_film_filter_rules_r1_to_r7() -> None:
    wed = date(2026, 12, 16)

    # Valid new French theatrical release
    ok, reasons, review = evaluate_non_film_filter(_tmdb_payload(1, "Vrai Film"), wed)
    assert ok is True and reasons == [] and review is False

    # Valid recent foreign film released 2 years earlier in Japan (no prior FR release)
    ok_jp, reasons_jp, _ = evaluate_non_film_filter(
        _tmdb_payload(2, "Film Japonais Inédit", world_date="2024-10-01", origin_country=["JP"]), wed
    )
    assert ok_jp is True and reasons_jp == []

    # Missing runtime -> kept, flagged needs_review
    ok_rt, _, review_rt = evaluate_non_film_filter(_tmdb_payload(3, "Durée Manquante", runtime=None), wed)
    assert ok_rt is True and review_rt is True

    # R1: Limited theatrical type=2 only
    ok_r1, r_r1, _ = evaluate_non_film_filter(_tmdb_payload(4, "Mono Salle", fr_type=2), wed)
    assert ok_r1 is False and any(r.startswith("R1:") for r in r_r1)

    # R2: Runtime < 60 min
    ok_r2, r_r2, _ = evaluate_non_film_filter(_tmdb_payload(5, "Court-métrage", runtime=40), wed)
    assert ok_r2 is False and any(r.startswith("R2:") for r in r_r2)

    # R3: Prior FR release (La La Land 10th anniversary reprise)
    ok_r3, r_r3, _ = evaluate_non_film_filter(
        _tmdb_payload(
            6,
            "La La Land",
            world_date="2016-12-01",
            fr_note="10th Anniversary re-release",
            extra_fr_releases=[{"release_date": "2017-01-25T00:00:00.000Z", "type": 3, "certification": "TP", "note": ""}],
        ),
        wed,
    )
    assert ok_r3 is False
    assert any(r.startswith("R3:") for r in r_r3)
    assert any(r.startswith("R4:") for r in r_r3)
    assert any(r.startswith("R7:") for r in r_r3)

    # R5: Opera / Concert / Filmed Theater captation (keyword & title)
    ok_op, r_op, _ = evaluate_non_film_filter(
        _tmdb_payload(7, "Metropolitan Opera: Carmen", keywords=["opera"]), wed
    )
    assert ok_op is False and any(r.startswith("R5:") for r in r_op)

    # R6: TV Movie genre 10770
    ok_tv, r_tv, _ = evaluate_non_film_filter(
        _tmdb_payload(8, "27 ans et demi", genres=[{"id": 18, "name": "Drame"}, {"id": 10770, "name": "Téléfilm"}]),
        wed,
    )
    assert ok_tv is False and any(r.startswith("R6:") for r in r_tv)


@pytest.mark.asyncio
async def test_freeze_first_day_seances_for_releases_one_req_per_new_film(
    db_session: AsyncSession,
) -> None:
    """Circuit Indé J1: 1 api-cinema request per new film on day after release, frozen once."""
    f_new = Film(
        tmdb_id=97001,
        video_id="film_97001",
        title="Nouvelle Sortie Mercredi",
        release_date=date(2026, 12, 16),
        effective_release_date=date(2026, 12, 16),
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
        current_rarity=Rarity.COMMON.value,
        initial_rarity=Rarity.COMMON.value,
    )
    f_already_frozen = Film(
        tmdb_id=97002,
        video_id="film_97002",
        title="Déjà Figé",
        release_date=date(2026, 12, 16),
        effective_release_date=date(2026, 12, 16),
        first_day_seances=320,
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
        current_rarity=Rarity.COMMON.value,
        initial_rarity=Rarity.COMMON.value,
    )
    db_session.add_all([f_new, f_already_frozen])
    await db_session.commit()

    calls: list[tuple[int, date]] = []

    async def mock_fetch_count(tid: int, rel: date) -> int | None:
        calls.append((tid, rel))
        return 412

    # Run on Thursday 2026-12-17 (day after release)
    res = await freeze_first_day_seances_for_releases(
        db_session,
        fetch_count_fn=mock_fetch_count,
        now=datetime(2026, 12, 17, 10, 0, tzinfo=PARIS_TZ),
    )
    await db_session.commit()

    assert res["frozen_count"] == 1
    assert calls == [(97001, date(2026, 12, 16))]
    await db_session.refresh(f_new)
    await db_session.refresh(f_already_frozen)
    assert f_new.first_day_seances == 412
    assert f_already_frozen.first_day_seances == 320


def test_resolve_target_wave_wednesday_paris_timing() -> None:
    # Tuesday 2026-12-08 16:59 Paris -> before lock, next wave is tomorrow 2026-12-09
    tue_before = datetime(2026, 12, 8, 16, 59, tzinfo=PARIS_TZ)
    _, wed_before = resolve_target_wave_wednesday(tue_before, timing="tuesday_1701")
    assert wed_before == date(2026, 12, 9)

    # Tuesday 2026-12-08 17:01 Paris -> J-8 novelty wave is 2026-12-16
    tue_after = datetime(2026, 12, 8, 17, 1, tzinfo=PARIS_TZ)
    wk_j8, wed_j8 = resolve_target_wave_wednesday(tue_after, timing="tuesday_1701")
    assert wed_j8 == date(2026, 12, 16)
    assert wk_j8 == "2026-W51"

    # Wednesday 2026-12-09 14:59 vs 15:00 under `wednesday_1500` (J-7)
    wed_before_15 = datetime(2026, 12, 9, 14, 59, tzinfo=PARIS_TZ)
    wed_at_15 = datetime(2026, 12, 9, 15, 0, tzinfo=PARIS_TZ)
    assert resolve_target_wave_wednesday(wed_before_15, timing="wednesday_1500")[1] == date(2026, 12, 9)
    assert resolve_target_wave_wednesday(wed_at_15, timing="wednesday_1500")[1] == date(2026, 12, 16)


def test_yt_fr_views_and_wave_quotas_absolute_thresholds() -> None:
    # Unlisted 30s teaser kept, 15s Spot excluded, private excluded, capped at top 4
    cands = [
        {"key": "V1", "official": True, "type": "Trailer", "name": "Bande-annonce VF"},
        {"key": "V2", "official": True, "type": "Teaser", "name": "Teaser 30s"},
        {"key": "V3", "official": True, "type": "Teaser", "name": "Spot 15s Avant-premières"},
        {"key": "V4", "official": True, "type": "Trailer", "name": "Privée"},
    ]
    yt_stats = {
        "V1": {"title": "BA VF", "channel_title": "SND", "duration_sec": 130, "view_count": 1_000_000, "privacy_status": "public"},
        "V2": {"title": "Teaser", "channel_title": "SND", "duration_sec": 30, "view_count": 250_000, "privacy_status": "unlisted"},
        "V3": {"title": "Spot 15s", "channel_title": "SND", "duration_sec": 15, "view_count": 900_000, "privacy_status": "public"},
        "V4": {"title": "Priv", "channel_title": "SND", "duration_sec": 120, "view_count": 500_000, "privacy_status": "private"},
    }
    agg = compute_film_yt_fr_views(cands, yt_stats)
    assert agg["yt_fr_views"] == 1_250_000
    assert [v["key"] for v in agg["videos_used"]] == ["V1", "V2"]

    # Mega-week (Avengers Iconic #1 + Dune 3 Mythic #2)
    mega = compute_wave_hype_and_rarities(
        [
            {"tmdb_id": 1001, "tmdb_popularity": 332.0, "yt_fr_views": 6_350_000, "yt_details": {}, "needs_review": False},
            {"tmdb_id": 1002, "tmdb_popularity": 111.0, "yt_fr_views": 7_740_000, "yt_details": {}, "needs_review": False},
            {"tmdb_id": 1003, "tmdb_popularity": 20.0, "yt_fr_views": 200_000, "yt_details": {}, "needs_review": False},
            {"tmdb_id": 1004, "tmdb_popularity": 5.0, "yt_fr_views": 100_000, "yt_details": {}, "needs_review": False},
            {"tmdb_id": 1005, "tmdb_popularity": 2.0, "yt_fr_views": 20_000, "yt_details": {}, "needs_review": False},
        ]
    )
    assert [m["final_rarity"] for m in mega] == ["iconic", "mythic", "rare", "rare", "uncommon"]

    # Quiet week (#1 below 500k Legendary floor -> stays Epic!)
    quiet = compute_wave_hype_and_rarities(
        [
            {"tmdb_id": 2001, "tmdb_popularity": 4.0, "yt_fr_views": 120_000, "yt_details": {}, "needs_review": False},
            {"tmdb_id": 2002, "tmdb_popularity": 2.0, "yt_fr_views": 50_000, "yt_details": {}, "needs_review": False},
        ]
    )
    assert quiet[0]["wave_rank"] == 1
    assert quiet[0]["raw_quota_rarity"] == "legendary"
    assert quiet[0]["final_rarity"] == "epic"


@pytest.mark.asyncio
async def test_e1_a3_auto_ingest_wave_end_to_end(db_session: AsyncSession) -> None:
    wed = date(2026, 12, 16)
    movies = {
        90001: _tmdb_payload(
            90001,
            "Avengers : Doomsday",
            fr_date="2026-12-16",
            popularity=332.0,
            origin_country=["US"],
            yt_videos=[{"site": "YouTube", "iso_639_1": "fr", "type": "Trailer", "official": True, "key": "YT_AV1", "name": "BA VF"}],
        ),
        90002: _tmdb_payload(
            90002,
            "Dune : Troisième partie",
            fr_date="2026-12-16",
            popularity=111.0,
            origin_country=["US"],
            yt_videos=[{"site": "YouTube", "iso_639_1": "fr", "type": "Trailer", "official": True, "key": "YT_DU1", "name": "BA VF"}],
        ),
        90003: _tmdb_payload(
            90003,
            "Petit Film Indé",
            fr_date="2026-12-16",
            popularity=1.5,
            origin_country=["FR"],
        ),
        90004: _tmdb_payload(
            90004,
            "Court-métrage 15 min",
            fr_date="2026-12-16",
            runtime=15,
            popularity=5.0,
        ),
        90005: _tmdb_payload(
            90005,
            "Reprise Classique 1995",
            fr_date="2026-12-16",
            world_date="1995-05-01",
            extra_fr_releases=[{"release_date": "1995-05-10T00:00:00.000Z", "type": 3, "certification": "TP", "note": ""}],
        ),
    }

    async def mock_discover(_w: date, **_kw) -> list[dict]:
        return [{"id": tid} for tid in movies]

    async def mock_movie(tid: int) -> dict:
        return movies[tid]

    async def mock_yt(ids: list[str]) -> dict[str, dict]:
        data = {
            "YT_AV1": {"title": "BA VF", "channel_title": "Marvel FR", "duration_sec": 180, "view_count": 6_400_000, "privacy_status": "public"},
            "YT_DU1": {"title": "BA VF", "channel_title": "Warner FR", "duration_sec": 170, "view_count": 7_800_000, "privacy_status": "public"},
        }
        return {k: data[k] for k in ids if k in data}

    res = await ingest_french_release_wave(
        db_session,
        target_wednesday=wed,
        now=datetime(2026, 12, 8, 17, 5, tzinfo=PARIS_TZ),
        tmdb_discover_fn=mock_discover,
        tmdb_movie_fn=mock_movie,
        yt_stats_fn=mock_yt,
    )
    await db_session.commit()

    assert res["discovered_count"] == 5
    assert res["imported_count"] == 3
    assert len(res["excluded_non_films"]) == 2

    f1 = (await db_session.execute(select(Film).where(Film.tmdb_id == 90001))).scalar_one()
    f2 = (await db_session.execute(select(Film).where(Film.tmdb_id == 90002))).scalar_one()
    f3 = (await db_session.execute(select(Film).where(Film.tmdb_id == 90003))).scalar_one()

    assert f1.current_rarity == Rarity.ICONIC.value
    assert f1.wave_rank == 1
    assert f1.status == FilmStatus.UPCOMING.value
    assert f1.critic_score is None
    assert f1.hype_signal_json["yt_fr_views"] == 6_400_000
    assert f2.current_rarity == Rarity.MYTHIC.value
    assert f2.wave_rank == 2
    assert f3.current_rarity == Rarity.RARE.value
    assert f3.wave_rank == 3

    # Re-running the exact same wave is 100% idempotent
    res2 = await ingest_french_release_wave(
        db_session,
        target_wednesday=wed,
        now=datetime(2026, 12, 8, 17, 10, tzinfo=PARIS_TZ),
        tmdb_discover_fn=mock_discover,
        tmdb_movie_fn=mock_movie,
        yt_stats_fn=mock_yt,
    )
    assert res2["imported_count"] == 0
    assert res2["skipped_existing_count"] == 3


@pytest.mark.asyncio
async def test_e1_a4_daily_showtimes_avant_premieres_postponed_and_archival(
    db_session: AsyncSession,
) -> None:
    # Switch top20_rank_source to Plan B (`seances`)
    await update_automation_config(
        db_session, actor="test", weekly_metric="seances", top20_rank_source="seances"
    )
    await db_session.commit()

    # Seed 4 films: Big S1 (released 2026-12-02), Small S2 (released 2026-11-25), Zero S1 (guard D5), Upcoming (to postpone)
    f_big = Film(
        tmdb_id=91001,
        video_id="film_91001",
        title="Astérix Nubie",
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
        current_rarity="legendary",
        initial_rarity="legendary",
        source="auto",
    )
    f_small = Film(
        tmdb_id=91002,
        video_id="film_91002",
        title="Petit Film Fin Carrière",
        release_date=date(2026, 11, 25),
        effective_release_date=date(2026, 11, 25),
        release_copies=45,
        status=FilmStatus.IN_THEATERS.value,
        week_number=2,
        current_rarity="common",
        initial_rarity="common",
        source="auto",
    )
    f_s1_zero = Film(
        tmdb_id=91003,
        video_id="film_91003",
        title="Film S1 Sans Match",
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
        current_rarity="common",
        initial_rarity="common",
        source="auto",
    )
    f_upcoming = Film(
        tmdb_id=91004,
        video_id="film_91004",
        title="Blockbuster Reporté",
        release_date=date(2026, 12, 9),
        effective_release_date=date(2026, 12, 9),
        status=FilmStatus.UPCOMING.value,
        week_number=0,
        current_rarity="epic",
        initial_rarity="epic",
        source="auto",
    )
    db_session.add_all([f_big, f_small, f_s1_zero, f_upcoming])
    await db_session.commit()

    # Day 1 (Wed 2026-12-02): includes removed showtime + avant-première for f_upcoming (must be EXCLUDED!)
    # plus 1 title-fallback match (tmdbId=None) for f_small
    day1_rows = [
        {"id": f"st_big_d1_{i}", "cinemaId": f"cnc_{i % 3}", "startsAt": "2026-12-02T14:00:00", "removedAt": None, "movie": {"tmdbId": 91001, "title": "Astérix Nubie", "year": 2026}}
        for i in range(60)
    ] + [
        # Removed showtime -> must be ignored
        {"id": "st_removed", "cinemaId": "cnc_99", "startsAt": "2026-12-02T18:00:00", "removedAt": "2026-12-02T10:00:00Z", "movie": {"tmdbId": 91001, "title": "Astérix Nubie", "year": 2026}},
        # Avant-première on 02/12 for film releasing 09/12 -> must be EXCLUDED!
        {"id": "st_ap_1", "cinemaId": "cnc_1", "startsAt": "2026-12-02T20:00:00", "removedAt": None, "movie": {"tmdbId": 91004, "title": "Blockbuster Reporté", "year": 2026}},
        # Small film S2 matched by title fallback (tmdbId=None)
        {"id": "st_small_1", "cinemaId": "cnc_10", "startsAt": "2026-12-02T16:00:00", "removedAt": None, "movie": {"tmdbId": None, "title": "Petit Film Fin Carriere", "year": 2026}},
    ]
    res_d1 = await ingest_daily_showtimes_for_date(
        db_session, target_date=date(2026, 12, 2), raw_showtimes=day1_rows
    )
    await db_session.commit()

    assert res_d1["excluded_removed"] == 1
    assert res_d1["excluded_avant_premiere"] == 1
    assert res_d1["matched_by_title_fallback"] == 1
    assert res_d1["s1_copies_frozen"] == 1

    # Day 2 (Thu 2026-12-03): f_big gets 40 more showtimes across cnc_2, cnc_3, cnc_4 -> total 100 seances, 5 distinct cinemas!
    day2_rows = [
        {"id": f"st_big_d2_{i}", "cinemaId": f"cnc_{2 + (i % 3)}", "startsAt": "2026-12-03T15:00:00", "removedAt": None, "movie": {"tmdbId": 91001, "title": "Astérix Nubie", "year": 2026}}
        for i in range(40)
    ]
    await ingest_daily_showtimes_for_date(
        db_session, target_date=date(2026, 12, 3), raw_showtimes=day2_rows
    )
    await db_session.commit()

    await db_session.refresh(f_big)
    # S1 release_copies was frozen on first observation (3 cinemas) and NOT overwritten later
    assert f_big.release_copies == 3

    wk_big = (
        await db_session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.film_id == f_big.id, FilmWeeklyStat.week_key == "2026-W49")
        )
    ).scalar_one()
    wk_small = (
        await db_session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.film_id == f_small.id, FilmWeeklyStat.week_key == "2026-W49")
        )
    ).scalar_one()
    wk_up = (
        await db_session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.film_id == f_upcoming.id, FilmWeeklyStat.week_key == "2026-W49")
        )
    ).scalar_one_or_none()

    assert wk_big.seances == 100
    assert wk_big.salles == 5  # union of cnc_0,1,2 and cnc_2,3,4
    assert wk_big.rank == 1
    assert wk_small.seances == 1
    assert wk_small.rank == 2
    assert wk_up is None  # avant-première excluded!

    # Maintenance 1: detect TMDB postponement on f_upcoming (09/12 -> 23/12)
    async def mock_tmdb_postponed(tid: int) -> dict:
        if tid == 91004:
            return _tmdb_payload(91004, "Blockbuster Reporté", fr_date="2026-12-23")
        return _tmdb_payload(tid, "Other", fr_date="2026-12-02")

    post_res = await detect_postponed_and_activate_releases(
        db_session,
        tmdb_movie_fn=mock_tmdb_postponed,
        now=datetime(2026, 12, 5, 8, 0, tzinfo=PARIS_TZ),
    )
    await db_session.commit()
    await db_session.refresh(f_upcoming)
    assert post_res["postponed_count"] == 1
    assert f_upcoming.status == FilmStatus.POSTPONED.value
    assert f_upcoming.effective_release_date == date(2026, 12, 23)
    assert f_upcoming.release_date == date(2026, 12, 9)  # original preserved, orange tag updated

    # Maintenance 2: auto-archival < 80 seances on 2026-W49
    # f_big (100) stays IN_THEATERS, f_small (1, S2) -> ARCHIVED, f_s1_zero (0, S1) -> D5 ALERT (NOT archived!)
    arch_res = await apply_auto_archival_for_week(
        db_session, week_key="2026-W49", now=datetime(2026, 12, 9, 6, 0, tzinfo=PARIS_TZ)
    )
    await db_session.commit()
    await db_session.refresh(f_big)
    await db_session.refresh(f_small)
    await db_session.refresh(f_s1_zero)

    assert arch_res["archived_count"] == 1
    assert arch_res["s1_alerts_count"] == 1
    assert f_big.status == FilmStatus.IN_THEATERS.value
    assert f_small.status == FilmStatus.ARCHIVED.value
    assert f_small.last_showing_date == date(2026, 12, 8)
    assert f_s1_zero.status == FilmStatus.IN_THEATERS.value  # D5 guard protected S1 0-seances film!


@pytest.mark.asyncio
async def test_e5_s7_auto_tape_report_switch_airtight_and_idempotent(
    client: AsyncClient,
    db_session: AsyncSession,
    admin_headers: dict[str, str],
) -> None:
    # Seed 2 active films & weekly seances stats for 2026-W49 (Wed 2026-12-02 -> Tue 2026-12-08)
    f1 = Film(
        tmdb_id=92001,
        video_id="film_92001",
        title="Hit Séances #1",
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
        current_rarity="common",
        initial_rarity="common",
        source="auto",
    )
    f2 = Film(
        tmdb_id=92002,
        video_id="film_92002",
        title="Film Moyen #2",
        release_date=date(2026, 12, 2),
        effective_release_date=date(2026, 12, 2),
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
        current_rarity="common",
        initial_rarity="common",
        source="auto",
    )
    db_session.add_all([f1, f2])
    await db_session.flush()
    db_session.add_all(
        [
            FilmWeeklyStat(
                film_id=f1.id,
                week_key="2026-W49",
                week_start_date=date(2026, 12, 2),
                seances=18_500,
                salles=520,
                source="api_cinema",
                is_published=False,
            ),
            FilmWeeklyStat(
                film_id=f2.id,
                week_key="2026-W49",
                week_start_date=date(2026, 12, 2),
                seances=4_200,
                salles=180,
                source="api_cinema",
                is_published=False,
            ),
        ]
    )
    await db_session.commit()

    # 1. Default mode is `manual` -> auto tick MUST NOT publish
    tick_manual = await run_auto_tape_report_tick(
        db_session,
        week_key="2026-W49",
        now=datetime(2026, 12, 9, 15, 0, tzinfo=PARIS_TZ),
    )
    assert tick_manual["action"] == "skipped_manual_mode"

    # 2. Switch cleanly from `/admin/pool` endpoint (`entrees` -> `seances`, `manual` -> `auto`, Plan B Top 20)
    resp_patch = await client.patch(
        "/api/admin/pool/automation-config",
        headers=admin_headers,
        json={
            "weekly_metric": "seances",
            "tape_report_publish_mode": "auto",
            "top20_rank_source": "seances",
            "auto_archive_min_seances": 75,
        },
    )
    assert resp_patch.status_code == 200
    cfg_data = resp_patch.json()
    assert cfg_data["weekly_metric"] == "seances"
    assert cfg_data["tape_report_publish_mode"] == "auto"
    assert cfg_data["top20_rank_source"] == "seances"
    assert cfg_data["auto_archive_min_seances"] == 75

    # 3. Wednesday 11:30 Paris (BEFORE 15h00) -> pre-compute staged ONLY, ZERO leak!
    tick_pre = await run_auto_tape_report_tick(
        db_session,
        week_key="2026-W49",
        now=datetime(2026, 12, 9, 11, 30, tzinfo=PARIS_TZ),
    )
    await db_session.commit()
    assert tick_pre["action"] == "precomputed_staged"
    assert tick_pre["metric_used"] == "seances"
    assert tick_pre["ranks_updated"] == 2

    run_staged = await db_session.get(WeeklyTapeReportRun, "2026-W49")
    assert run_staged is not None and run_staged.status == "staged"
    stat1 = (
        await db_session.execute(
            select(FilmWeeklyStat).where(FilmWeeklyStat.film_id == f1.id, FilmWeeklyStat.week_key == "2026-W49")
        )
    ).scalar_one()
    assert stat1.is_published is False  # airtight before 15h00!
    assert stat1.rank == 1

    # 4. Wednesday 15:00 Paris -> atomic publication!
    tick_pub = await run_auto_tape_report_tick(
        db_session,
        week_key="2026-W49",
        now=datetime(2026, 12, 9, 15, 0, tzinfo=PARIS_TZ),
    )
    await db_session.commit()
    assert tick_pub["action"] == "published_auto"
    assert tick_pub["publish_result"]["metric_used"] == "seances"

    await db_session.refresh(stat1)
    await db_session.refresh(f1)
    assert stat1.is_published is True
    assert f1.current_rarity == Rarity.LEGENDARY.value  # Top 3 upgrade applied from Plan B seances rank!

    # 5. Wednesday 15:01 Paris -> strict idempotency (already_published)
    tick_dup = await run_auto_tape_report_tick(
        db_session,
        week_key="2026-W49",
        now=datetime(2026, 12, 9, 15, 1, tzinfo=PARIS_TZ),
    )
    assert tick_dup["action"] == "already_published"


@pytest.mark.asyncio
async def test_email_password_register_guest_upgrade_and_login(
    client: AsyncClient,
) -> None:
    # 1. Start guest session (keeps guest ID + tutorial boosters)
    r_guest = await client.post("/api/auth/guest", json={})
    assert r_guest.status_code == 201
    guest_data = r_guest.json()
    guest_id = guest_data["user"]["id"]
    guest_headers = {"Authorization": f"Bearer {guest_data['access_token']}"}
    assert guest_data["user"]["is_guest"] is True

    # 2. Promote guest session with email + password + username
    r_reg = await client.post(
        "/api/auth/register",
        headers=guest_headers,
        json={
            "email": "Alice.Cine@StudioLamarck.fr",
            "password": "SuperPassword123!",
            "username": "alice_cine",
        },
    )
    assert r_reg.status_code == 201
    reg_data = r_reg.json()
    assert reg_data["user"]["id"] == guest_id  # same user promoted in-place!
    assert reg_data["user"]["is_guest"] is False
    assert reg_data["user"]["username"] == "alice_cine"
    assert reg_data["user"]["email"] == "alice.cine@studiolamarck.fr"

    # 3. Duplicate email (case-insensitive) -> 409 Conflict
    r_dup = await client.post(
        "/api/auth/register",
        json={
            "email": "alice.cine@studiolamarck.fr",
            "password": "AnotherPassword99!",
            "username": "alice_bis",
        },
    )
    assert r_dup.status_code == 409

    # 4. Wrong password -> 401
    r_bad = await client.post(
        "/api/auth/login",
        json={"email": "alice.cine@studiolamarck.fr", "password": "WrongPassword!"},
    )
    assert r_bad.status_code == 401

    # 5. Valid login -> 200 with same user profile
    r_ok = await client.post(
        "/api/auth/login",
        json={"email": "ALICE.CINE@studiolamarck.fr", "password": "SuperPassword123!"},
    )
    assert r_ok.status_code == 200
    assert r_ok.json()["user"]["id"] == guest_id
    assert r_ok.json()["user"]["username"] == "alice_cine"

    # 6. Providers endpoint reports email enabled
    r_prov = await client.get("/api/auth/providers")
    assert r_prov.status_code == 200
    assert r_prov.json()["email"] is True


@pytest.mark.asyncio
async def test_auto_lock_tuesday_1700_and_fog_lift_1701(
    db_session: AsyncSession,
) -> None:
    # Current-week lock: Sunday 2026-12-20 19:59 Paris -> waiting for 20h00 lock (week 2026-W51 starting Wed 2026-12-16)
    res_wait = await run_auto_lock_tick(
        db_session, now=datetime(2026, 12, 20, 19, 59, tzinfo=PARIS_TZ)
    )
    assert res_wait["action"] == "waiting_lock_window"
    assert res_wait["week_key"] == "2026-W51"

    # Sunday 2026-12-20 20:00 Paris -> locks 2026-W51 and schedules fog lift at 20:01 Paris
    res_lock = await run_auto_lock_tick(
        db_session, now=datetime(2026, 12, 20, 20, 0, tzinfo=PARIS_TZ)
    )
    await db_session.commit()
    assert res_lock["action"] == "locked_auto"
    assert res_lock["week_key"] == "2026-W51"
    run = await db_session.get(WeeklyTapeReportRun, "2026-W51")
    assert run is not None and run.status == "locked"
    assert run.fog_lifted_at == datetime(2026, 12, 20, 20, 1, tzinfo=PARIS_TZ).astimezone(timezone.utc)

    # Sunday 2026-12-20 20:02 Paris -> idempotent already_locked
    res_dup = await run_auto_lock_tick(
        db_session, now=datetime(2026, 12, 20, 20, 2, tzinfo=PARIS_TZ)
    )
    assert res_dup["action"] == "already_locked"


def test_normalize_asyncpg_url_for_neon_and_render() -> None:
    from app.db.session import normalize_asyncpg_url

    neon_url = (
        "postgresql://neondb_owner:secret@ep-cool-123.eu-central-1.aws.neon.tech/neondb"
        "?sslmode=require&channel_binding=require"
    )
    clean, connect_args = normalize_asyncpg_url(neon_url)
    assert clean == "postgresql+asyncpg://neondb_owner:secret@ep-cool-123.eu-central-1.aws.neon.tech/neondb"
    assert "ssl" in connect_args

    local_url = "postgresql+asyncpg://mememasters:pass@postgres:5432/mememasters"
    clean_local, args_local = normalize_asyncpg_url(local_url)
    assert clean_local == local_url
    assert args_local == {}


@pytest.mark.asyncio
async def test_tmdb_image_proxy_blocks_invalid_paths(client: AsyncClient) -> None:
    r_bad = await client.get("/tmdb-img/etc/passwd")
    assert r_bad.status_code == 400
    r_trav = await client.get("/tmdb-img/t/p/../secret.jpg")
    assert r_trav.status_code == 400


@pytest.mark.asyncio
async def test_phase1_and_phase2_audit_regressions(
    client: AsyncClient,
    db_session: AsyncSession,
    admin_headers: dict[str, str],
    tmp_path,
    monkeypatch,
) -> None:
    """Covers Phase 1 & Phase 2 audit fixes:
    - Target-week `week_number` calculation (`S1 -> S2`, `UPCOMING -> S1`) + rejection of far-future `UPCOMING`.
    - Empty-week auto-archival safety guard + daily showtimes 0-cancellation update + missing-day backfill.
    - `critic_score_snapshot` propagation to staged `FilmWeeklyStat` + `sync_film_to_short_catalog` stats preservation.
    - `/api/tape-report/pending` & `/api/tape-report/seen` cinema week wiring + `/tape-report/{wk}` notifications.
    - `/@pseudo` SPA HTML content negotiation with dynamic OpenGraph tags vs JSON API compatibility.
    """
    # 1. Seed 5 films for target week 2026-W51 (Wed 2026-12-16 .. Tue 2026-12-22) + 1 far-future UPCOMING film
    films: list[Film] = [
        # Currently S1 during 2026-W50 (released 2026-12-09), MUST lock as S2 for 2026-W51!
        Film(
            tmdb_id=95001,
            video_id="film_95001",
            title="Film Déjà S1 -> S2",
            release_date=date(2026, 12, 9),
            effective_release_date=date(2026, 12, 9),
            status=FilmStatus.IN_THEATERS.value,
            week_number=1,
            critic_score=70,
            current_rarity="common",
            initial_rarity="common",
            source="auto",
        ),
        # UPCOMING releasing on Wed 2026-12-16 -> MUST lock as S1 for 2026-W51!
        Film(
            tmdb_id=95002,
            video_id="film_95002",
            title="Nouveauté Mercredi -> S1",
            release_date=date(2026, 12, 16),
            effective_release_date=date(2026, 12, 16),
            status=FilmStatus.UPCOMING.value,
            week_number=0,
            current_rarity="uncommon",
            initial_rarity="uncommon",
            source="auto",
        ),
        # Released 3 weeks earlier (2026-11-25) -> S4 during 2026-W51
        Film(
            tmdb_id=95003,
            video_id="film_95003",
            title="Film Longue Carrière -> S4",
            release_date=date(2026, 11, 25),
            effective_release_date=date(2026, 11, 25),
            status=FilmStatus.IN_THEATERS.value,
            week_number=3,
            current_rarity="rare",
            initial_rarity="rare",
            source="auto",
        ),
        Film(
            tmdb_id=95004,
            video_id="film_95004",
            title="Film Salle 4",
            release_date=date(2026, 12, 9),
            effective_release_date=date(2026, 12, 9),
            status=FilmStatus.IN_THEATERS.value,
            week_number=1,
            current_rarity="common",
            initial_rarity="common",
            source="auto",
        ),
        Film(
            tmdb_id=95005,
            video_id="film_95005",
            title="Film Salle 5",
            release_date=date(2026, 12, 9),
            effective_release_date=date(2026, 12, 9),
            status=FilmStatus.IN_THEATERS.value,
            week_number=1,
            current_rarity="common",
            initial_rarity="common",
            source="auto",
        ),
    ]
    far_upcoming = Film(
        tmdb_id=95099,
        video_id="film_95099",
        title="Sortie Trop Lointaine",
        release_date=date(2026, 12, 30),
        effective_release_date=date(2026, 12, 30),
        status=FilmStatus.UPCOMING.value,
        week_number=0,
        current_rarity="epic",
        initial_rarity="epic",
        source="auto",
    )
    db_session.add_all([*films, far_upcoming])
    await db_session.flush()

    assert compute_film_week_number_for_target_week(films[0], date(2026, 12, 16)) == 2
    assert compute_film_week_number_for_target_week(films[1], date(2026, 12, 16)) == 1
    assert compute_film_week_number_for_target_week(films[2], date(2026, 12, 16)) == 4
    assert compute_film_week_number_for_target_week(far_upcoming, date(2026, 12, 16)) == 0

    # Sync all short_catalog rows + seed career & published stat on films[0] to test stat preservation
    db_session.add(
        FilmCareerStat(
            film_id=films[0].id,
            total_entrees=150_000,
            total_seances=8_400,
            best_rank=4,
            weeks_in_theaters=1,
        )
    )
    db_session.add(
        FilmWeeklyStat(
            film_id=films[0].id,
            week_key="2026-W50",
            week_start_date=date(2026, 12, 9),
            entrees=150_000,
            seances=8_400,
            salles=310,
            rank=4,
            critic_score_snapshot=70,
            is_published=True,
        )
    )
    await db_session.flush()
    for f in [*films, far_upcoming]:
        await sync_film_to_short_catalog(db_session, f)
    await db_session.commit()

    # Calling sync_film_to_short_catalog WITHOUT career / latest_published_stat args MUST preserve them!
    short_f0 = await db_session.get(ShortCatalog, films[0].video_id)
    assert short_f0 is not None
    assert short_f0.ai_verdict_json["film"]["last_week_entrees"] == 150_000
    assert short_f0.ai_verdict_json["film"]["career_best_rank"] == 4

    # 2. Empty-week archival guard: 2026-W99 has zero FilmWeeklyStat rows -> MUST skip archival!
    empty_arch = await apply_auto_archival_for_week(
        db_session,
        week_key="2026-W52",
        now=datetime(2026, 12, 30, 6, 0, tzinfo=PARIS_TZ),
    )
    assert empty_arch["skipped_no_weekly_stats"] is True
    assert empty_arch["archived_count"] == 0
    await db_session.refresh(films[2])
    assert films[2].status == FilmStatus.IN_THEATERS.value

    # 3. Daily showtimes cancellation -> zeroes out existing day row + missing-day backfill
    await ingest_daily_showtimes_for_date(
        db_session,
        target_date=date(2026, 12, 16),
        raw_showtimes=[
            {
                "id": "st_95001_1",
                "cinemaId": "cnc_1",
                "startsAt": "2026-12-16T20:00:00",
                "removedAt": None,
                "movie": {"tmdbId": 95001, "title": films[0].title, "year": 2026},
            }
        ],
    )
    # Re-ingest same date where that showtime is now removedAt != None -> daily & weekly count drops to 0
    await ingest_daily_showtimes_for_date(
        db_session,
        target_date=date(2026, 12, 16),
        raw_showtimes=[
            {
                "id": "st_95001_1",
                "cinemaId": "cnc_1",
                "startsAt": "2026-12-16T20:00:00",
                "removedAt": "2026-12-16T12:00:00Z",
                "movie": {"tmdbId": 95001, "title": films[0].title, "year": 2026},
            }
        ],
    )
    day_row = (
        await db_session.execute(
            select(FilmDailyShowtime).where(
                FilmDailyShowtime.film_id == films[0].id,
                FilmDailyShowtime.show_date == date(2026, 12, 16),
            )
        )
    ).scalar_one()
    assert day_row.seances == 0

    # Backfill missing completed days of 2026-W51 when today is Fri 2026-12-18 (Thu 2026-12-17 missing!)
    async def mock_fetch_day(d: date) -> list[dict]:
        return [
            {
                "id": f"bf_{d.isoformat()}_{idx}",
                "cinemaId": f"cnc_{idx}",
                "startsAt": f"{d.isoformat()}T18:00:00",
                "removedAt": None,
                "movie": {"tmdbId": 95001 + idx, "title": films[idx].title, "year": 2026},
            }
            for idx in range(5)
        ]

    bf_res = await backfill_missing_week_showtimes(
        db_session,
        week_key="2026-W51",
        showtimes_fetch_fn=mock_fetch_day,
        now=datetime(2026, 12, 18, 9, 0, tzinfo=PARIS_TZ),
    )
    assert "2026-12-17" in bf_res["backfilled_dates"]
    assert "2026-12-16" not in bf_res["backfilled_dates"]  # already had rows

    # Updating first_day_seances on films[0] succeeds and is synced
    await update_film_pool_fields(
        db_session,
        film_id=films[0].id,
        updates={"first_day_seances": 480},
        actor="test_admin",
    )
    await db_session.commit()
    await db_session.refresh(films[0])
    assert films[0].first_day_seances == 480

    # 4. Register player, test far-UPCOMING draft rejection, lock 2026-W51 on Tue 2026-12-15, and publish Tape Report
    r_reg = await client.post(
        "/api/auth/register",
        json={
            "email": "claire.cine@studiolamarck.fr",
            "password": "SuperPassword123!",
            "username": "claire_cine",
        },
    )
    assert r_reg.status_code in (200, 201), r_reg.text
    p_data = r_reg.json()
    p_uid = p_data["user"]["id"]
    p_headers = {"Authorization": f"Bearer {p_data['access_token']}"}

    import uuid as _uuid
    from app.models.user import User
    from app.services.lineup_service import put_draft_lineup

    p_uuid = _uuid.UUID(p_uid)
    cards: list[UserCard] = []
    for f in [*films, far_upcoming]:
        uc = UserCard(
            user_id=p_uuid,
            video_id=f.video_id,
            film_id=f.id,
            rarity_at_pull=f.current_rarity,
            holo_variant=HoloVariant.NONE.value,
            case_finish_code=HoloVariant.NONE.value,
            stickers_json=[{"id": "echo"}] if f.tmdb_id == 95001 else [],
        )
        db_session.add(uc)
        cards.append(uc)
    await db_session.commit()

    # Draft for 2026-W51 rejecting far_upcoming (2026-12-30 > 2026-12-22)
    player_obj = await db_session.get(User, p_uuid)
    assert player_obj is not None
    with pytest.raises(Exception) as exc_info:
        await put_draft_lineup(
            db_session,
            user=player_obj,
            slots_payload=[
                {"room_number": 1, "user_card_id": cards[0].id},
                {"room_number": 2, "user_card_id": cards[1].id},
                {"room_number": 3, "user_card_id": cards[2].id},
                {"room_number": 4, "user_card_id": cards[3].id},
                {"room_number": 5, "user_card_id": cards[5].id},  # far_upcoming!
            ],
            now=datetime(2026, 12, 15, 14, 0, tzinfo=PARIS_TZ),
        )
    assert getattr(exc_info.value, "status_code", None) == 422

    # Valid 5-room draft for 2026-W51 on Tuesday 2026-12-15 14:00 Paris
    await put_draft_lineup(
        db_session,
        user=player_obj,
        slots_payload=[
            {"room_number": idx + 1, "user_card_id": cards[idx].id}
            for idx in range(5)
        ],
        now=datetime(2026, 12, 15, 14, 0, tzinfo=PARIS_TZ),
    )
    await lock_week_lineups(
        db_session,
        week_key="2026-W51",
        now=datetime(2026, 12, 15, 17, 0, tzinfo=PARIS_TZ),
    )
    await db_session.commit()

    locked_lu = (
        await db_session.execute(
            select(Lineup)
            .options(selectinload(Lineup.slots))
            .where(
                Lineup.user_id == player_obj.id,
                Lineup.week_key == "2026-W51",
            )
        )
    ).scalar_one()
    snap_by_room = {int(sl.room_number): dict(sl.snapshot_json or {}) for sl in locked_lu.slots}
    assert snap_by_room[1]["week_number"] == 2  # S1 on Tue 15/12 -> S2 for Wed 16/12!
    assert snap_by_room[2]["week_number"] == 1  # UPCOMING 16/12 -> S1!
    assert snap_by_room[3]["week_number"] == 4  # S3 on Tue 15/12 -> S4 for Wed 16/12!

    # Publish 2026-W51 Tape Report -> check pending endpoint, notification link_path, and mark seen!
    r_pub = await client.post(
        "/api/admin/tape-report/weeks/2026-W51/publish",
        headers=admin_headers,
        json={},
    )
    assert r_pub.status_code == 200, r_pub.text

    notif = (
        await db_session.execute(
            select(Notification).where(
                Notification.user_id == player_obj.id,
                Notification.kind == "tape_report",
            )
        )
    ).scalar_one()
    assert notif.link_path == "/tape-report/2026-W51"

    r_pend = await client.get("/api/tape-report/pending", headers=p_headers)
    assert r_pend.status_code == 200
    assert r_pend.json()["has_pending"] is True
    assert r_pend.json()["pending_week_key"] == "2026-W51"

    r_seen = await client.post("/api/tape-report/seen", headers=p_headers, json={})
    assert r_seen.status_code == 200

    r_pend_after = await client.get("/api/tape-report/pending", headers=p_headers)
    assert r_pend_after.status_code == 200
    assert r_pend_after.json()["has_pending"] is False
    assert r_pend_after.json()["pending_week_key"] is None

    # 5. /@claire_cine content negotiation: JSON by default vs SPA HTML with dynamic OG tags for browsers
    r_at_json = await client.get("/@claire_cine")
    assert r_at_json.status_code == 200
    assert r_at_json.json()["username"] == "claire_cine"

    fake_dist = tmp_path / "dist"
    fake_dist.mkdir()
    (fake_dist / "index.html").write_text(
        "<!doctype html><html><head><title>filmarena</title></head><body><div id='root'></div></body></html>",
        encoding="utf-8",
    )
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "FRONTEND_DIST_DIR", str(fake_dist))
    r_at_html = await client.get("/@claire_cine", headers={"Accept": "text/html,application/xhtml+xml"})
    assert r_at_html.status_code == 200
    assert "text/html" in r_at_html.headers["content-type"]
    assert "@claire_cine sur FloydBook" in r_at_html.text
    assert "/@claire_cine/export.png?format=og" in r_at_html.text
