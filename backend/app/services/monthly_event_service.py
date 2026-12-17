"""Opt-in Monthly Events (3–4 weeks) service: join, cumulative leaderboard & Tape Report recomputation."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.cine_club import MonthlyEvent, MonthlyEventParticipant
from app.models.lineup import LineupScore
from app.models.user import User


def _serialize_event_summary(
    event: MonthlyEvent,
    *,
    participants_count: int,
    my_entry: MonthlyEventParticipant | None,
) -> dict[str, Any]:
    return {
        "id": str(event.id),
        "slug": event.slug,
        "title": event.title,
        "theme_code": event.theme_code,
        "subtitle": event.subtitle,
        "description": event.description,
        "accent_color": event.accent_color,
        "start_week_key": event.start_week_key,
        "end_week_key": event.end_week_key,
        "week_keys": list(event.week_keys_json or []),
        "reward_title": event.reward_title,
        "reward_cosmetic_code": event.reward_cosmetic_code,
        "is_active": bool(event.is_active),
        "participants_count": participants_count,
        "joined": my_entry is not None,
        "my_rank": my_entry.rank if my_entry else None,
        "my_total_score": int(my_entry.total_score) if my_entry else 0,
        "my_weeks_played": int(my_entry.weeks_played) if my_entry else 0,
    }


async def _recompute_event_standings(
    session: AsyncSession,
    event: MonthlyEvent,
) -> list[MonthlyEventParticipant]:
    week_keys = [str(wk).strip().upper() for wk in (event.week_keys_json or []) if wk]
    participants = (
        await session.execute(
            select(MonthlyEventParticipant).where(MonthlyEventParticipant.event_id == event.id)
        )
    ).scalars().all()
    if not participants:
        return []

    user_ids = [p.user_id for p in participants]
    scores_by_user_week: dict[tuple[uuid.UUID, str], int] = {}
    if week_keys:
        score_rows = (
            await session.execute(
                select(LineupScore).where(
                    LineupScore.user_id.in_(user_ids),
                    LineupScore.week_key.in_(week_keys),
                    LineupScore.is_published.is_(True),
                )
            )
        ).scalars().all()
        for sc in score_rows:
            scores_by_user_week[(sc.user_id, sc.week_key)] = int(sc.final_score)

    for p in participants:
        wk_scores: dict[str, int] = {}
        total = 0
        best = 0
        played = 0
        for wk in week_keys:
            if (p.user_id, wk) in scores_by_user_week:
                val = scores_by_user_week[(p.user_id, wk)]
                wk_scores[wk] = val
                total += val
                played += 1
                if val > best:
                    best = val
        p.week_scores_json = wk_scores
        p.total_score = total
        p.weeks_played = played
        p.best_week_score = best

    ordered = sorted(
        participants,
        key=lambda r: (-int(r.total_score), -int(r.best_week_score), r.joined_at, str(r.user_id)),
    )
    for idx, p in enumerate(ordered, start=1):
        p.rank = idx

    await session.flush()
    return ordered


async def list_monthly_events(
    session: AsyncSession,
    *,
    user: User | None = None,
) -> list[dict[str, Any]]:
    events = (
        await session.execute(
            select(MonthlyEvent).order_by(MonthlyEvent.is_active.desc(), MonthlyEvent.created_at.desc())
        )
    ).scalars().all()
    out: list[dict[str, Any]] = []
    for ev in events:
        parts = list(ev.participants or [])
        my_entry = next((p for p in parts if user is not None and p.user_id == user.id), None)
        out.append(
            _serialize_event_summary(
                ev,
                participants_count=len(parts),
                my_entry=my_entry,
            )
        )
    return out


async def get_monthly_event_detail(
    session: AsyncSession,
    *,
    slug: str,
    user: User | None = None,
) -> dict[str, Any]:
    clean_slug = slug.strip().lower()
    event = (
        await session.execute(select(MonthlyEvent).where(MonthlyEvent.slug == clean_slug))
    ).scalar_one_or_none()
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Événement mensuel introuvable.",
        )

    participants = (
        await session.execute(
            select(MonthlyEventParticipant)
            .where(MonthlyEventParticipant.event_id == event.id)
            .order_by(
                MonthlyEventParticipant.total_score.desc(),
                MonthlyEventParticipant.best_week_score.desc(),
                MonthlyEventParticipant.joined_at.asc(),
            )
        )
    ).scalars().all()

    user_ids = [p.user_id for p in participants[:50]]
    if user is not None and user.id not in user_ids:
        if any(p.user_id == user.id for p in participants):
            user_ids.append(user.id)

    users_map: dict[uuid.UUID, User] = {}
    if user_ids:
        u_rows = (await session.execute(select(User).where(User.id.in_(user_ids)))).scalars().all()
        users_map = {u.id: u for u in u_rows}

    def _entry_dict(p: MonthlyEventParticipant, fallback_rank: int) -> dict[str, Any]:
        u = users_map.get(p.user_id)
        handle = u.username if u and u.username else f"joueur_{str(p.user_id)[:6]}"
        return {
            "rank": p.rank or fallback_rank,
            "user_id": str(p.user_id),
            "handle": handle,
            "avatar": u.avatar_json if u else None,
            "total_score": int(p.total_score),
            "weeks_played": int(p.weeks_played),
            "best_week_score": int(p.best_week_score),
            "week_scores": dict(p.week_scores_json or {}),
            "is_me": bool(user is not None and p.user_id == user.id),
        }

    leaderboard = [_entry_dict(p, idx) for idx, p in enumerate(participants[:50], start=1)]
    my_part = next((p for p in participants if user is not None and p.user_id == user.id), None)

    summary = _serialize_event_summary(
        event,
        participants_count=len(participants),
        my_entry=my_part,
    )
    return {
        **summary,
        "leaderboard": leaderboard,
        "my_entry": _entry_dict(my_part, len(participants)) if my_part else None,
    }


async def join_monthly_event(
    session: AsyncSession,
    *,
    slug: str,
    user: User,
    now: datetime | None = None,
) -> dict[str, Any]:
    ref_now = now or datetime.now(timezone.utc)
    clean_slug = slug.strip().lower()
    event = (
        await session.execute(select(MonthlyEvent).where(MonthlyEvent.slug == clean_slug))
    ).scalar_one_or_none()
    if event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Événement mensuel introuvable.",
        )
    if not event.is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cet événement mensuel est terminé.",
        )

    existing = (
        await session.execute(
            select(MonthlyEventParticipant).where(
                MonthlyEventParticipant.event_id == event.id,
                MonthlyEventParticipant.user_id == user.id,
            )
        )
    ).scalar_one_or_none()
    if existing is None:
        session.add(
            MonthlyEventParticipant(
                event_id=event.id,
                user_id=user.id,
                joined_at=ref_now,
            )
        )
        await session.flush()

    await _recompute_event_standings(session, event)
    await session.commit()
    return await get_monthly_event_detail(session, slug=clean_slug, user=user)


async def recompute_monthly_events_for_week(
    session: AsyncSession,
    *,
    week_key: str,
) -> dict[str, int]:
    """Recompute cumulative leaderboards for every MonthlyEvent covering `week_key`."""
    target_wk = week_key.strip().upper()
    events = (await session.execute(select(MonthlyEvent))).scalars().all()
    updated_events = 0
    updated_participants = 0
    for ev in events:
        wk_list = [str(w).strip().upper() for w in (ev.week_keys_json or [])]
        if target_wk not in wk_list:
            continue
        ordered = await _recompute_event_standings(session, ev)
        updated_events += 1
        updated_participants += len(ordered)
    return {
        "events_updated": updated_events,
        "participants_updated": updated_participants,
    }


async def create_monthly_event(
    session: AsyncSession,
    *,
    slug: str,
    title: str,
    theme_code: str,
    subtitle: str,
    description: str,
    accent_color: str,
    week_keys: list[str],
    reward_title: str,
    reward_cosmetic_code: str | None = None,
    is_active: bool = True,
) -> MonthlyEvent:
    clean_slug = slug.strip().lower()
    clean_weeks = [str(w).strip().upper() for w in week_keys if str(w).strip()]
    if not clean_weeks or len(clean_weeks) > 5:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Un événement mensuel doit couvrir entre 1 et 5 semaines.",
        )
    existing = (
        await session.execute(select(MonthlyEvent).where(MonthlyEvent.slug == clean_slug))
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"L'événement '{clean_slug}' existe déjà.",
        )
    ev = MonthlyEvent(
        slug=clean_slug,
        title=title.strip(),
        theme_code=theme_code.strip() or "festival",
        subtitle=subtitle.strip(),
        description=description.strip(),
        accent_color=accent_color.strip() or "#D49A3A",
        start_week_key=clean_weeks[0],
        end_week_key=clean_weeks[-1],
        week_keys_json=clean_weeks,
        reward_title=reward_title.strip(),
        reward_cosmetic_code=reward_cosmetic_code,
        is_active=is_active,
    )
    session.add(ev)
    await session.commit()
    await session.refresh(ev)
    return ev
