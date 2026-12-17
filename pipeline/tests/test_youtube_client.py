"""Tests for the retained Fantasy Box-Office pipeline utilities (YouTube trailer client & CLI)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from mememasters_pipeline.cli import app as cli_app
from mememasters_pipeline.youtube_client import (
    MockYouTubeClient,
    YouTubeVideoMetadata,
    parse_iso8601_duration,
)


def _make_trailer(**overrides) -> YouTubeVideoMetadata:
    base = dict(
        video_id="TRL12345678",
        channel_id="UCSTUDIO001",
        channel_title="Pathé Films",
        title="Bande-annonce officielle VF",
        description="Au cinéma mercredi prochain.",
        tags=["bande-annonce", "cinema"],
        published_at=datetime.now(timezone.utc) - timedelta(days=10),
        duration_sec=135,
        view_count=850_000,
        like_count=24_000,
        comment_count=1_200,
        privacy_status="public",
        embeddable=True,
    )
    base.update(overrides)
    return YouTubeVideoMetadata(**base)


def test_iso8601_duration_parser() -> None:
    assert parse_iso8601_duration("PT45S") == 45
    assert parse_iso8601_duration("PT2M15S") == 135
    assert parse_iso8601_duration("PT1M") == 60
    assert parse_iso8601_duration("PT2H1M3S") == 7263


@pytest.mark.asyncio
async def test_mock_youtube_client_fetches_trailer_views() -> None:
    trailer = _make_trailer(video_id="TRAILER0001", view_count=1_450_000)
    client = MockYouTubeClient(videos_by_id={"TRAILER0001": trailer})
    try:
        res = await client.get_videos_batch(["TRAILER0001", "MISSING0001"])
    finally:
        await client.aclose()

    assert set(res.keys()) == {"TRAILER0001"}
    assert res["TRAILER0001"].view_count == 1_450_000
    assert res["TRAILER0001"].embeddable is True


def test_pipeline_cli_registers_active_commands_only() -> None:
    cmd_names = {cmd.name for cmd in cli_app.registered_commands}
    assert "worker" in cmd_names
    assert "trailer-stats" in cmd_names
    # Obsolete Shorts commands must no longer be registered
    for archived in ("harvest", "benchmark", "verify-short", "calibrate", "maintain"):
        assert archived not in cmd_names
