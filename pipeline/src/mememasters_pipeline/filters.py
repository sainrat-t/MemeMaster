"""Deterministic curation filters: technical, anti-inflation age guard, engagement & anti-compilation regex."""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from mememasters_pipeline.youtube_client import YouTubeVideoMetadata

# Pre-AI anti-compilation / repost title patterns (SPEC_V1 §6.1 step 3)
ANTI_COMPILATION_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(pattern, re.IGNORECASE)
    for pattern in (
        r"\bcompilation\b",
        r"\bmemes?\s+that\b",
        r"\bdaily\s+dose\b",
        r"\btiktoks?\s+that\b",
        r"\bpart\s*\d+\s*/\s*\d+\b",
        r"\bpart\s+\d+\b",
        r"\btry\s+not\s+to\s+laugh\b",
        r"\bbest\s+memes?\b",
        r"\btop\s+\d+\s+(memes?|clips?|fails?|tiktoks?)\b",
        r"\bfunniest\s+(memes?|tiktoks?|clips?)\s+of\b",
        r"\bshorts?\s+compilation\b",
        r"\bmemes?\s+i\s+found\b",
        r"\bmemes?\s+to\s+watch\b",
        r"\brepost(ed)?\b",
        r"\bcredit\s*:\s*@",
    )
)

ANTI_COMPILATION_CHANNEL_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(pattern, re.IGNORECASE)
    for pattern in (
        r"\bdaily\s+memes?\b",
        r"\bmeme\s+compilation\b",
        r"\btiktok\s+repost\b",
        r"\bviral\s+clips?\s+hub\b",
    )
)

CORE_GLOBAL_MARKETS = {"US", "GB", "CA", "AU", "FR", "DE"}


@dataclass
class FilterDecision:
    passed: bool
    reason: str | None = None
    is_rising: bool = False


def check_technical_filter(
    video: YouTubeVideoMetadata,
    max_duration_sec: int = 60,
) -> FilterDecision:
    if video.privacy_status != "public":
        return FilterDecision(False, f"privacy_status={video.privacy_status}")
    if not video.embeddable:
        return FilterDecision(False, "not_embeddable")
    if video.duration_sec <= 0 or video.duration_sec > max_duration_sec:
        return FilterDecision(False, f"invalid_duration={video.duration_sec}s")

    # Reject broadly geo-restricted videos (blocking core English/global markets)
    blocked_core = CORE_GLOBAL_MARKETS.intersection(set(video.blocked_regions))
    if len(blocked_core) >= 2 or len(video.blocked_regions) >= 40:
        return FilterDecision(False, "geo_restricted_blocked")
    if video.allowed_regions is not None:
        allowed_set = set(video.allowed_regions)
        if not CORE_GLOBAL_MARKETS.issubset(allowed_set) and len(allowed_set) < 20:
            return FilterDecision(False, "geo_restricted_allowed_too_narrow")

    return FilterDecision(True)


def check_engagement_filter(
    video: YouTubeVideoMetadata,
    min_engagement_rate: float = 0.03,
    min_comments: int = 10,
    min_views: int = 1_000,
) -> FilterDecision:
    if video.view_count < min_views:
        return FilterDecision(False, f"views_too_low={video.view_count}")
    if video.engagement_rate < min_engagement_rate:
        return FilterDecision(
            False,
            f"engagement_rate_too_low={video.engagement_rate:.4f}<{min_engagement_rate}",
        )
    if video.comment_count < min_comments:
        return FilterDecision(False, f"comments_too_low={video.comment_count}")
    return FilterDecision(True)


def check_anti_compilation_heuristics(
    video: YouTubeVideoMetadata,
    blacklisted_channels: set[str] | None = None,
) -> FilterDecision:
    if blacklisted_channels and video.channel_id in blacklisted_channels:
        return FilterDecision(False, "blacklisted_channel")

    for pattern in ANTI_COMPILATION_PATTERNS:
        if pattern.search(video.title):
            return FilterDecision(False, f"anti_compilation_title:{pattern.pattern}")

    for pattern in ANTI_COMPILATION_CHANNEL_PATTERNS:
        if pattern.search(video.channel_title):
            return FilterDecision(False, f"anti_compilation_channel:{pattern.pattern}")

    return FilterDecision(True)


def check_age_guard(
    video: YouTubeVideoMetadata,
    min_age_days: int = 14,
    now: datetime | None = None,
) -> FilterDecision:
    ref_now = now or datetime.now(timezone.utc)
    pub = video.published_at
    if pub.tzinfo is None:
        pub = pub.replace(tzinfo=timezone.utc)
    age = ref_now - pub
    is_rising = age < timedelta(days=min_age_days)
    return FilterDecision(True, is_rising=is_rising)


def apply_rising_quota(
    candidates: list[YouTubeVideoMetadata],
    min_age_days: int = 14,
    max_rising_ratio: float = 0.10,
    now: datetime | None = None,
) -> tuple[list[YouTubeVideoMetadata], list[tuple[YouTubeVideoMetadata, str]]]:
    """
    Enforces SPEC_V1 §2.3 anti-inflation guard:
    At least 90% of ingested Shorts must be >= 14 days old, with at most 10% "Rising" (< 14 days).
    """
    mature: list[YouTubeVideoMetadata] = []
    rising: list[YouTubeVideoMetadata] = []

    for v in candidates:
        decision = check_age_guard(v, min_age_days=min_age_days, now=now)
        if decision.is_rising:
            rising.append(v)
        else:
            mature.append(v)

    # Sort rising by engagement then views descending to keep the best rising gems
    rising.sort(key=lambda v: (v.engagement_rate, v.view_count), reverse=True)

    # max_rising / (len(mature) + max_rising) <= max_rising_ratio
    if max_rising_ratio <= 0 or not mature:
        allowed_rising_count = 0
    else:
        allowed_rising_count = int((max_rising_ratio / (1.0 - max_rising_ratio)) * len(mature))

    accepted = mature + rising[:allowed_rising_count]
    rejected_rising = [(v, "rising_age_quota_exceeded") for v in rising[allowed_rising_count:]]
    return accepted, rejected_rising


def run_pre_ai_filters(
    video: YouTubeVideoMetadata,
    *,
    min_engagement_rate: float = 0.03,
    min_comments: int = 10,
    blacklisted_channels: set[str] | None = None,
) -> FilterDecision:
    for fn in (
        lambda v: check_technical_filter(v),
        lambda v: check_engagement_filter(
            v, min_engagement_rate=min_engagement_rate, min_comments=min_comments
        ),
        lambda v: check_anti_compilation_heuristics(v, blacklisted_channels=blacklisted_channels),
    ):
        res = fn(video)
        if not res.passed:
            return res
    return check_age_guard(video)
