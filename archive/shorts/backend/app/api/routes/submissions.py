"""Community Short submissions & public voting routes (Manifeste §8.3: OAuth, 3/day, 1 vote/Short, anti-abuse)."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user_optional, require_non_guest
from app.core.constants import SubmissionStatus, TradeStatus
from app.core.game_config import get_game_config
from app.db.session import get_db
from app.models.game import BoosterOpening, ShortSubmission, Trade
from app.models.social import Notification, SubmissionVote
from app.models.user import User
from app.schemas import SubmissionOut, SubmitShortRequest
from app.services.submission_service import list_user_submissions, submit_community_short

router = APIRouter(prefix="/api/submissions", tags=["submissions"])


async def _enrich_submissions(
    db: AsyncSession,
    subs: list[ShortSubmission],
    viewer_id: uuid.UUID | None,
) -> list[SubmissionOut]:
    if not subs:
        return []
    social = await get_game_config(db, "social_limits")
    threshold = int(social.get("submission_vote_threshold", 50))
    window_days = int(social.get("submission_vote_window_days", 7))
    now = datetime.now(timezone.utc)

    sub_ids = [s.id for s in subs]
    user_ids = list({s.submitted_by_user_id for s in subs})

    users_map = {
        u.id: u.username
        for u in (await db.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
    }
    vote_counts_res = await db.execute(
        select(SubmissionVote.submission_id, func.count(SubmissionVote.id))
        .where(SubmissionVote.submission_id.in_(sub_ids))
        .group_by(SubmissionVote.submission_id)
    )
    vote_counts = {row[0]: int(row[1]) for row in vote_counts_res.all()}

    voted_set: set[uuid.UUID] = set()
    if viewer_id:
        voted_rows = (
            await db.execute(
                select(SubmissionVote.submission_id).where(
                    SubmissionVote.submission_id.in_(sub_ids),
                    SubmissionVote.user_id == viewer_id,
                )
            )
        ).scalars().all()
        voted_set = set(voted_rows)

    out: list[SubmissionOut] = []
    for s in subs:
        created = s.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        expires = created + timedelta(days=window_days)
        days_left = max(0, int((expires - now).total_seconds() // 86400) + 1)
        out.append(
            SubmissionOut(
                id=s.id,
                video_id=s.video_id,
                submitted_url=s.submitted_url,
                status=s.status,
                rejection_reason=s.rejection_reason,
                reward_granted=s.reward_granted,
                created_at=s.created_at,
                processed_at=s.processed_at,
                submitted_by_username=users_map.get(s.submitted_by_user_id),
                vote_count=vote_counts.get(s.id, 0),
                vote_threshold=threshold,
                user_has_voted=s.id in voted_set,
                days_remaining=days_left,
                title_preview=f"YouTube Short {s.video_id}",
            )
        )
    return out


@router.get("/public", response_model=list[SubmissionOut])
async def list_public_submissions(
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> list[SubmissionOut]:
    social = await get_game_config(db, "social_limits")
    window_days = int(social.get("submission_vote_window_days", 7))
    cutoff = datetime.now(timezone.utc) - timedelta(days=window_days)

    rows = (
        await db.execute(
            select(ShortSubmission)
            .where(
                ShortSubmission.status.in_(
                    [SubmissionStatus.QUEUED.value, SubmissionStatus.PENDING_REVIEW.value]
                ),
                ShortSubmission.created_at >= cutoff,
            )
            .order_by(ShortSubmission.created_at.desc())
            .limit(50)
        )
    ).scalars().all()
    return await _enrich_submissions(db, list(rows), user.id if user else None)


@router.post("", response_model=SubmissionOut, status_code=status.HTTP_201_CREATED)
async def create_submission(
    payload: SubmitShortRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> SubmissionOut:
    sub = await submit_community_short(db, user=user, url=payload.url)
    enriched = await _enrich_submissions(db, [sub], user.id)
    return enriched[0]


@router.get("/me", response_model=list[SubmissionOut])
async def get_my_submissions(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> list[SubmissionOut]:
    rows = await list_user_submissions(db, user.id)
    return await _enrich_submissions(db, rows, user.id)


@router.post("/{submission_id}/vote", response_model=SubmissionOut)
async def vote_submission(
    submission_id: uuid.UUID,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> SubmissionOut:
    """
    Manifeste §8.3:
    - OAuth account required
    - Anti-abuse: voter must have opened >= 1 booster OR completed >= 1 trade
    - Max 1 vote per Short per user
    - Threshold (~50 votes in 7 days) escalates submission to pending_review (AI Jury)
    """
    sub = await db.get(ShortSubmission, submission_id)
    if sub is None:
        raise HTTPException(status_code=404, detail="Submission not found.")
    if sub.status not in (SubmissionStatus.QUEUED.value, SubmissionStatus.PENDING_REVIEW.value):
        raise HTTPException(status_code=409, detail="Voting is closed for this submission.")

    opened_count = int(
        (
            await db.execute(
                select(func.count(BoosterOpening.id)).where(BoosterOpening.user_id == user.id)
            )
        ).scalar()
        or 0
    )
    trade_count = int(
        (
            await db.execute(
                select(func.count(Trade.id)).where(
                    Trade.status == TradeStatus.COMPLETED.value,
                    or_(
                        Trade.initiator_user_id == user.id,
                        Trade.recipient_user_id == user.id,
                    ),
                )
            )
        ).scalar()
        or 0
    )
    if opened_count == 0 and trade_count == 0:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Open at least 1 booster or complete 1 trade before voting.",
        )

    existing_vote = (
        await db.execute(
            select(SubmissionVote).where(
                SubmissionVote.submission_id == sub.id,
                SubmissionVote.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if existing_vote is not None:
        raise HTTPException(status_code=409, detail="You already voted on this Short.")

    db.add(SubmissionVote(submission_id=sub.id, user_id=user.id))
    await db.flush()

    social = await get_game_config(db, "social_limits")
    threshold = int(social.get("submission_vote_threshold", 50))
    total_votes = int(
        (
            await db.execute(
                select(func.count(SubmissionVote.id)).where(SubmissionVote.submission_id == sub.id)
            )
        ).scalar()
        or 0
    )
    if total_votes >= threshold and sub.status == SubmissionStatus.QUEUED.value:
        sub.status = SubmissionStatus.PENDING_REVIEW.value
        db.add(
            Notification(
                user_id=sub.submitted_by_user_id,
                kind="submission_votes",
                title="Vote threshold reached!",
                body=f"Your Short {sub.video_id} hit {total_votes} votes and moved to the AI Jury.",
                link_path="/club/vote",
            )
        )

    await db.commit()
    enriched = await _enrich_submissions(db, [sub], user.id)
    return enriched[0]
