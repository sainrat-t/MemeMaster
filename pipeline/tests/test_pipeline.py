"""Automated tests for MemeMasters Pipeline (Jalon 2): HEAD verifier, filters, AI Jury benchmark, Phase 0 & Maintenance."""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import pandas as pd
import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from mememasters_pipeline.ai_jury import BENCHMARK_MODEL_ORDER
from mememasters_pipeline.benchmark import run_benchmark_sequence
from mememasters_pipeline.filters import (
    apply_rising_quota,
    check_anti_compilation_heuristics,
    check_engagement_filter,
    check_technical_filter,
)
from mememasters_pipeline.maintenance_worker import run_weekly_maintenance
from mememasters_pipeline.phase0_calibration import analyze_catalog_dataframe
from mememasters_pipeline.shorts_verifier import ShortsVerifier
from mememasters_pipeline.youtube_client import (
    MockYouTubeClient,
    YouTubeVideoMetadata,
    parse_iso8601_duration,
)

DATA_DIR = Path(__file__).resolve().parents[1] / "data"


def _make_video(**overrides) -> YouTubeVideoMetadata:
    base = dict(
        video_id="VID12345678",
        channel_id="UCORIG0001",
        channel_title="Original Creator",
        title="Incredible Physics Trick In 30 Seconds #shorts",
        description="Original demonstration.",
        tags=["physics", "shorts"],
        published_at=datetime.now(timezone.utc) - timedelta(days=30),
        duration_sec=35,
        view_count=1_200_000,
        like_count=65_000,
        comment_count=450,
        privacy_status="public",
        embeddable=True,
    )
    base.update(overrides)
    return YouTubeVideoMetadata(**base)


def test_iso8601_duration_parser() -> None:
    assert parse_iso8601_duration("PT45S") == 45
    assert parse_iso8601_duration("PT1M") == 60
    assert parse_iso8601_duration("PT1M5S") == 65
    assert parse_iso8601_duration("PT2H1M3S") == 7263


@pytest.mark.asyncio
async def test_shorts_head_verifier_accepts_200_and_rejects_303_redirect() -> None:
    def _mock_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/REALSHORT01"):
            return httpx.Response(200)
        return httpx.Response(
            303, headers={"Location": "https://www.youtube.com/watch?v=HORIZVIDEO1"}
        )

    transport = httpx.MockTransport(_mock_handler)
    async with httpx.AsyncClient(transport=transport) as http_client:
        verifier = ShortsVerifier(http_client=http_client)
        res = await verifier.check_many(["REALSHORT01", "HORIZVIDEO1"])

    assert res["REALSHORT01"].is_valid_short is True
    assert res["REALSHORT01"].status_code == 200
    assert res["HORIZVIDEO1"].is_valid_short is False
    assert res["HORIZVIDEO1"].status_code == 303


def test_deterministic_filters_and_90_10_rising_age_guard() -> None:
    # Technical filter rejects >60s, private, non-embeddable
    assert check_technical_filter(_make_video(duration_sec=61)).passed is False
    assert check_technical_filter(_make_video(privacy_status="unlisted")).passed is False
    assert check_technical_filter(_make_video(embeddable=False)).passed is False
    assert check_technical_filter(_make_video()).passed is True

    # Engagement filter enforces likes/views >= 3% and min comments
    assert check_engagement_filter(_make_video(view_count=1_000_000, like_count=10_000)).passed is False
    assert check_engagement_filter(_make_video(comment_count=3)).passed is False
    assert check_engagement_filter(_make_video()).passed is True

    # Anti-compilation regex catches traps
    assert check_anti_compilation_heuristics(_make_video(title="Memes That Cured My Depression")).passed is False
    assert check_anti_compilation_heuristics(_make_video(title="Daily Dose of Memes Part 2/5")).passed is False
    assert check_anti_compilation_heuristics(_make_video()).passed is True

    # 90/10 Rising age guard: 9 mature + 5 rising -> max 1 rising allowed (1 / 10 = 10%)
    now = datetime.now(timezone.utc)
    mature = [_make_video(video_id=f"MATURE0000{i}", published_at=now - timedelta(days=30)) for i in range(9)]
    rising = [_make_video(video_id=f"RISING0000{i}", published_at=now - timedelta(days=2)) for i in range(5)]
    accepted, rejected = apply_rising_quota(mature + rising, min_age_days=14, max_rising_ratio=0.10, now=now)
    assert len(accepted) == 10
    assert len(rejected) == 4


def test_ai_jury_benchmark_exact_model_progression(tmp_path: Path) -> None:
    summary = run_benchmark_sequence(
        sample_path=DATA_DIR / "benchmark_sample.json",
        offline=True,
        run_all=True,
        output_dir=tmp_path,
    )
    assert tuple(summary["order"]) == (
        "gemini-2.5-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash",
    )
    assert tuple(BENCHMARK_MODEL_ORDER) == tuple(summary["order"])
    assert len(summary["rounds"]) == 3
    assert summary["selected_model"] == "gemini-2.5-flash-lite"
    assert (tmp_path / "ai_jury_benchmark.json").exists()
    assert (tmp_path / "ai_jury_benchmark.md").exists()
    # Cheapest model costs strictly less than Round 2 and Round 3
    costs = [r["projected_cost_10k_usd"] for r in summary["rounds"]]
    assert costs[0] < costs[1] < costs[2]


def test_phase0_calibration_produces_monotonic_thresholds() -> None:
    rows = []
    themes = ["humor", "gaming", "science", "sports"]
    for i in range(200):
        views = int(50_000 * (1.045 ** i))
        rows.append(
            {
                "video_id": f"CAL{i:08d}",
                "theme": themes[i % len(themes)],
                "view_count": views,
                "like_count": int(views * 0.05),
                "comment_count": 100,
                "engagement_rate": 0.05,
                "status": "active",
            }
        )
    report = analyze_catalog_dataframe(pd.DataFrame(rows))
    assert report["total_shorts"] == 200
    th = report["proposed_thresholds"]
    assert th["common"] < th["uncommon"] < th["rare"] < th["super_rare"] < th["ultra_rare"] < th["legendary"]


@pytest.mark.asyncio
async def test_weekly_maintenance_upward_only_early_pull_and_lost_media() -> None:
    db_url = os.environ.get(
        "DATABASE_URL",
        "postgresql+asyncpg://mememasters:mememasters_dev_password_change_me@postgres:5432/mememasters",
    )
    prefix, db_name = db_url.rsplit("/", 1)
    test_db_url = f"{prefix}/{db_name}_test" if not db_name.endswith("_test") else db_url

    engine = create_async_engine(test_db_url)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime.now(timezone.utc)
    vids = ("MNT_PROMO01", "MNT_NODOWN1", "MNT_LOST001", "MNT_RECOV01", "MNT_NOEMB01")

    try:
        async with factory() as session:
            await session.execute(
                text("DELETE FROM shorts_catalog WHERE video_id = ANY(:vids)"),
                {"vids": list(vids)},
            )
            for vid, rarity, views in (
                ("MNT_PROMO01", "common", 100_000),
                ("MNT_NODOWN1", "rare", 3_000_000),
                ("MNT_LOST001", "rare", 3_500_000),
                ("MNT_RECOV01", "common", 200_000),
                ("MNT_NOEMB01", "rare", 2_500_000),
            ):
                await session.execute(
                    text(
                        """
                        INSERT INTO shorts_catalog (
                            video_id, channel_id, channel_title, raw_title, clean_title, theme,
                            status, current_rarity, view_count, like_count, comment_count,
                            engagement_rate, duration_sec, published_at, created_at, stats_updated_at
                        ) VALUES (
                            :vid, NULL, 'Test Creator', 'Title', 'Title', 'science',
                            'active', :rarity, :views, 5000, 100, 0.05, 30, :pub, :now, :now
                        )
                        """
                    ),
                    {"vid": vid, "rarity": rarity, "views": views, "pub": now - timedelta(days=30), "now": now},
                )
            await session.commit()

            # Refresh #1 (Day 0):
            # - MNT_PROMO01 explodes to 30M views -> promotes upward (legendary / ultra_rare)
            # - MNT_NODOWN1 drops to 100k views -> stays rare (never downgraded)
            # - MNT_LOST001 & MNT_RECOV01 missing -> 1st failure: suspended (NOT lost_media yet!)
            # - MNT_NOEMB01 has embeddable=False -> suspended + curation review (NOT lost_media)
            mock_yt_1 = MockYouTubeClient(
                videos_by_id={
                    "MNT_PROMO01": _make_video(video_id="MNT_PROMO01", view_count=30_000_000, like_count=1_800_000),
                    "MNT_NODOWN1": _make_video(video_id="MNT_NODOWN1", view_count=100_000, like_count=5_000),
                    "MNT_NOEMB01": _make_video(video_id="MNT_NOEMB01", embeddable=False),
                }
            )
            stats_1 = await run_weekly_maintenance(
                session, youtube_client=mock_yt_1, now_override=now, only_video_ids=list(vids)
            )
            assert stats_1.rarity_promotions == 1
            assert stats_1.newly_suspended == 3
            assert stats_1.curation_flagged == 1
            assert stats_1.lost_media_marked == 0

            res_1 = await session.execute(
                text("SELECT video_id, status, current_rarity FROM shorts_catalog WHERE video_id = ANY(:vids)"),
                {"vids": list(vids)},
            )
            rows_1 = {r[0]: (r[1], r[2]) for r in res_1.fetchall()}
            assert rows_1["MNT_PROMO01"][0] == "active"
            assert rows_1["MNT_PROMO01"][1] in ("legendary", "ultra_rare")
            assert rows_1["MNT_NODOWN1"] == ("active", "rare")
            assert rows_1["MNT_LOST001"] == ("suspended", "rare")
            assert rows_1["MNT_RECOV01"] == ("suspended", "common")
            assert rows_1["MNT_NOEMB01"] == ("suspended", "rare")

            # Refresh #2 (Day +3, < 7 days):
            # - MNT_LOST001 still missing -> MUST stay suspended (< 7 days)
            # - MNT_RECOV01 back online -> MUST return to active pool!
            mock_yt_2 = MockYouTubeClient(
                videos_by_id={
                    "MNT_PROMO01": _make_video(video_id="MNT_PROMO01", view_count=30_000_000, like_count=1_800_000),
                    "MNT_NODOWN1": _make_video(video_id="MNT_NODOWN1", view_count=100_000, like_count=5_000),
                    "MNT_RECOV01": _make_video(video_id="MNT_RECOV01", view_count=250_000, like_count=15_000),
                    "MNT_NOEMB01": _make_video(video_id="MNT_NOEMB01", embeddable=False),
                }
            )
            stats_2 = await run_weekly_maintenance(
                session,
                youtube_client=mock_yt_2,
                now_override=now + timedelta(days=3),
                only_video_ids=list(vids),
            )
            assert stats_2.lost_media_marked == 0
            assert stats_2.recovered_shorts == 1

            # Refresh #3 (Day +8, >= 7 days):
            # - MNT_LOST001 still missing -> NOW becomes lost_media!
            # - MNT_NOEMB01 still embeddable=False -> stays suspended (NEVER lost_media!)
            stats_3 = await run_weekly_maintenance(
                session,
                youtube_client=mock_yt_2,
                now_override=now + timedelta(days=8),
                only_video_ids=list(vids),
            )
            assert stats_3.lost_media_marked == 1

            res_3 = await session.execute(
                text(
                    "SELECT video_id, status, current_rarity, COALESCE(needs_curation_review, FALSE) "
                    "FROM shorts_catalog WHERE video_id = ANY(:vids)"
                ),
                {"vids": list(vids)},
            )
            rows_3 = {r[0]: (r[1], r[2], bool(r[3])) for r in res_3.fetchall()}
            assert rows_3["MNT_LOST001"] == ("lost_media", "rare", False)
            assert rows_3["MNT_NOEMB01"] == ("suspended", "rare", True)

            # Refresh #4 (Day +15): even if MNT_LOST001 reappears on YouTube, Lost Media is definitive!
            mock_yt_4 = MockYouTubeClient(
                videos_by_id={
                    vid: _make_video(video_id=vid, view_count=90_000_000, like_count=5_000_000)
                    for vid in vids
                }
            )
            await run_weekly_maintenance(
                session,
                youtube_client=mock_yt_4,
                now_override=now + timedelta(days=15),
                only_video_ids=list(vids),
            )

            res_final = await session.execute(
                text("SELECT video_id, status, current_rarity FROM shorts_catalog WHERE video_id = ANY(:vids)"),
                {"vids": list(vids)},
            )
            rows_final = {r[0]: (r[1], r[2]) for r in res_final.fetchall()}
            assert rows_final["MNT_LOST001"] == ("lost_media", "rare")
            assert rows_final["MNT_RECOV01"][0] == "active"
            assert rows_final["MNT_NOEMB01"][0] == "active"
    finally:
        await engine.dispose()
