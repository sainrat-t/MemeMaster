"""5-Stage YouTube Shorts Curation Harvester (Seed Channels & Community Submissions)."""

from __future__ import annotations

import csv
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from mememasters_pipeline.ai_jury import GeminiAIJury, JuryInput, MockAIJury
from mememasters_pipeline.config import get_pipeline_settings
from mememasters_pipeline.filters import apply_rising_quota, run_pre_ai_filters
from mememasters_pipeline.shorts_verifier import MockShortsVerifier, ShortsVerifier
from mememasters_pipeline.youtube_client import (
    MockYouTubeClient,
    YouTubeClient,
    channel_id_to_uploads_playlist,
)

RARITY_THRESHOLDS_DEFAULT: dict[str, int] = {
    "common": 0,
    "uncommon": 500_000,
    "rare": 2_000_000,
    "super_rare": 8_000_000,
    "ultra_rare": 25_000_000,
    "legendary": 75_000_000,
}

RARITY_ORDER = ("common", "uncommon", "rare", "super_rare", "ultra_rare", "legendary")


def compute_rarity(view_count: int, thresholds: dict[str, int] | None = None) -> str:
    t = thresholds or RARITY_THRESHOLDS_DEFAULT
    for rarity in reversed(RARITY_ORDER):
        if view_count >= int(t.get(rarity, 0)):
            return rarity
    return "common"


async def load_rarity_thresholds(session: AsyncSession) -> dict[str, int]:
    res = await session.execute(
        text("SELECT value_json FROM game_config WHERE key = 'rarity_thresholds'")
    )
    row = res.first()
    if row and row[0]:
        return {k: int(v) for k, v in row[0].items()}
    return dict(RARITY_THRESHOLDS_DEFAULT)


async def sync_seed_channels(session: AsyncSession, seed_file: Path) -> int:
    """Import or update seed channels from JSON or CSV into PostgreSQL curated_channels."""
    records: list[dict[str, Any]] = []
    if seed_file.suffix.lower() == ".json":
        records = json.loads(seed_file.read_text(encoding="utf-8"))
    elif seed_file.suffix.lower() == ".csv":
        with seed_file.open("r", encoding="utf-8", newline="") as f:
            records = list(csv.DictReader(f))
    else:
        raise ValueError(f"Unsupported seed file format: {seed_file}")

    upserted = 0
    now = datetime.now(timezone.utc)
    for rec in records:
        cid = rec["channel_id"].strip()
        uploads = (rec.get("uploads_playlist_id") or "").strip() or channel_id_to_uploads_playlist(cid)
        await session.execute(
            text(
                """
                INSERT INTO curated_channels (
                    channel_id, uploads_playlist_id, title, default_theme, status, notes, created_at
                ) VALUES (
                    :channel_id, :uploads_playlist_id, :title, :default_theme, :status, :notes, :created_at
                )
                ON CONFLICT (channel_id) DO UPDATE SET
                    uploads_playlist_id = EXCLUDED.uploads_playlist_id,
                    title = EXCLUDED.title,
                    default_theme = EXCLUDED.default_theme,
                    status = EXCLUDED.status,
                    notes = EXCLUDED.notes
                """
            ),
            {
                "channel_id": cid,
                "uploads_playlist_id": uploads,
                "title": rec["title"].strip(),
                "default_theme": rec["default_theme"].strip(),
                "status": (rec.get("status") or "whitelisted").strip(),
                "notes": rec.get("notes") or "",
                "created_at": now,
            },
        )
        upserted += 1

    await session.commit()
    return upserted


@dataclass
class HarvestStats:
    channels_scanned: int = 0
    videos_discovered: int = 0
    rejected_non_short: int = 0
    rejected_pre_ai: int = 0
    rejected_rising_quota: int = 0
    rejected_ai_jury: int = 0
    inserted_pending_review: int = 0
    inserted_active: int = 0
    youtube_quota_units: int = 0


async def harvest_curated_channels(
    session: AsyncSession,
    *,
    youtube_client: YouTubeClient | MockYouTubeClient,
    shorts_verifier: ShortsVerifier | MockShortsVerifier,
    ai_jury: GeminiAIJury | MockAIJury,
    max_channels: int = 50,
    videos_per_channel: int = 20,
    auto_activate: bool = False,
    fetch_comments: bool = False,
) -> HarvestStats:
    """
    Runs the full 5-stage curation pipeline:
      1. Discovery via playlistItems.list + videos.list (minimal quota)
      2. Strict 9:16 verification via HTTP HEAD /shorts/{id} == 200 OK
      3. Technical, engagement (>=3% likes/views), anti-compilation regex & 90/10 age guard
      4. Text-only Gemini AI Jury (structured JSON verdict)
      5. Insert into shorts_catalog (pending_review by default for Phase 0 supervision, or active if auto_activate)
    """
    settings = get_pipeline_settings()
    stats = HarvestStats()
    thresholds = await load_rarity_thresholds(session)

    # Load blacklisted channels
    bl_rows = await session.execute(
        text("SELECT channel_id FROM curated_channels WHERE status = 'blacklisted'")
    )
    blacklisted = {r[0] for r in bl_rows.fetchall()}

    # Load existing video IDs to avoid redundant API & AI calls
    existing_rows = await session.execute(text("SELECT video_id FROM shorts_catalog"))
    existing_ids = {r[0] for r in existing_rows.fetchall()}

    # Select whitelisted channels
    ch_rows = await session.execute(
        text(
            """
            SELECT channel_id, uploads_playlist_id, title, default_theme
            FROM curated_channels
            WHERE status = 'whitelisted'
            ORDER BY last_harvested_at ASC NULLS FIRST
            LIMIT :limit
            """
        ),
        {"limit": max_channels},
    )
    channels = ch_rows.fetchall()

    all_candidates = []
    channel_theme_map: dict[str, str] = {}
    now = datetime.now(timezone.utc)

    for channel_id, uploads_id, title, default_theme in channels:
        stats.channels_scanned += 1
        channel_theme_map[channel_id] = default_theme

        if isinstance(youtube_client, MockYouTubeClient) and uploads_id not in youtube_client.playlist_map:
            youtube_client.register_synthetic_channel_videos(
                channel_id=channel_id,
                channel_title=title,
                theme=default_theme,
                count=min(videos_per_channel, 8),
            )

        raw_ids = await youtube_client.list_playlist_video_ids(
            uploads_id, max_results=videos_per_channel
        )
        new_ids = [vid for vid in raw_ids if vid not in existing_ids]
        if not new_ids:
            await session.execute(
                text("UPDATE curated_channels SET last_harvested_at = :now WHERE channel_id = :cid"),
                {"now": now, "cid": channel_id},
            )
            continue

        # Step 1b: Batch videos.list metadata
        meta_map = await youtube_client.get_videos_batch(
            new_ids, fetch_comments=fetch_comments
        )
        stats.videos_discovered += len(meta_map)

        # Step 2: Strict 9:16 HEAD /shorts/{id} check
        short_checks = await shorts_verifier.check_many(list(meta_map.keys()))

        for vid, meta in meta_map.items():
            check = short_checks.get(vid)
            if not check or not check.is_valid_short:
                stats.rejected_non_short += 1
                continue

            # Step 3a: Deterministic pre-AI filters
            decision = run_pre_ai_filters(
                meta,
                min_engagement_rate=settings.PIPELINE_MIN_ENGAGEMENT_RATE,
                min_comments=settings.PIPELINE_MIN_COMMENTS,
                blacklisted_channels=blacklisted,
            )
            if not decision.passed:
                stats.rejected_pre_ai += 1
                continue

            all_candidates.append(meta)
            existing_ids.add(vid)

        await session.execute(
            text("UPDATE curated_channels SET last_harvested_at = :now WHERE channel_id = :cid"),
            {"now": now, "cid": channel_id},
        )

    # Step 3b: Enforce anti-inflation 90% >= 14 days / 10% Rising pocket across batch
    accepted_candidates, rejected_rising = apply_rising_quota(
        all_candidates,
        min_age_days=settings.PIPELINE_MIN_AGE_DAYS,
        max_rising_ratio=settings.PIPELINE_RISING_QUOTA_RATIO,
        now=now,
    )
    stats.rejected_rising_quota += len(rejected_rising)

    # Step 4 & 5: AI Jury evaluation + persistence
    for meta in accepted_candidates:
        default_theme = channel_theme_map.get(meta.channel_id, "humor")
        jury_res = ai_jury.evaluate(
            JuryInput(
                video_id=meta.video_id,
                title=meta.title,
                description=meta.description,
                tags=meta.tags,
                channel_title=meta.channel_title,
                top_comments=meta.top_comments,
                default_theme=default_theme,
            )
        )
        verdict = jury_res.verdict

        if not verdict.is_valid_original:
            stats.rejected_ai_jury += 1
            status = "rejected"
        elif auto_activate and verdict.quality_score >= settings.GEMINI_AI_AUTO_APPROVE_SCORE:
            status = "active"
            stats.inserted_active += 1
        else:
            status = "pending_review"
            stats.inserted_pending_review += 1

        rarity = compute_rarity(meta.view_count, thresholds)
        await session.execute(
            text(
                """
                INSERT INTO shorts_catalog (
                    video_id, channel_id, channel_title, raw_title, clean_title, theme,
                    status, current_rarity, view_count, like_count, comment_count,
                    engagement_rate, duration_sec, published_at, ai_quality_score,
                    ai_verdict_json, created_at, stats_updated_at
                ) VALUES (
                    :video_id, :channel_id, :channel_title, :raw_title, :clean_title, :theme,
                    :status, :current_rarity, :view_count, :like_count, :comment_count,
                    :engagement_rate, :duration_sec, :published_at, :ai_quality_score,
                    CAST(:ai_verdict_json AS jsonb), :now, :now
                )
                ON CONFLICT (video_id) DO NOTHING
                """
            ),
            {
                "video_id": meta.video_id,
                "channel_id": meta.channel_id if meta.channel_id in channel_theme_map else None,
                "channel_title": meta.channel_title,
                "raw_title": meta.title,
                "clean_title": verdict.clean_title,
                "theme": verdict.theme,
                "status": status,
                "current_rarity": rarity,
                "view_count": meta.view_count,
                "like_count": meta.like_count,
                "comment_count": meta.comment_count,
                "engagement_rate": round(meta.engagement_rate, 6),
                "duration_sec": meta.duration_sec,
                "published_at": meta.published_at,
                "ai_quality_score": verdict.quality_score,
                "ai_verdict_json": json.dumps(verdict.model_dump()),
                "now": now,
            },
        )

    await session.commit()
    stats.youtube_quota_units = youtube_client.quota.units_used
    return stats


async def process_queued_submissions(
    session: AsyncSession,
    *,
    youtube_client: YouTubeClient | MockYouTubeClient,
    shorts_verifier: ShortsVerifier | MockShortsVerifier,
    ai_jury: GeminiAIJury | MockAIJury,
    limit: int = 50,
) -> dict[str, int]:
    """Processes player-submitted Shorts in short_submissions queue."""
    settings = get_pipeline_settings()
    thresholds = await load_rarity_thresholds(session)
    now = datetime.now(timezone.utc)

    rows = await session.execute(
        text(
            """
            SELECT id, submitted_by_user_id, video_id
            FROM short_submissions
            WHERE status = 'queued'
            ORDER BY created_at ASC
            LIMIT :limit
            """
        ),
        {"limit": limit},
    )
    queued = rows.fetchall()
    if not queued:
        return {"processed": 0, "approved": 0, "pending_review": 0, "rejected": 0}

    video_ids = [r[2] for r in queued]
    meta_map = await youtube_client.get_videos_batch(video_ids, fetch_comments=False)
    checks = await shorts_verifier.check_many(video_ids)

    counts = {"processed": 0, "approved": 0, "pending_review": 0, "rejected": 0}
    for sub_id, user_id, vid in queued:
        counts["processed"] += 1
        meta = meta_map.get(vid)
        check = checks.get(vid)

        if not meta or not check or not check.is_valid_short:
            reason = "not_a_valid_9_16_short" if (meta and (not check or not check.is_valid_short)) else "video_not_found"
            await session.execute(
                text(
                    """
                    UPDATE short_submissions
                    SET status = 'rejected', rejection_reason = :reason, processed_at = :now
                    WHERE id = :id
                    """
                ),
                {"id": sub_id, "reason": reason, "now": now},
            )
            counts["rejected"] += 1
            continue

        pre = run_pre_ai_filters(
            meta,
            min_engagement_rate=settings.PIPELINE_MIN_ENGAGEMENT_RATE,
            min_comments=settings.PIPELINE_MIN_COMMENTS,
        )
        if not pre.passed:
            await session.execute(
                text(
                    """
                    UPDATE short_submissions
                    SET status = 'rejected', rejection_reason = :reason, processed_at = :now
                    WHERE id = :id
                    """
                ),
                {"id": sub_id, "reason": pre.reason, "now": now},
            )
            counts["rejected"] += 1
            continue

        verdict = ai_jury.evaluate(
            JuryInput(
                video_id=meta.video_id,
                title=meta.title,
                description=meta.description,
                tags=meta.tags,
                channel_title=meta.channel_title,
                top_comments=meta.top_comments,
            )
        ).verdict

        if not verdict.is_valid_original:
            await session.execute(
                text(
                    """
                    UPDATE short_submissions
                    SET status = 'rejected', rejection_reason = :reason, processed_at = :now
                    WHERE id = :id
                    """
                ),
                {"id": sub_id, "reason": verdict.rejection_reason or "rejected_by_ai_jury", "now": now},
            )
            counts["rejected"] += 1
            continue

        auto_approve = verdict.quality_score >= settings.GEMINI_AI_AUTO_APPROVE_SCORE
        catalog_status = "active" if auto_approve else "pending_review"
        sub_status = "approved" if auto_approve else "pending_review"

        await session.execute(
            text(
                """
                INSERT INTO shorts_catalog (
                    video_id, channel_id, channel_title, raw_title, clean_title, theme,
                    status, current_rarity, view_count, like_count, comment_count,
                    engagement_rate, duration_sec, published_at, ai_quality_score,
                    ai_verdict_json, discovered_by_user_id, created_at, stats_updated_at
                ) VALUES (
                    :video_id, NULL, :channel_title, :raw_title, :clean_title, :theme,
                    :status, :current_rarity, :view_count, :like_count, :comment_count,
                    :engagement_rate, :duration_sec, :published_at, :ai_quality_score,
                    CAST(:ai_verdict_json AS jsonb), :discovered_by, :now, :now
                )
                ON CONFLICT (video_id) DO NOTHING
                """
            ),
            {
                "video_id": meta.video_id,
                "channel_title": meta.channel_title,
                "raw_title": meta.title,
                "clean_title": verdict.clean_title,
                "theme": verdict.theme,
                "status": catalog_status,
                "current_rarity": compute_rarity(meta.view_count, thresholds),
                "view_count": meta.view_count,
                "like_count": meta.like_count,
                "comment_count": meta.comment_count,
                "engagement_rate": round(meta.engagement_rate, 6),
                "duration_sec": meta.duration_sec,
                "published_at": meta.published_at,
                "ai_quality_score": verdict.quality_score,
                "ai_verdict_json": json.dumps(verdict.model_dump()),
                "discovered_by": user_id,
                "now": now,
            },
        )

        if auto_approve:
            # Grant discoverer reward atomically: +1 booster & +100 shards
            await session.execute(
                text(
                    """
                    UPDATE users
                    SET bonus_boosters = bonus_boosters + 1,
                        shards_balance = shards_balance + 100,
                        updated_at = :now
                    WHERE id = :uid
                    """
                ),
                {"uid": user_id, "now": now},
            )
            counts["approved"] += 1
        else:
            counts["pending_review"] += 1

        await session.execute(
            text(
                """
                UPDATE short_submissions
                SET status = :status, reward_granted = :rewarded, processed_at = :now
                WHERE id = :id
                """
            ),
            {"id": sub_id, "status": sub_status, "rewarded": auto_approve, "now": now},
        )

    await session.commit()
    return counts
