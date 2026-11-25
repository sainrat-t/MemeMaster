"""Admin Back-Office Service: Curation Supervision, Channels, Special Editions & Live Config."""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    ChannelStatus,
    CurationBatchStatus,
    RARITY_ORDER,
    RARITY_RANK,
    ShortStatus,
    SubmissionStatus,
    ThemeCode,
    compute_rarity_for_views,
)
from app.core.game_config import get_game_config
from app.models.catalog import (
    CuratedChannel,
    CurationBatch,
    ShortCatalog,
    SpecialEdition,
    SpecialEditionShort,
)
from app.models.config import GameConfig, ThemeDefinition
from app.models.game import ShortSubmission
from app.models.social import Notification, SubmissionVote
from app.models.user import User
from app.schemas import (
    AssignBatchShortsRequest,
    CreateAdminShortRequest,
    CreateChannelRequest,
    CreateCurationBatchRequest,
    CreateSpecialEditionRequest,
    PublishCurationBatchRequest,
    SpecialEditionOut,
    UpdateCurationBatchRequest,
)
from app.services.quest_service import unlock_achievement
from app.services.submission_service import extract_youtube_video_id

BARE_YT_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
VALID_THEMES = {t.value for t in ThemeCode}


def _normalize_theme_input(theme: str) -> str:
    cleaned = theme.strip().lower()
    if cleaned == "arts":
        return ThemeCode.MUSIC.value
    if cleaned == "skills":
        return ThemeCode.IRL.value
    if cleaned not in VALID_THEMES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown theme '{theme}'. Expected one of: {sorted(VALID_THEMES)}",
        )
    return cleaned


async def get_curation_stats(session: AsyncSession) -> dict:
    status_rows = (
        await session.execute(
            select(ShortCatalog.status, func.count(ShortCatalog.video_id))
            .where(ShortCatalog.is_dev_simulation.is_(False))
            .group_by(ShortCatalog.status)
        )
    ).all()
    shorts_by_status = {s.value: 0 for s in ShortStatus}
    for st, cnt in status_rows:
        shorts_by_status[st] = int(cnt)

    curation_flagged_suspended = int(
        (
            await session.execute(
                select(func.count(ShortCatalog.video_id)).where(
                    ShortCatalog.is_dev_simulation.is_(False),
                    ShortCatalog.status == ShortStatus.SUSPENDED.value,
                    ShortCatalog.needs_curation_review.is_(True),
                )
            )
        ).scalar()
        or 0
    )

    theme_rows = (
        await session.execute(
            select(
                ShortCatalog.theme,
                ShortCatalog.status,
                func.count(ShortCatalog.video_id),
            )
            .where(ShortCatalog.is_dev_simulation.is_(False))
            .group_by(ShortCatalog.theme, ShortCatalog.status)
        )
    ).all()
    shorts_by_theme: dict[str, dict[str, int]] = {
        t.value: {
            "active": 0,
            "ready_to_publish": 0,
            "pending_review": 0,
            "suspended": 0,
            "rejected": 0,
            "lost_media": 0,
            "total": 0,
        }
        for t in ThemeCode
    }
    for th, st, cnt in theme_rows:
        bucket = shorts_by_theme.setdefault(
            th,
            {
                "active": 0,
                "ready_to_publish": 0,
                "pending_review": 0,
                "suspended": 0,
                "rejected": 0,
                "lost_media": 0,
                "total": 0,
            },
        )
        bucket[st] = int(cnt)
        bucket["total"] += int(cnt)

    rarity_rows = (
        await session.execute(
            select(ShortCatalog.current_rarity, func.count(ShortCatalog.video_id))
            .where(
                ShortCatalog.status == ShortStatus.ACTIVE.value,
                ShortCatalog.is_dev_simulation.is_(False),
            )
            .group_by(ShortCatalog.current_rarity)
        )
    ).all()
    shorts_by_rarity = {r.value: 0 for r in RARITY_ORDER}
    for rar, cnt in rarity_rows:
        shorts_by_rarity[rar] = int(cnt)

    ch_rows = (
        await session.execute(
            select(CuratedChannel.status, func.count(CuratedChannel.channel_id)).group_by(
                CuratedChannel.status
            )
        )
    ).all()
    channels_by_status = {c.value: 0 for c in ChannelStatus}
    for st, cnt in ch_rows:
        channels_by_status[st] = int(cnt)

    avg_pending = (
        await session.execute(
            select(func.avg(ShortCatalog.ai_quality_score)).where(
                ShortCatalog.status == ShortStatus.PENDING_REVIEW.value,
                ShortCatalog.ai_quality_score.is_not(None),
            )
        )
    ).scalar()

    subs_pending = int(
        (
            await session.execute(
                select(func.count(ShortSubmission.id)).where(
                    ShortSubmission.status.in_(
                        [SubmissionStatus.QUEUED.value, SubmissionStatus.PENDING_REVIEW.value]
                    )
                )
            )
        ).scalar()
        or 0
    )

    batch_rows = (
        await session.execute(
            select(CurationBatch.status, func.count(CurationBatch.id)).group_by(
                CurationBatch.status
            )
        )
    ).all()
    batches_by_status = {b.value: 0 for b in CurationBatchStatus}
    for st, cnt in batch_rows:
        batches_by_status[st] = int(cnt)

    unassigned_ready_count = int(
        (
            await session.execute(
                select(func.count(ShortCatalog.video_id)).where(
                    ShortCatalog.status == ShortStatus.READY_TO_PUBLISH.value,
                    ShortCatalog.release_batch_id.is_(None),
                )
            )
        ).scalar()
        or 0
    )

    return {
        "total_shorts": sum(shorts_by_status.values()),
        "shorts_by_status": shorts_by_status,
        "shorts_by_theme": shorts_by_theme,
        "shorts_by_rarity": shorts_by_rarity,
        "total_channels": sum(channels_by_status.values()),
        "channels_by_status": channels_by_status,
        "submissions_pending": subs_pending,
        "avg_ai_score_pending": round(float(avg_pending), 2) if avg_pending is not None else None,
        "batches_by_status": batches_by_status,
        "unassigned_ready_count": unassigned_ready_count,
        "curation_flagged_suspended": curation_flagged_suspended,
    }


async def list_curation_shorts(
    session: AsyncSession,
    *,
    short_status: str | None = "pending_review",
    theme: str | None = None,
    rarity: str | None = None,
    channel_id: str | None = None,
    release_batch_id: str | None = None,
    q: str | None = None,
    min_score: float | None = None,
    max_score: float | None = None,
    sort: str = "newest",
    limit: int = 50,
    offset: int = 0,
) -> list[ShortCatalog]:
    stmt = select(ShortCatalog).where(ShortCatalog.is_dev_simulation.is_(False))
    if short_status and short_status != "all":
        if short_status == "pending_review":
            # Include suspended Shorts flagged for curation review (embed disabled / geo-restricted)
            stmt = stmt.where(
                or_(
                    ShortCatalog.status == ShortStatus.PENDING_REVIEW.value,
                    (ShortCatalog.status == ShortStatus.SUSPENDED.value)
                    & (ShortCatalog.needs_curation_review.is_(True)),
                )
            )
        else:
            stmt = stmt.where(ShortCatalog.status == short_status)
    if theme and theme != "all":
        stmt = stmt.where(ShortCatalog.theme == theme)
    if rarity and rarity != "all":
        stmt = stmt.where(ShortCatalog.current_rarity == rarity)
    if channel_id:
        stmt = stmt.where(ShortCatalog.channel_id == channel_id)
    if release_batch_id and release_batch_id != "all":
        if release_batch_id == "unassigned":
            stmt = stmt.where(ShortCatalog.release_batch_id.is_(None))
        else:
            try:
                bid = uuid.UUID(release_batch_id)
            except ValueError as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid release_batch_id UUID.",
                ) from exc
            stmt = stmt.where(ShortCatalog.release_batch_id == bid)
    if q and q.strip():
        like_pat = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                ShortCatalog.clean_title.ilike(like_pat),
                ShortCatalog.raw_title.ilike(like_pat),
                ShortCatalog.channel_title.ilike(like_pat),
                ShortCatalog.video_id.ilike(like_pat),
            )
        )
    if min_score is not None:
        stmt = stmt.where(ShortCatalog.ai_quality_score >= min_score)
    if max_score is not None:
        stmt = stmt.where(ShortCatalog.ai_quality_score <= max_score)

    if sort == "score_asc":
        stmt = stmt.order_by(
            ShortCatalog.ai_quality_score.asc().nulls_last(),
            ShortCatalog.created_at.desc(),
        )
    elif sort == "score_desc":
        stmt = stmt.order_by(
            ShortCatalog.ai_quality_score.desc().nulls_last(),
            ShortCatalog.created_at.desc(),
        )
    elif sort == "views_desc":
        stmt = stmt.order_by(ShortCatalog.view_count.desc(), ShortCatalog.created_at.desc())
    elif sort == "oldest":
        stmt = stmt.order_by(ShortCatalog.created_at.asc())
    else:
        stmt = stmt.order_by(ShortCatalog.created_at.desc())

    stmt = stmt.offset(offset).limit(limit)
    return list((await session.execute(stmt)).scalars().all())


async def _validate_draft_batch(
    session: AsyncSession,
    batch_id: uuid.UUID,
) -> CurationBatch:
    batch = await session.get(CurationBatch, batch_id)
    if batch is None:
        raise HTTPException(status_code=404, detail="Curation batch not found.")
    if batch.status != CurationBatchStatus.DRAFT.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot modify a published curation batch.",
        )
    return batch


async def _grant_discoverer_reward_if_needed(
    session: AsyncSession,
    short: ShortCatalog,
    now: datetime,
) -> None:
    sub_res = await session.execute(
        select(ShortSubmission)
        .where(
            ShortSubmission.video_id == short.video_id,
            ShortSubmission.reward_granted.is_(False),
        )
        .with_for_update()
    )
    sub = sub_res.scalar_one_or_none()
    if sub is None:
        return

    social_cfg = await get_game_config(session, "social_limits")
    reward_boosters = int(social_cfg.get("submission_reward_boosters", 1))
    reward_shards = int(social_cfg.get("submission_reward_shards", 100))

    u_res = await session.execute(
        select(User)
        .where(User.id == sub.submitted_by_user_id)
        .with_for_update()
    )
    discoverer = u_res.scalar_one_or_none()
    if discoverer is not None:
        discoverer.bonus_boosters += reward_boosters
        discoverer.shards_balance += reward_shards
        short.discovered_by_user_id = discoverer.id
        await unlock_achievement(session, discoverer, "validated_scout")
        session.add(
            Notification(
                user_id=discoverer.id,
                kind="submission_votes",
                title="Short validé au catalogue !",
                body=f"« {short.clean_title} » a été accepté (+{reward_boosters} booster, +{reward_shards} Shards).",
                link_path="/club/vote",
            )
        )

    sub.status = SubmissionStatus.APPROVED.value
    sub.reward_granted = True
    sub.processed_at = now


async def _apply_short_decision(
    session: AsyncSession,
    *,
    short: ShortCatalog,
    decision: str,
    now: datetime,
    clean_title: str | None = None,
    theme: str | None = None,
    tag: str | None = None,
    current_rarity: str | None = None,
    rejection_reason: str | None = None,
    release_batch_id: uuid.UUID | None = None,
    clear_release_batch: bool = False,
) -> None:
    if clean_title is not None and clean_title.strip():
        short.clean_title = clean_title.strip()[:255]
    if theme is not None and theme.strip():
        short.theme = _normalize_theme_input(theme)
    if tag is not None:
        cleaned_tag = tag.strip()
        short.tag = cleaned_tag[:32] if cleaned_tag else None
    if current_rarity is not None and current_rarity.strip():
        norm_r = current_rarity.strip().lower()
        if norm_r not in RARITY_RANK:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unknown rarity '{current_rarity}'.",
            )
        short.current_rarity = norm_r

    if clear_release_batch:
        short.release_batch_id = None
    elif release_batch_id is not None:
        await _validate_draft_batch(session, release_batch_id)
        short.release_batch_id = release_batch_id

    if decision == "stage":
        short.status = ShortStatus.READY_TO_PUBLISH.value
        short.suspended_at = None
        short.suspension_reason = None
        short.needs_curation_review = False
    elif decision == "approve":
        short.status = ShortStatus.ACTIVE.value
        short.suspended_at = None
        short.suspension_reason = None
        short.needs_curation_review = False
        await _grant_discoverer_reward_if_needed(session, short, now)
    elif decision == "pending_review":
        short.status = ShortStatus.PENDING_REVIEW.value
        short.release_batch_id = None
        short.needs_curation_review = False
    elif decision == "suspended":
        short.status = ShortStatus.SUSPENDED.value
        short.suspended_at = short.suspended_at or now
    elif decision == "lost_media":
        short.status = ShortStatus.LOST_MEDIA.value
        short.erased_at = short.erased_at or now
        short.needs_curation_review = False
    else:
        short.status = ShortStatus.REJECTED.value
        short.release_batch_id = None
        if rejection_reason:
            verdict = dict(short.ai_verdict_json or {})
            verdict["admin_rejection_reason"] = rejection_reason
            short.ai_verdict_json = verdict
        sub_res = await session.execute(
            select(ShortSubmission)
            .where(
                ShortSubmission.video_id == short.video_id,
                ShortSubmission.status.in_(
                    [SubmissionStatus.QUEUED.value, SubmissionStatus.PENDING_REVIEW.value]
                ),
            )
            .with_for_update()
        )
        sub = sub_res.scalar_one_or_none()
        if sub is not None:
            sub.status = SubmissionStatus.REJECTED.value
            sub.rejection_reason = rejection_reason or "Rejected during admin review"
            sub.processed_at = now


async def review_short_admin(
    session: AsyncSession,
    *,
    video_id: str,
    decision: str,
    clean_title: str | None = None,
    theme: str | None = None,
    tag: str | None = None,
    current_rarity: str | None = None,
    rejection_reason: str | None = None,
    release_batch_id: uuid.UUID | None = None,
    clear_release_batch: bool = False,
) -> ShortCatalog:
    now = datetime.now(timezone.utc)
    short = await session.get(ShortCatalog, video_id)
    if short is None:
        raise HTTPException(status_code=404, detail="Short not found in catalog.")

    await _apply_short_decision(
        session,
        short=short,
        decision=decision,
        now=now,
        clean_title=clean_title,
        theme=theme,
        tag=tag,
        current_rarity=current_rarity,
        rejection_reason=rejection_reason,
        release_batch_id=release_batch_id,
        clear_release_batch=clear_release_batch,
    )

    await session.commit()
    await session.refresh(short)
    return short


async def batch_review_shorts_admin(
    session: AsyncSession,
    *,
    video_ids: list[str],
    decision: str,
    theme: str | None = None,
    rejection_reason: str | None = None,
    release_batch_id: uuid.UUID | None = None,
    clear_release_batch: bool = False,
) -> dict:
    now = datetime.now(timezone.utc)
    unique_ids = list(dict.fromkeys(video_ids))
    rows = (
        await session.execute(
            select(ShortCatalog).where(ShortCatalog.video_id.in_(unique_ids))
        )
    ).scalars().all()
    if not rows:
        raise HTTPException(status_code=404, detail="No matching Shorts found in catalog.")

    if release_batch_id is not None and not clear_release_batch:
        await _validate_draft_batch(session, release_batch_id)

    for short in rows:
        await _apply_short_decision(
            session,
            short=short,
            decision=decision,
            now=now,
            theme=theme,
            rejection_reason=rejection_reason,
            release_batch_id=release_batch_id,
            clear_release_batch=clear_release_batch,
        )

    await session.commit()
    return {
        "updated_count": len(rows),
        "video_ids": [s.video_id for s in rows],
        "decision": decision,
        "release_batch_id": str(release_batch_id) if release_batch_id else None,
    }


async def create_short_admin(
    session: AsyncSession,
    payload: CreateAdminShortRequest,
) -> ShortCatalog:
    raw = payload.url_or_id.strip()
    video_id = extract_youtube_video_id(raw)
    if not video_id and BARE_YT_ID_RE.match(raw):
        video_id = raw
    if not video_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid YouTube Shorts URL or 11-character video ID.",
        )

    existing = await session.get(ShortCatalog, video_id)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Short '{video_id}' already exists in catalog (status={existing.status}).",
        )

    theme = _normalize_theme_input(payload.theme)
    if await session.get(ThemeDefinition, theme) is None:
        raise HTTPException(status_code=400, detail=f"Theme '{theme}' not configured.")

    thresholds = await get_game_config(session, "rarity_thresholds")
    rarity = (
        payload.current_rarity.strip().lower()
        if payload.current_rarity
        else compute_rarity_for_views(payload.view_count, thresholds=thresholds)
    )
    if rarity not in RARITY_RANK:
        raise HTTPException(status_code=400, detail=f"Unknown rarity '{rarity}'.")

    release_batch_id: uuid.UUID | None = None
    if payload.release_batch_id is not None:
        await _validate_draft_batch(session, payload.release_batch_id)
        release_batch_id = payload.release_batch_id

    engagement = round(payload.like_count / payload.view_count, 4) if payload.view_count > 0 else 0.0
    now = datetime.now(timezone.utc)
    short = ShortCatalog(
        video_id=video_id,
        channel_id=None,
        channel_title=payload.channel_title.strip()[:255],
        raw_title=payload.clean_title.strip(),
        clean_title=payload.clean_title.strip()[:255],
        theme=theme,
        tag=payload.tag.strip()[:32] if payload.tag and payload.tag.strip() else None,
        status=payload.status,
        release_batch_id=release_batch_id,
        current_rarity=rarity,
        view_count=payload.view_count,
        like_count=payload.like_count,
        comment_count=payload.comment_count,
        engagement_rate=engagement,
        duration_sec=payload.duration_sec,
        published_at=now,
        ai_quality_score=payload.ai_quality_score,
        ai_verdict_json={
            "is_valid_original": True,
            "clean_title": payload.clean_title.strip()[:255],
            "theme": theme,
            "quality_score": payload.ai_quality_score,
            "source": "manual_curation_deck",
            "rejection_reason": None,
        },
    )
    session.add(short)
    await session.commit()
    await session.refresh(short)
    return short


async def list_curation_channels(
    session: AsyncSession,
    *,
    channel_status: str | None = None,
    theme: str | None = None,
    q: str | None = None,
    limit: int = 200,
) -> list[dict]:
    stmt = select(CuratedChannel).order_by(CuratedChannel.title.asc())
    if channel_status and channel_status != "all":
        stmt = stmt.where(CuratedChannel.status == channel_status)
    if theme and theme != "all":
        stmt = stmt.where(CuratedChannel.default_theme == theme)
    if q and q.strip():
        like_pat = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                CuratedChannel.title.ilike(like_pat),
                CuratedChannel.channel_id.ilike(like_pat),
                CuratedChannel.notes.ilike(like_pat),
            )
        )
    rows = (await session.execute(stmt.limit(limit))).scalars().all()
    if not rows:
        return []

    ch_ids = [c.channel_id for c in rows]
    counts_res = await session.execute(
        select(
            ShortCatalog.channel_id,
            func.count(ShortCatalog.video_id),
            func.sum(
                case((ShortCatalog.status == ShortStatus.PENDING_REVIEW.value, 1), else_=0)
            ),
            func.sum(case((ShortCatalog.status == ShortStatus.ACTIVE.value, 1), else_=0)),
        )
        .where(ShortCatalog.channel_id.in_(ch_ids))
        .group_by(ShortCatalog.channel_id)
    )
    counts_map = {
        row[0]: {
            "total_shorts": int(row[1] or 0),
            "pending_shorts": int(row[2] or 0),
            "active_shorts": int(row[3] or 0),
        }
        for row in counts_res.all()
    }

    return [
        {
            "channel_id": c.channel_id,
            "uploads_playlist_id": c.uploads_playlist_id,
            "title": c.title,
            "default_theme": c.default_theme,
            "status": c.status,
            "last_harvested_at": c.last_harvested_at.isoformat()
            if c.last_harvested_at
            else None,
            "notes": c.notes,
            "total_shorts": counts_map.get(c.channel_id, {}).get("total_shorts", 0),
            "pending_shorts": counts_map.get(c.channel_id, {}).get("pending_shorts", 0),
            "active_shorts": counts_map.get(c.channel_id, {}).get("active_shorts", 0),
        }
        for c in rows
    ]


async def create_channel_admin(
    session: AsyncSession,
    payload: CreateChannelRequest,
) -> dict:
    cid = payload.channel_id.strip()
    if await session.get(CuratedChannel, cid) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Channel '{cid}' already exists.",
        )

    theme = _normalize_theme_input(payload.default_theme)
    uploads_id = f"UU{cid[2:]}" if cid.startswith("UC") and len(cid) > 2 else cid

    channel = CuratedChannel(
        channel_id=cid,
        uploads_playlist_id=uploads_id,
        title=payload.title.strip()[:255],
        default_theme=theme,
        status=payload.status,
        notes=payload.notes.strip() if payload.notes else None,
    )
    session.add(channel)
    await session.commit()
    await session.refresh(channel)
    return {
        "channel_id": channel.channel_id,
        "uploads_playlist_id": channel.uploads_playlist_id,
        "title": channel.title,
        "default_theme": channel.default_theme,
        "status": channel.status,
        "last_harvested_at": None,
        "notes": channel.notes,
        "total_shorts": 0,
        "pending_shorts": 0,
        "active_shorts": 0,
    }


async def list_curation_submissions(
    session: AsyncSession,
    *,
    submission_status: str | None = None,
    limit: int = 100,
) -> list[dict]:
    stmt = select(ShortSubmission).order_by(ShortSubmission.created_at.desc()).limit(limit)
    if submission_status and submission_status != "all":
        stmt = stmt.where(ShortSubmission.status == submission_status)
    rows = (await session.execute(stmt)).scalars().all()
    if not rows:
        return []

    sub_ids = [s.id for s in rows]
    user_ids = list({s.submitted_by_user_id for s in rows})
    video_ids = list({s.video_id for s in rows})

    users_map = {
        u.id: u.username
        for u in (await session.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
    }
    vote_rows = (
        await session.execute(
            select(SubmissionVote.submission_id, func.count(SubmissionVote.id))
            .where(SubmissionVote.submission_id.in_(sub_ids))
            .group_by(SubmissionVote.submission_id)
        )
    ).all()
    vote_map = {row[0]: int(row[1]) for row in vote_rows}

    catalog_map = {
        c.video_id: c
        for c in (
            await session.execute(select(ShortCatalog).where(ShortCatalog.video_id.in_(video_ids)))
        )
        .scalars()
        .all()
    }
    social = await get_game_config(session, "social_limits")
    threshold = int(social.get("submission_vote_threshold", 50))

    return [
        {
            "id": str(s.id),
            "video_id": s.video_id,
            "submitted_url": s.submitted_url,
            "status": s.status,
            "rejection_reason": s.rejection_reason,
            "reward_granted": s.reward_granted,
            "created_at": s.created_at.isoformat(),
            "processed_at": s.processed_at.isoformat() if s.processed_at else None,
            "submitted_by_username": users_map.get(s.submitted_by_user_id),
            "vote_count": vote_map.get(s.id, 0),
            "vote_threshold": threshold,
            "in_catalog": s.video_id in catalog_map,
            "catalog_status": catalog_map[s.video_id].status if s.video_id in catalog_map else None,
            "catalog_title": catalog_map[s.video_id].clean_title
            if s.video_id in catalog_map
            else None,
            "thumbnail_url": f"https://i.ytimg.com/vi/{s.video_id}/hqdefault.jpg",
        }
        for s in rows
    ]


async def review_submission_admin(
    session: AsyncSession,
    *,
    submission_id: uuid.UUID,
    decision: str,
    clean_title: str | None = None,
    channel_title: str | None = None,
    theme: str | None = None,
    tag: str | None = None,
    rejection_reason: str | None = None,
) -> dict:
    now = datetime.now(timezone.utc)
    sub = await session.get(ShortSubmission, submission_id)
    if sub is None:
        raise HTTPException(status_code=404, detail="Submission not found.")

    if decision == "approve":
        norm_theme = _normalize_theme_input(theme or ThemeCode.HUMOR.value)
        short = await session.get(ShortCatalog, sub.video_id)
        if short is None:
            short = ShortCatalog(
                video_id=sub.video_id,
                channel_id=None,
                channel_title=(channel_title or "@CommunityCreator").strip()[:255],
                raw_title=(clean_title or f"Community Pick {sub.video_id}").strip(),
                clean_title=(clean_title or f"Community Pick {sub.video_id}").strip()[:255],
                theme=norm_theme,
                tag=tag.strip()[:32] if tag and tag.strip() else "#trend",
                status=ShortStatus.ACTIVE.value,
                current_rarity="rare",
                view_count=2_500_000,
                like_count=190_000,
                comment_count=2_400,
                engagement_rate=0.076,
                duration_sec=34,
                published_at=now,
                ai_quality_score=8.5,
                discovered_by_user_id=sub.submitted_by_user_id,
                ai_verdict_json={"is_valid_original": True, "source": "community_submission"},
            )
            session.add(short)
            await session.flush()
        else:
            if clean_title and clean_title.strip():
                short.clean_title = clean_title.strip()[:255]
            if channel_title and channel_title.strip():
                short.channel_title = channel_title.strip()[:255]
            if theme:
                short.theme = norm_theme
            if tag is not None:
                short.tag = tag.strip()[:32] if tag.strip() else None
            short.status = ShortStatus.ACTIVE.value
            short.discovered_by_user_id = sub.submitted_by_user_id

        if not sub.reward_granted:
            social_cfg = await get_game_config(session, "social_limits")
            reward_boosters = int(social_cfg.get("submission_reward_boosters", 1))
            reward_shards = int(social_cfg.get("submission_reward_shards", 100))
            u_res = await session.execute(
                select(User).where(User.id == sub.submitted_by_user_id).with_for_update()
            )
            discoverer = u_res.scalar_one_or_none()
            if discoverer is not None:
                discoverer.bonus_boosters += reward_boosters
                discoverer.shards_balance += reward_shards
                await unlock_achievement(session, discoverer, "validated_scout")
                session.add(
                    Notification(
                        user_id=discoverer.id,
                        kind="submission_votes",
                        title="Short validé au catalogue !",
                        body=f"« {short.clean_title} » a rejoint le pool (+{reward_boosters} booster, +{reward_shards} Shards).",
                        link_path="/club/vote",
                    )
                )
            sub.reward_granted = True

        sub.status = SubmissionStatus.APPROVED.value
        sub.processed_at = now
    else:
        sub.status = SubmissionStatus.REJECTED.value
        sub.rejection_reason = rejection_reason or "Rejected during curation review"
        sub.processed_at = now

    await session.commit()
    return {
        "id": str(sub.id),
        "video_id": sub.video_id,
        "status": sub.status,
        "reward_granted": sub.reward_granted,
        "rejection_reason": sub.rejection_reason,
    }


async def update_channel_status_admin(
    session: AsyncSession,
    *,
    channel_id: str,
    new_status: str,
    approve_pending_shorts: bool = False,
) -> dict:
    channel = await session.get(CuratedChannel, channel_id)
    if channel is None:
        raise HTTPException(status_code=404, detail="Curated channel not found.")

    channel.status = new_status
    approved_count = 0
    if approve_pending_shorts and new_status == "whitelisted":
        shorts = (
            await session.execute(
                select(ShortCatalog).where(
                    ShortCatalog.channel_id == channel_id,
                    ShortCatalog.status == ShortStatus.PENDING_REVIEW.value,
                )
            )
        ).scalars().all()
        for s in shorts:
            s.status = ShortStatus.ACTIVE.value
            approved_count += 1

    await session.commit()
    return {
        "channel_id": channel.channel_id,
        "status": channel.status,
        "approved_pending_shorts": approved_count,
    }


async def create_special_edition_admin(
    session: AsyncSession,
    payload: CreateSpecialEditionRequest,
) -> SpecialEditionOut:
    if payload.ends_at <= payload.starts_at:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="ends_at must be strictly after starts_at.",
        )

    existing = await session.execute(
        select(SpecialEdition).where(SpecialEdition.slug == payload.slug)
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(status_code=409, detail="Special edition slug already exists.")

    # Verify all linked Shorts exist
    shorts = (
        await session.execute(
            select(ShortCatalog.video_id).where(ShortCatalog.video_id.in_(payload.video_ids))
        )
    ).scalars().all()
    missing = set(payload.video_ids) - set(shorts)
    if missing:
        raise HTTPException(
            status_code=404,
            detail=f"Unknown video_ids in catalog: {sorted(missing)}",
        )

    edition = SpecialEdition(
        slug=payload.slug,
        name=payload.name,
        sponsor_name=payload.sponsor_name,
        max_supply=payload.max_supply,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        is_active=True,
    )
    session.add(edition)
    await session.flush()

    for vid in dict.fromkeys(payload.video_ids):
        session.add(SpecialEditionShort(edition_id=edition.id, video_id=vid))

    await session.commit()
    await session.refresh(edition)
    return SpecialEditionOut(
        id=edition.id,
        slug=edition.slug,
        name=edition.name,
        sponsor_name=edition.sponsor_name,
        max_supply=edition.max_supply,
        minted_count=edition.minted_count,
        starts_at=edition.starts_at,
        ends_at=edition.ends_at,
        is_active=edition.is_active,
        video_ids=list(dict.fromkeys(payload.video_ids)),
    )


async def list_special_editions_admin(session: AsyncSession) -> list[SpecialEditionOut]:
    editions = (
        await session.execute(
            select(SpecialEdition).order_by(SpecialEdition.created_at.desc())
        )
    ).scalars().all()

    out: list[SpecialEditionOut] = []
    for ed in editions:
        vids = (
            await session.execute(
                select(SpecialEditionShort.video_id).where(
                    SpecialEditionShort.edition_id == ed.id
                )
            )
        ).scalars().all()
        out.append(
            SpecialEditionOut(
                id=ed.id,
                slug=ed.slug,
                name=ed.name,
                sponsor_name=ed.sponsor_name,
                max_supply=ed.max_supply,
                minted_count=ed.minted_count,
                starts_at=ed.starts_at,
                ends_at=ed.ends_at,
                is_active=ed.is_active,
                video_ids=list(vids),
            )
        )
    return out


async def update_game_config_admin(
    session: AsyncSession,
    key: str,
    value_json: dict,
    description: str | None = None,
) -> dict:
    row = await session.get(GameConfig, key)
    if row is None:
        row = GameConfig(key=key, value_json=value_json, description=description or "")
        session.add(row)
    else:
        row.value_json = value_json
        if description is not None:
            row.description = description
    await session.commit()
    return {"key": row.key, "value_json": row.value_json, "description": row.description}


# --- Curation Release Batches (SAS / Drop Injection) ---
async def _serialize_curation_batch(session: AsyncSession, batch: CurationBatch) -> dict:
    shorts = (
        await session.execute(
            select(ShortCatalog)
            .where(ShortCatalog.release_batch_id == batch.id)
            .order_by(ShortCatalog.created_at.desc())
        )
    ).scalars().all()

    ready_count = 0
    active_count = 0
    by_theme: dict[str, int] = {}
    by_rarity: dict[str, int] = {}
    for s in shorts:
        if s.status == ShortStatus.READY_TO_PUBLISH.value:
            ready_count += 1
        elif s.status == ShortStatus.ACTIVE.value:
            active_count += 1
        by_theme[s.theme] = by_theme.get(s.theme, 0) + 1
        by_rarity[s.current_rarity] = by_rarity.get(s.current_rarity, 0) + 1

    return {
        "id": str(batch.id),
        "name": batch.name,
        "description": batch.description,
        "theme_focus": batch.theme_focus,
        "status": batch.status,
        "notify_users": batch.notify_users,
        "notification_title": batch.notification_title,
        "notification_body": batch.notification_body,
        "published_count": batch.published_count,
        "notified_users_count": batch.notified_users_count,
        "published_at": batch.published_at.isoformat() if batch.published_at else None,
        "created_at": batch.created_at.isoformat() if batch.created_at else None,
        "total_shorts": len(shorts),
        "ready_shorts_count": ready_count,
        "active_shorts_count": active_count,
        "themes_breakdown": by_theme,
        "rarities_breakdown": by_rarity,
        "shorts_preview": [
            {
                "video_id": s.video_id,
                "clean_title": s.clean_title,
                "channel_title": s.channel_title,
                "theme": s.theme,
                "tag": s.tag,
                "current_rarity": s.current_rarity,
                "status": s.status,
                "view_count": s.view_count,
                "ai_quality_score": s.ai_quality_score,
                "thumbnail_url": f"https://i.ytimg.com/vi/{s.video_id}/hqdefault.jpg",
            }
            for s in shorts
        ],
    }


async def list_curation_batches(
    session: AsyncSession,
    *,
    batch_status: str | None = None,
) -> list[dict]:
    stmt = select(CurationBatch).order_by(
        case((CurationBatch.status == CurationBatchStatus.DRAFT.value, 0), else_=1),
        CurationBatch.created_at.desc(),
    )
    if batch_status and batch_status != "all":
        stmt = stmt.where(CurationBatch.status == batch_status)
    rows = (await session.execute(stmt)).scalars().all()
    return [await _serialize_curation_batch(session, b) for b in rows]


async def create_curation_batch(
    session: AsyncSession,
    payload: CreateCurationBatchRequest,
) -> dict:
    theme_focus = (
        _normalize_theme_input(payload.theme_focus)
        if payload.theme_focus and payload.theme_focus.strip() and payload.theme_focus != "all"
        else None
    )
    batch = CurationBatch(
        name=payload.name.strip()[:128],
        description=payload.description.strip() if payload.description else None,
        theme_focus=theme_focus,
        status=CurationBatchStatus.DRAFT.value,
        notify_users=payload.notify_users,
        notification_title=(
            payload.notification_title.strip()[:140]
            if payload.notification_title and payload.notification_title.strip()
            else f"Nouveau drop : {payload.name.strip()[:110]}"
        ),
        notification_body=(
            payload.notification_body.strip()
            if payload.notification_body and payload.notification_body.strip()
            else None
        ),
    )
    session.add(batch)
    await session.flush()

    if payload.add_all_unassigned_ready:
        ready_rows = (
            await session.execute(
                select(ShortCatalog).where(
                    ShortCatalog.status == ShortStatus.READY_TO_PUBLISH.value,
                    ShortCatalog.release_batch_id.is_(None),
                )
            )
        ).scalars().all()
        for s in ready_rows:
            s.release_batch_id = batch.id

    if payload.video_ids:
        v_rows = (
            await session.execute(
                select(ShortCatalog).where(ShortCatalog.video_id.in_(payload.video_ids))
            )
        ).scalars().all()
        for s in v_rows:
            if s.status in (ShortStatus.PENDING_REVIEW.value, ShortStatus.READY_TO_PUBLISH.value):
                s.status = ShortStatus.READY_TO_PUBLISH.value
                s.release_batch_id = batch.id

    await session.commit()
    await session.refresh(batch)
    return await _serialize_curation_batch(session, batch)


async def update_curation_batch(
    session: AsyncSession,
    batch_id: uuid.UUID,
    payload: UpdateCurationBatchRequest,
) -> dict:
    batch = await _validate_draft_batch(session, batch_id)
    if payload.name is not None and payload.name.strip():
        batch.name = payload.name.strip()[:128]
    if payload.description is not None:
        batch.description = payload.description.strip() or None
    if payload.theme_focus is not None:
        batch.theme_focus = (
            _normalize_theme_input(payload.theme_focus)
            if payload.theme_focus.strip() and payload.theme_focus != "all"
            else None
        )
    if payload.notify_users is not None:
        batch.notify_users = payload.notify_users
    if payload.notification_title is not None:
        batch.notification_title = payload.notification_title.strip()[:140] or None
    if payload.notification_body is not None:
        batch.notification_body = payload.notification_body.strip() or None

    await session.commit()
    await session.refresh(batch)
    return await _serialize_curation_batch(session, batch)


async def assign_shorts_to_batch(
    session: AsyncSession,
    batch_id: uuid.UUID,
    payload: AssignBatchShortsRequest,
) -> dict:
    batch = await _validate_draft_batch(session, batch_id)

    if payload.add_all_unassigned_ready:
        unassigned = (
            await session.execute(
                select(ShortCatalog).where(
                    ShortCatalog.status == ShortStatus.READY_TO_PUBLISH.value,
                    ShortCatalog.release_batch_id.is_(None),
                )
            )
        ).scalars().all()
        for s in unassigned:
            s.release_batch_id = batch.id

    if payload.add_video_ids:
        add_rows = (
            await session.execute(
                select(ShortCatalog).where(ShortCatalog.video_id.in_(payload.add_video_ids))
            )
        ).scalars().all()
        for s in add_rows:
            if s.status in (ShortStatus.PENDING_REVIEW.value, ShortStatus.READY_TO_PUBLISH.value):
                s.status = ShortStatus.READY_TO_PUBLISH.value
                s.release_batch_id = batch.id

    if payload.remove_video_ids:
        rem_rows = (
            await session.execute(
                select(ShortCatalog).where(
                    ShortCatalog.video_id.in_(payload.remove_video_ids),
                    ShortCatalog.release_batch_id == batch.id,
                )
            )
        ).scalars().all()
        for s in rem_rows:
            s.release_batch_id = None

    await session.commit()
    await session.refresh(batch)
    return await _serialize_curation_batch(session, batch)


async def publish_curation_batch(
    session: AsyncSession,
    batch_id: uuid.UUID,
    payload: PublishCurationBatchRequest | None = None,
) -> dict:
    now = datetime.now(timezone.utc)
    batch_res = await session.execute(
        select(CurationBatch).where(CurationBatch.id == batch_id).with_for_update()
    )
    batch = batch_res.scalar_one_or_none()
    if batch is None:
        raise HTTPException(status_code=404, detail="Curation batch not found.")
    if batch.status != CurationBatchStatus.DRAFT.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This curation batch has already been published.",
        )

    if payload is not None:
        if payload.notify_users is not None:
            batch.notify_users = payload.notify_users
        if payload.notification_title is not None and payload.notification_title.strip():
            batch.notification_title = payload.notification_title.strip()[:140]
        if payload.notification_body is not None and payload.notification_body.strip():
            batch.notification_body = payload.notification_body.strip()

    staged_shorts = (
        await session.execute(
            select(ShortCatalog)
            .where(
                ShortCatalog.release_batch_id == batch.id,
                ShortCatalog.status == ShortStatus.READY_TO_PUBLISH.value,
            )
            .with_for_update()
        )
    ).scalars().all()

    if not staged_shorts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No ready_to_publish Shorts assigned to this batch.",
        )

    themes_in_drop: set[str] = set()
    for s in staged_shorts:
        s.status = ShortStatus.ACTIVE.value
        themes_in_drop.add(s.theme)
        await _grant_discoverer_reward_if_needed(session, s, now)

    notified_count = 0
    if batch.notify_users:
        notif_title = batch.notification_title or f"Nouveau drop : {batch.name}"
        themes_str = ", ".join(sorted(themes_in_drop))
        notif_body = (
            batch.notification_body
            or f"{len(staged_shorts)} nouvelles cassettes ({themes_str}) viennent d'être injectées dans les boosters !"
        )
        user_ids = (await session.execute(select(User.id))).scalars().all()
        for uid in user_ids:
            session.add(
                Notification(
                    user_id=uid,
                    kind="event",
                    title=notif_title,
                    body=notif_body,
                    link_path="/open",
                )
            )
            notified_count += 1

    batch.status = CurationBatchStatus.PUBLISHED.value
    batch.published_count = len(staged_shorts)
    batch.notified_users_count = notified_count
    batch.published_at = now

    await session.commit()
    await session.refresh(batch)
    return await _serialize_curation_batch(session, batch)


async def delete_curation_batch(
    session: AsyncSession,
    batch_id: uuid.UUID,
) -> dict:
    batch = await _validate_draft_batch(session, batch_id)
    shorts = (
        await session.execute(
            select(ShortCatalog).where(ShortCatalog.release_batch_id == batch.id)
        )
    ).scalars().all()
    for s in shorts:
        s.release_batch_id = None
    await session.delete(batch)
    await session.commit()
    return {"deleted_batch_id": str(batch_id), "detached_shorts": len(shorts)}
