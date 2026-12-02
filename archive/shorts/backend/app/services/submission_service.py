"""Community Short Submissions Service (SPEC_V1 §4.3)."""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone
from typing import Awaitable, Callable

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import QuestActionType, SubmissionStatus
from app.core.game_config import get_game_config
from app.models.catalog import ShortCatalog
from app.models.game import ShortSubmission
from app.models.user import User
from app.services.quest_service import record_quest_progress

YOUTUBE_ID_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"youtube\.com/shorts/([A-Za-z0-9_-]{11})"),
    re.compile(r"youtu\.be/([A-Za-z0-9_-]{11})"),
    re.compile(r"youtube\.com/watch\?.*?v=([A-Za-z0-9_-]{11})"),
)


def extract_youtube_video_id(url: str) -> str | None:
    cleaned = url.strip()
    for pattern in YOUTUBE_ID_PATTERNS:
        m = pattern.search(cleaned)
        if m:
            return m.group(1)
    return None


async def default_verify_short_head(video_id: str) -> bool:
    """
    Synchronous fast check: HTTP HEAD https://www.youtube.com/shorts/{id} == 200 OK.
    In test/offline mode without YOUTUBE_API_KEY, returns True for valid 11-char IDs
    unless overridden by dependency injection.
    """
    settings = get_settings()
    if settings.APP_ENV == "test" or not settings.YOUTUBE_API_KEY:
        return True

    url = f"https://www.youtube.com/shorts/{video_id}"
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=False) as client:
            resp = await client.head(url)
            return resp.status_code == 200
    except httpx.HTTPError:
        return False


async def submit_community_short(
    session: AsyncSession,
    *,
    user: User,
    url: str,
    verify_head_fn: Callable[[str], Awaitable[bool]] = default_verify_short_head,
) -> ShortSubmission:
    now = datetime.now(timezone.utc)
    video_id = extract_youtube_video_id(url)
    if not video_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid YouTube Shorts URL. Expected format: https://www.youtube.com/shorts/<11-char-id>",
        )

    # Rate limit: 3 submissions / day / user
    social_cfg = await get_game_config(session, "social_limits")
    daily_limit = int(social_cfg.get("daily_submissions_limit", 3))
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    count_res = await session.execute(
        select(func.count(ShortSubmission.id)).where(
            ShortSubmission.submitted_by_user_id == user.id,
            ShortSubmission.created_at >= day_start,
        )
    )
    if int(count_res.scalar() or 0) >= daily_limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Daily submission limit reached ({daily_limit}/day).",
        )

    # Reject if already in catalog
    existing_catalog = await session.get(ShortCatalog, video_id)
    if existing_catalog is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Short '{video_id}' is already in the catalog (status={existing_catalog.status}).",
        )

    # Reject if already queued/processing/pending
    existing_sub = await session.execute(
        select(ShortSubmission).where(
            ShortSubmission.video_id == video_id,
            ShortSubmission.status.in_(
                [
                    SubmissionStatus.QUEUED.value,
                    SubmissionStatus.PROCESSING.value,
                    SubmissionStatus.PENDING_REVIEW.value,
                    SubmissionStatus.APPROVED.value,
                ]
            ),
        )
    )
    if existing_sub.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Short '{video_id}' has already been submitted.",
        )

    # Synchronous 9:16 HEAD check
    is_valid_short = await verify_head_fn(video_id)
    if not is_valid_short:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Video failed 9:16 YouTube Shorts check (HEAD /shorts/{id} did not return 200 OK).",
        )

    sub = ShortSubmission(
        submitted_by_user_id=user.id,
        video_id=video_id,
        submitted_url=url.strip(),
        status=SubmissionStatus.QUEUED.value,
    )
    session.add(sub)
    await record_quest_progress(
        session, user.id, QuestActionType.SUBMIT_SHORT.value, amount=1, now=now
    )
    await session.commit()
    await session.refresh(sub)
    return sub


async def list_user_submissions(
    session: AsyncSession,
    user_id: uuid.UUID,
) -> list[ShortSubmission]:
    res = await session.execute(
        select(ShortSubmission)
        .where(ShortSubmission.submitted_by_user_id == user_id)
        .order_by(ShortSubmission.created_at.desc())
        .limit(50)
    )
    return list(res.scalars().all())
