"""Fast DB-free unit & route tests verifying Phase 1 & Phase 2 audit fixes."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.constants import FilmStatus
from app.db.session import get_db
from app.main import app as fastapi_app
from app.models.film import Film
from app.models.game import UserCard
from app.models.lineup import WeeklyTapeReportRun
from app.models.user import User
from app.schemas import ShowcaseOut
from app.services.auto_pipeline_service import apply_auto_archival_for_week
from app.services.lineup_service import (
    CaseFinishSpec,
    CaseTierSpec,
    build_slot_snapshot,
    compute_film_week_number_for_target_week,
)
from app.services.tape_report_service import _find_pending_cinema_week_for_user


def _make_film(*, release_date: date, effective_release_date: date | None = None, status: str, week_number: int) -> Film:
    return Film(
        id=uuid.uuid4(),
        tmdb_id=99001,
        video_id="film_99001",
        title="Film Test Semaine",
        release_date=release_date,
        effective_release_date=effective_release_date or release_date,
        status=status,
        week_number=week_number,
        origin_country="FR",
        genres_json=["DRA"],
        cast_json=["Acteur A"],
        directors_json=["Cinéaste B"],
        runtime_minutes=105,
        release_copies=220,
        current_rarity="common",
        initial_rarity="common",
        source="auto",
    )


def test_compute_film_week_number_for_target_week_and_snapshot() -> None:
    target_wed = date(2026, 12, 16)  # 2026-W51 (Wed 16/12 .. Tue 22/12)

    # 1. Film released Wed 2026-12-09 (currently S1 on Tue 15/12) -> locks as S2 for 2026-W51
    f_s1_to_s2 = _make_film(
        release_date=date(2026, 12, 9),
        status=FilmStatus.IN_THEATERS.value,
        week_number=1,
    )
    assert compute_film_week_number_for_target_week(f_s1_to_s2, target_wed) == 2

    # 2. UPCOMING film releasing Wed 2026-12-16 -> locks as S1 for 2026-W51
    f_upcoming_s1 = _make_film(
        release_date=date(2026, 12, 16),
        status=FilmStatus.UPCOMING.value,
        week_number=0,
    )
    assert compute_film_week_number_for_target_week(f_upcoming_s1, target_wed) == 1

    # 3. UPCOMING film releasing 2 weeks later (Wed 2026-12-30) -> not yet in theaters (0)
    f_far = _make_film(
        release_date=date(2026, 12, 30),
        status=FilmStatus.UPCOMING.value,
        week_number=0,
    )
    assert compute_film_week_number_for_target_week(f_far, target_wed) == 0

    # 4. Film released 3 weeks earlier (Wed 2026-11-25) -> locks as S4 (eligible for Les Increvables)
    f_s3_to_s4 = _make_film(
        release_date=date(2026, 11, 25),
        status=FilmStatus.IN_THEATERS.value,
        week_number=3,
    )
    assert compute_film_week_number_for_target_week(f_s3_to_s4, target_wed) == 4

    # 5. build_slot_snapshot freezes target-week S2 instead of stale Tuesday S1
    card = UserCard(
        id=uuid.uuid4(),
        user_id=uuid.uuid4(),
        video_id=f_s1_to_s2.video_id,
        film_id=f_s1_to_s2.id,
        rarity_at_pull="common",
        holo_variant="none",
        case_finish_code="none",
        stickers_json=[],
    )
    tiers = {
        0: CaseTierSpec(
            tier=0,
            code="none",
            display_name="Standard",
            multi_add=0.0,
            multi_times=1.0,
            recycle_multiplier=1.0,
            drop_budget=1.0,
        )
    }
    finishes = {
        "none": CaseFinishSpec(
            code="none",
            tier=0,
            display_name="Standard",
            visual_code="none",
            drop_rate=1.0,
            is_default_for_tier=True,
        )
    }
    snap = build_slot_snapshot(
        room_number=1,
        card=card,
        film=f_s1_to_s2,
        short=None,
        tiers=tiers,
        finishes_by_code=finishes,
        target_week_start=target_wed,
    )
    assert snap["week_number"] == 2


def test_no_duplicate_admin_pool_routes_registered() -> None:
    seen: set[tuple[str, str]] = set()
    duplicates: list[tuple[str, str]] = []
    for route in fastapi_app.routes:
        path = getattr(route, "path", "")
        methods = getattr(route, "methods", set()) or set()
        if path.startswith("/api/admin/pool"):
            for m in methods:
                key = (m, path)
                if key in seen:
                    duplicates.append(key)
                seen.add(key)
    assert duplicates == []


@pytest.mark.asyncio
async def test_showcase_handle_content_negotiation_json_vs_spa_html(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake_showcase = ShowcaseOut(
        username="alice_cine",
        profile_title="Projectionniste",
        collection_score=420,
        unique_cards_owned=9,
        total_cards_owned=12,
        max_slots=6,
        badges=[],
        cards=[],
        avatar=None,
        story_export_url="https://filmarena.studiolamarck.fr/@alice_cine/export.png?format=story",
        og_export_url="https://filmarena.studiolamarck.fr/@alice_cine/export.png?format=og",
    )

    monkeypatch.setattr(
        "app.api.routes.showcase.get_public_showcase",
        AsyncMock(return_value=fake_showcase),
    )

    async def _dummy_db():
        yield None

    fastapi_app.dependency_overrides[get_db] = _dummy_db
    try:
        fake_dist = tmp_path / "dist"
        fake_dist.mkdir()
        (fake_dist / "index.html").write_text(
            "<!doctype html><html><head><title>filmarena</title></head><body><div id='root'></div></body></html>",
            encoding="utf-8",
        )
        monkeypatch.setattr(get_settings(), "FRONTEND_DIST_DIR", str(fake_dist))

        transport = ASGITransport(app=fastapi_app)
        async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
            # Default API / test client (`Accept: */*`) -> JSON ShowcaseOut
            r_json = await ac.get("/@alice_cine")
            assert r_json.status_code == 200
            assert r_json.json()["username"] == "alice_cine"

            # Browser / social preview (`Accept: text/html`) -> SPA HTML + injected OpenGraph meta tags
            r_html = await ac.get("/@alice_cine", headers={"Accept": "text/html,application/xhtml+xml"})
            assert r_html.status_code == 200
            assert "text/html" in r_html.headers["content-type"]
            assert "Vitrine de @alice_cine · filmarena" in r_html.text
            assert "https://filmarena.studiolamarck.fr/@alice_cine/export.png?format=og" in r_html.text
    finally:
        fastapi_app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_empty_week_auto_archival_guard_and_pending_cinema_week(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # 1. Empty week stats -> apply_auto_archival_for_week MUST skip and archive 0 films
    f_active = _make_film(
        release_date=date(2026, 11, 25),
        status=FilmStatus.IN_THEATERS.value,
        week_number=3,
    )
    monkeypatch.setattr(
        "app.services.auto_pipeline_service.get_all_game_configs",
        AsyncMock(return_value={}),
    )

    res_in_theaters = MagicMock()
    res_in_theaters.scalars.return_value.all.return_value = [f_active]
    res_empty_stats = MagicMock()
    res_empty_stats.scalars.return_value.all.return_value = []

    mock_session = MagicMock()
    mock_session.execute = AsyncMock(side_effect=[res_in_theaters, res_empty_stats])

    arch_out = await apply_auto_archival_for_week(
        mock_session,
        week_key="2026-W51",
        now=datetime(2026, 12, 16, 5, 0, tzinfo=timezone.utc),
    )
    assert arch_out["skipped_no_weekly_stats"] is True
    assert arch_out["archived_count"] == 0
    assert f_active.status == FilmStatus.IN_THEATERS.value

    # 2. Pending Cinema Tape Report week detection + seen cutoff
    pub_at = datetime(2026, 12, 16, 14, 0, tzinfo=timezone.utc)
    run = WeeklyTapeReportRun(
        week_key="2026-W50",
        week_start_date=date(2026, 12, 9),
        status="published",
        published_at=pub_at,
        upgrades_json=[],
        archives_json=[],
    )
    user = User(
        id=uuid.uuid4(),
        username="bob_cine",
        is_guest=False,
        last_tape_report_seen_at=None,
    )

    res_run = MagicMock()
    res_run.scalar_one_or_none.return_value = run
    res_has_score = MagicMock()
    res_has_score.scalar_one_or_none.return_value = uuid.uuid4()

    sess_pending = MagicMock()
    sess_pending.execute = AsyncMock(side_effect=[res_run, res_has_score])

    wk, p_at, up_cnt, arch_cnt = await _find_pending_cinema_week_for_user(
        sess_pending, user=user, cards=[]
    )
    assert wk == "2026-W50"
    assert p_at == pub_at

    # Once last_tape_report_seen_at >= published_at -> no longer pending!
    user.last_tape_report_seen_at = pub_at
    sess_seen = MagicMock()
    sess_seen.execute = AsyncMock(return_value=res_run)
    wk_after, _, _, _ = await _find_pending_cinema_week_for_user(
        sess_seen, user=user, cards=[]
    )
    assert wk_after is None


@pytest.mark.asyncio
async def test_api_cinema_weekly_quota_guard_and_minute_retry(monkeypatch: pytest.MonkeyPatch) -> None:
    import httpx
    from fastapi import HTTPException
    from app.services import auto_pipeline_service as aps

    # Avoid real sleeping in unit test
    sleeps: list[float] = []

    async def fake_sleep(sec: float) -> None:
        sleeps.append(sec)

    monkeypatch.setattr(aps.asyncio, "sleep", fake_sleep)

    # 1. Pre-flight weekly quota guard aborts after page 1 instead of burning remaining quota
    page1_too_big = httpx.Response(
        200,
        headers={
            "X-Weekly-Quota-Limit": "100",
            "X-Weekly-Quota-Remaining": "38",
            "X-RateLimit-Remaining": "59",
        },
        json={
            "data": [{"id": f"st_{i}"} for i in range(50)],
            "meta": {"limit": 50, "total": 19964, "nextCursor": "cur_2"},
        },
        request=httpx.Request("GET", "https://api.api-cinema.com/v1/showtimes"),
    )
    mock_client_quota = MagicMock()
    mock_client_quota.get = AsyncMock(return_value=page1_too_big)
    with pytest.raises(HTTPException) as exc_info:
        await aps.fetch_api_cinema_showtimes_for_date(
            date(2026, 12, 17), api_key="test_key", http_client=mock_client_quota
        )
    assert exc_info.value.status_code == 429
    assert "quota hebdomadaire" in exc_info.value.detail.lower()
    assert mock_client_quota.get.await_count == 1

    # 2. Per-minute 429 triggers backoff sleep + retry and completes pagination cleanly
    resp_429 = httpx.Response(
        429,
        headers={"Retry-After": "2", "X-Weekly-Quota-Remaining": "500"},
        request=httpx.Request("GET", "https://api.api-cinema.com/v1/showtimes"),
    )
    resp_ok_1 = httpx.Response(
        200,
        headers={"X-Weekly-Quota-Remaining": "499", "X-RateLimit-Remaining": "40"},
        json={"data": [{"id": "st_1"}], "meta": {"limit": 50, "total": 2, "nextCursor": "c2"}},
        request=httpx.Request("GET", "https://api.api-cinema.com/v1/showtimes"),
    )
    resp_ok_2 = httpx.Response(
        200,
        headers={"X-Weekly-Quota-Remaining": "498", "X-RateLimit-Remaining": "39"},
        json={"data": [{"id": "st_2"}], "meta": {"limit": 50, "total": 2, "nextCursor": None}},
        request=httpx.Request("GET", "https://api.api-cinema.com/v1/showtimes"),
    )
    mock_client_retry = MagicMock()
    mock_client_retry.get = AsyncMock(side_effect=[resp_429, resp_ok_1, resp_ok_2])
    rows = await aps.fetch_api_cinema_showtimes_for_date(
        date(2026, 12, 17), api_key="test_key", http_client=mock_client_retry
    )
    assert [r["id"] for r in rows] == ["st_1", "st_2"]
    assert len(sleeps) == 1 and sleeps[0] >= 2.0
