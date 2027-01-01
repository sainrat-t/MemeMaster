"""Postal sorting at Floyd's post office: daily shifts, levels, Bobines, and Hall of Fame."""

from __future__ import annotations

import random
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import ShardLedgerMotif
from app.core.game_config import get_game_config
from app.models.postal import PostalPlayer, PostalShift
from app.models.user import User
from app.services.ledger_service import record_shard_movement
from app.services.release_status import paris_today

# Parcels sorted to enter each level (1..7). Mirrored by `SEUILS` in `app/src/components/poste/regles.ts` — keep in sync.
LEVEL_THRESHOLDS: tuple[int, ...] = (0, 5, 10, 16, 23, 31, 40)
# The game hands back less and less time, and none after 55 parcels: nobody can get past this
MAX_SORTED = 80
HISTORY = 30
HALL_OF_FAME_LIMIT = 15


def level_for_count(sorted_count: int) -> int:
    """Level (1..7) reached after this many parcels."""
    return max(1, sum(sorted_count >= threshold for threshold in LEVEL_THRESHOLDS))


def bobines_for_count(sorted_count: int, pay: list[int]) -> int:
    """Each parcel pays the rate of the level it was sorted at."""
    return sum(pay[level_for_count(i) - 1] for i in range(sorted_count))


async def _daily_shifts(session: AsyncSession) -> int:
    return int((await get_game_config(session, "postal"))["daily_shifts"])


async def _pay(session: AsyncSession) -> list[int]:
    return [int(v) for v in (await get_game_config(session, "postal_pay"))["per_parcel"]]


async def _player(session: AsyncSession, user: User, daily: int, *, create: bool = False) -> PostalPlayer | None:
    if create:
        await session.execute(
            insert(PostalPlayer)
            .values(user_id=user.id, shifts=daily, refilled_on=paris_today())
            .on_conflict_do_nothing()
        )
    row = (
        await session.execute(select(PostalPlayer).where(PostalPlayer.user_id == user.id).with_for_update())
    ).scalar_one_or_none()
    today = paris_today()
    if row and row.refilled_on < today:
        row.shifts = max(row.shifts, daily)
        row.refilled_on = today
    return row


async def _hall_of_fame(session: AsyncSession, user: User) -> tuple[list[dict[str, Any]], int | None]:
    agg = (
        select(
            PostalShift.user_id.label("user_id"),
            func.max(PostalShift.sorted_count).label("best_sorted"),
            func.sum(PostalShift.sorted_count).label("total_sorted"),
            func.count(PostalShift.id).label("shifts_played"),
            func.min(PostalShift.ended_at).label("first_at"),
        )
        .where(PostalShift.ended_at.is_not(None), PostalShift.sorted_count.is_not(None), PostalShift.sorted_count > 0)
        .group_by(PostalShift.user_id)
        .subquery()
    )

    ranked = (
        select(
            agg.c.user_id,
            User.username,
            User.avatar_json,
            agg.c.best_sorted,
            agg.c.total_sorted,
            agg.c.shifts_played,
            func.row_number()
            .over(order_by=(desc(agg.c.best_sorted), desc(agg.c.total_sorted), agg.c.first_at))
            .label("rank"),
        )
        .join(User, User.id == agg.c.user_id)
        .subquery()
    )

    top_rows = (await session.execute(select(ranked).order_by(ranked.c.rank).limit(HALL_OF_FAME_LIMIT))).all()
    my_rank = await session.scalar(select(ranked.c.rank).where(ranked.c.user_id == user.id))

    entries = [
        {
            "rank": int(r.rank),
            "username": r.username or f"joueur_{str(r.user_id)[:6]}",
            "avatar": r.avatar_json,
            "best_sorted": int(r.best_sorted),
            "best_level": level_for_count(int(r.best_sorted)),
            "total_sorted": int(r.total_sorted),
            "shifts_played": int(r.shifts_played),
            "is_me": r.user_id == user.id,
        }
        for r in top_rows
    ]
    return entries, (int(my_rank) if my_rank is not None else None)


async def read_postal(session: AsyncSession, *, user: User) -> dict[str, Any]:
    daily = await _daily_shifts(session)
    row = await _player(session, user, daily, create=False)
    pay = await _pay(session)

    stats = (
        await session.execute(
            select(
                func.coalesce(func.max(PostalShift.sorted_count), 0),
                func.coalesce(func.sum(PostalShift.sorted_count), 0),
                func.count(PostalShift.id),
                func.coalesce(func.max(PostalShift.best_combo), 0),
            ).where(PostalShift.user_id == user.id, PostalShift.ended_at.is_not(None))
        )
    ).one()

    recent_rows = (
        await session.execute(
            select(PostalShift)
            .where(PostalShift.user_id == user.id, PostalShift.ended_at.is_not(None))
            .order_by(PostalShift.ended_at.desc())
            .limit(HISTORY)
        )
    ).scalars().all()

    hall_of_fame, my_rank = await _hall_of_fame(session, user)

    best_sorted = int(stats[0] or 0)
    recent = [
        {
            "id": str(s.id),
            "sorted_count": int(s.sorted_count or 0),
            "errors_count": int(s.errors_count or 0),
            "best_combo": int(s.best_combo or 0),
            "level": level_for_count(int(s.sorted_count or 0)),
            "bobines": int(s.bobines or 0),
            "ended_at": s.ended_at.isoformat(),
        }
        for s in recent_rows
        if s.ended_at is not None
    ]

    await session.commit()
    return {
        "has_stamp": row is not None and row.stamp_at is not None,
        "shifts": row.shifts if row else daily,
        "daily_shifts": daily,
        "best_sorted": best_sorted,
        "best_level": level_for_count(best_sorted),
        "total_sorted": int(stats[1] or 0),
        "total_shifts": int(stats[2] or 0),
        "best_combo": int(stats[3] or 0),
        "my_rank": my_rank,
        "thresholds": list(LEVEL_THRESHOLDS),
        "pay": pay,
        "recent_shifts": recent,
        "hall_of_fame": hall_of_fame,
    }


async def take_stamp(session: AsyncSession, *, user: User) -> dict[str, Any]:
    """Floyd gives his stamp once. Asking again changes nothing."""
    row = await _player(session, user, await _daily_shifts(session), create=True)
    assert row is not None
    if row.stamp_at is None:
        row.stamp_at = datetime.now(timezone.utc)
    await session.commit()
    return await read_postal(session, user=user)


async def start_shift(session: AsyncSession, *, user: User) -> dict[str, Any]:
    row = await _player(session, user, await _daily_shifts(session))
    if row is None or row.stamp_at is None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Floyd ne t'a pas encore donné son tampon.")
    if row.shifts < 1:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Plus de tournée avant demain.")
    row.shifts -= 1
    shift = PostalShift(id=uuid.uuid4(), user_id=user.id)
    session.add(shift)
    await session.commit()
    return {
        "shift_id": str(shift.id),
        "shifts": row.shifts,
        "seed": random.randint(1, 2**31 - 1),
    }


async def end_shift(
    session: AsyncSession,
    *,
    user: User,
    shift_id: uuid.UUID,
    sorted_count: int,
    errors_count: int,
    best_combo: int,
) -> dict[str, Any]:
    shift = (
        await session.execute(
            select(PostalShift).where(PostalShift.id == shift_id, PostalShift.user_id == user.id).with_for_update()
        )
    ).scalar_one_or_none()
    if shift is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Tournée inconnue.")
    if shift.ended_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Cette tournée est déjà terminée.")

    now = datetime.now(timezone.utc)
    # Soft sanity bound: nobody can inspect & sort more than ~1.6 parcels/sec
    elapsed = max(1.0, (now - shift.started_at).total_seconds())
    max_plausible = min(MAX_SORTED, int(elapsed * 2.2) + 4)
    clamped_sorted = max(0, min(sorted_count, max_plausible))
    clamped_errors = max(0, min(errors_count, 200))
    clamped_combo = max(0, min(best_combo, clamped_sorted))

    prev_best = await session.scalar(
        select(func.max(PostalShift.sorted_count)).where(
            PostalShift.user_id == user.id, PostalShift.ended_at.is_not(None)
        )
    )
    level = level_for_count(clamped_sorted)
    bobines = bobines_for_count(clamped_sorted, await _pay(session))

    shards_balance = user.shards_balance
    if bobines > 0:
        locked = (
            await session.execute(
                select(User).where(User.id == user.id).with_for_update().execution_options(populate_existing=True)
            )
        ).scalar_one()
        locked.shards_balance += bobines
        shards_balance = locked.shards_balance
        record_shard_movement(
            session,
            user_id=locked.id,
            delta=bobines,
            balance_after=shards_balance,
            motif=ShardLedgerMotif.POSTE.value,
            ref_id=str(shift.id),
        )

    shift.sorted_count = clamped_sorted
    shift.errors_count = clamped_errors
    shift.best_combo = clamped_combo
    shift.tier = level - 1 if clamped_sorted else None
    shift.bobines = bobines
    shift.ended_at = now
    await session.commit()

    is_record = clamped_sorted > 0 and (prev_best is None or clamped_sorted > int(prev_best))
    return {
        "sorted_count": clamped_sorted,
        "errors_count": clamped_errors,
        "best_combo": clamped_combo,
        "level": level,
        "bobines": bobines,
        "shards_balance": shards_balance,
        "is_record": is_record,
        "best_sorted": max(clamped_sorted, int(prev_best or 0)),
    }
