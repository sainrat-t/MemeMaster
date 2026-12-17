"""Sprint 6 Pipeline Unit Tests — api-cinema.com client, FR trailer views, & Paris scheduler."""

from __future__ import annotations

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

import httpx
import pytest

from mememasters_pipeline.api_cinema_client import (
    ApiCinemaClient,
    MockApiCinemaClient,
    aggregate_showtimes_for_date,
    should_run_auto_tape_report_action,
)
from mememasters_pipeline.cli import app as cli_app
from mememasters_pipeline.youtube_client import (
    YouTubeVideoMetadata,
    aggregate_fr_trailer_views,
)

PARIS_TZ = ZoneInfo("Europe/Paris")


@pytest.mark.asyncio
async def test_api_cinema_client_cursor_pagination_and_quota_header() -> None:
    calls: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(dict(request.url.params))
        cursor = request.url.params.get("cursor")
        if cursor is None:
            return httpx.Response(
                200,
                headers={"x-weekly-quota-remaining": "84"},
                json={
                    "data": [
                        {"id": "st_1", "cinemaId": "cnc_1", "startsAt": "2026-12-08T14:00:00", "removedAt": None, "movie": {"tmdbId": 100}},
                    ],
                    "meta": {"limit": 50, "total": 2, "nextCursor": "CUR_PAGE_2"},
                },
            )
        return httpx.Response(
            200,
            headers={"x-weekly-quota-remaining": "83"},
            json={
                "data": [
                    {"id": "st_2", "cinemaId": "cnc_2", "startsAt": "2026-12-08T18:00:00", "removedAt": None, "movie": {"tmdbId": 100}},
                ],
                "meta": {"limit": 50, "total": 2, "nextCursor": None},
            },
        )

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as http_client:
        client = ApiCinemaClient("ac_test_key", http_client=http_client)
        rows = await client.fetch_fr_showtimes_for_date(date(2026, 12, 8))

    assert len(rows) == 2
    assert client.requests_made == 2
    assert client.last_weekly_quota_remaining == 83
    assert calls[0]["country"] == "FR"
    assert calls[1]["cursor"] == "CUR_PAGE_2"


@pytest.mark.asyncio
async def test_aggregate_showtimes_excludes_removed_and_avant_premieres() -> None:
    mock_client = MockApiCinemaClient(
        showtimes_by_date={
            "2026-12-08": [
                {"id": "s1", "cinemaId": "cnc_1", "startsAt": "2026-12-08T14:00:00", "removedAt": None, "movie": {"tmdbId": 101, "title": "Film Actif", "year": 2026}},
                {"id": "s2", "cinemaId": "cnc_2", "startsAt": "2026-12-08T19:00:00", "removedAt": None, "movie": {"tmdbId": 101, "title": "Film Actif", "year": 2026}},
                {"id": "s2", "cinemaId": "cnc_2", "startsAt": "2026-12-08T19:00:00", "removedAt": None, "movie": {"tmdbId": 101, "title": "Film Actif", "year": 2026}},  # dup id
                {"id": "s3", "cinemaId": "cnc_3", "startsAt": "2026-12-08T21:00:00", "removedAt": "2026-12-08T12:00:00Z", "movie": {"tmdbId": 101, "title": "Film Actif", "year": 2026}},  # removed
                {"id": "s4", "cinemaId": "cnc_4", "startsAt": "2026-12-08T20:30:00", "removedAt": None, "movie": {"tmdbId": 202, "title": "Avant-Première", "year": 2026}},  # releases 09/12
            ]
        }
    )
    raw = await mock_client.fetch_fr_showtimes_for_date(date(2026, 12, 8))
    agg = aggregate_showtimes_for_date(
        raw,
        target_date=date(2026, 12, 8),
        release_date_by_tmdb={101: date(2026, 12, 2), 202: date(2026, 12, 9)},
    )
    assert len(agg) == 1
    entry = agg[(101, "", None)]
    assert entry.seances == 2
    assert entry.salles == 2


def test_aggregate_fr_trailer_views_unlisted_and_spot_exclusion() -> None:
    now = datetime.now(timezone.utc)
    meta = {
        "BA1": YouTubeVideoMetadata("BA1", "C1", "SND", "Bande-annonce VF", "", [], now, 130, 1_500_000, 1000, 10, "public", True),
        "TS1": YouTubeVideoMetadata("TS1", "C1", "SND", "Teaser 30s", "", [], now, 30, 300_000, 200, 5, "unlisted", True),
        "SP1": YouTubeVideoMetadata("SP1", "C1", "SND", "Spot 20s TV", "", [], now, 20, 800_000, 100, 1, "public", True),
    }
    res = aggregate_fr_trailer_views(
        [
            {"key": "BA1", "official": True, "name": "Bande-annonce VF"},
            {"key": "TS1", "official": True, "name": "Teaser"},
            {"key": "SP1", "official": True, "name": "Spot 20s"},
        ],
        meta,
    )
    assert res["yt_fr_views"] == 1_800_000
    assert [v["key"] for v in res["videos_used"]] == ["BA1", "TS1"]


def test_auto_tape_report_paris_scheduler_windows() -> None:
    wed_0959 = datetime(2026, 12, 9, 9, 59, tzinfo=PARIS_TZ).astimezone(timezone.utc)
    wed_1100 = datetime(2026, 12, 9, 11, 0, tzinfo=PARIS_TZ).astimezone(timezone.utc)
    wed_1500 = datetime(2026, 12, 9, 15, 0, tzinfo=PARIS_TZ).astimezone(timezone.utc)

    assert should_run_auto_tape_report_action(wed_1500, publish_mode="manual")[0] == "skip_manual"
    assert should_run_auto_tape_report_action(wed_0959, publish_mode="auto") == ("wait", "2026-W49")
    assert should_run_auto_tape_report_action(wed_1100, publish_mode="auto") == ("precompute", "2026-W49")
    assert should_run_auto_tape_report_action(wed_1500, publish_mode="auto") == ("publish", "2026-W49")


def test_sprint6_cli_commands_registered() -> None:
    cmd_names = {cmd.name for cmd in cli_app.registered_commands}
    for expected in ("worker", "trailer-stats", "ingest-wave", "daily-showtimes", "maintenance-sync", "tape-report-tick", "lock-tick"):
        assert expected in cmd_names
