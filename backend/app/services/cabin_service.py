"""« En cabine ! », Émile's rhythm mini-game: headphones, daily sessions, precision and Bobines."""

from __future__ import annotations

import math
import random
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import Float, case, cast, desc, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import ShardLedgerMotif
from app.core.game_config import get_game_config
from app.models.cabin import CabinPlayer, CabinSession
from app.models.user import User
from app.services.ledger_service import record_shard_movement
from app.services.release_status import paris_today

LEVELS = 7
# These four mirror `app/src/components/cabine/regles.ts` (ECHANGES_PAR_NIVEAU, ERREURS_MAX, `bpm`, POIDS): keep in sync
EXCHANGES_PER_LEVEL = 3
MAX_MISSES = 5
TEMPOS: tuple[int, ...] = (95, 102, 108, 115, 122, 128, 135)
WEIGHTS: dict[str, float] = {"perfect": 1.0, "excellent": 0.7, "good": 0.35, "misses": 0.0}
HISTORY = 30
HALL_OF_FAME_LIMIT = 15
# Room for clocks that disagree a little
TOLERANCE = 0.9


def precision_of(perfect: int, excellent: int, good: int, misses: int) -> float:
    """0..1, weighted by how close each note was."""
    total = perfect + excellent + good + misses
    if not total:
        return 0.0
    return (
        WEIGHTS["perfect"] * perfect + WEIGHTS["excellent"] * excellent + WEIGHTS["good"] * good
    ) / total


def level_reached(passed: list[int]) -> int:
    """Last level (1..7) with an exchange passed."""
    return max([1, *(i + 1 for i, n in enumerate(passed) if n)])


def bobines_for(passed: list[int], precision: float, finished: bool, pay: list[int], finale: int) -> int:
    """Passed exchanges pay the rate of their level. The finale only pays when the credits roll."""
    earned = sum(n * rate for n, rate in zip(passed, pay))
    # Same rounding as Math.round in the app
    return earned + (math.floor(finale * precision**2 + 0.5) if finished else 0)


def seconds_to_reach(level: int, exchanges: int) -> float:
    """Shortest time to play up to this many exchanges of a level: one bar of intro, then two bars per exchange."""
    bars = [(1 + 2 * EXCHANGES_PER_LEVEL, bpm) for bpm in TEMPOS[: level - 1]]
    if exchanges:
        bars.append((1 + 2 * exchanges, TEMPOS[level - 1]))
    return sum(n * 4 * 60 / bpm for n, bpm in bars)


async def _daily_sessions(session: AsyncSession) -> int:
    return int((await get_game_config(session, "cabin"))["daily_sessions"])


async def _pay(session: AsyncSession) -> tuple[list[int], int]:
    conf = await get_game_config(session, "cabin_pay")
    return [int(v) for v in conf["per_exchange"]], int(conf["finale"])


async def _player(session: AsyncSession, user: User, daily: int, *, create: bool = False) -> CabinPlayer | None:
    if create:
        await session.execute(
            insert(CabinPlayer)
            .values(user_id=user.id, sessions=daily, refilled_on=paris_today())
            .on_conflict_do_nothing()
        )
    row = (
        await session.execute(select(CabinPlayer).where(CabinPlayer.user_id == user.id).with_for_update())
    ).scalar_one_or_none()
    today = paris_today()
    if row and row.refilled_on < today:
        row.sessions = max(row.sessions, daily)
        row.refilled_on = today
    return row


async def read_cabin(session: AsyncSession, *, user: User) -> dict[str, Any]:
    daily = await _daily_sessions(session)
    row = await _player(session, user, daily)
    pay, _ = await _pay(session)
    result = {
        "has_headphones": row is not None and row.headphones_at is not None,
        "sessions": row.sessions if row else daily,
        "daily_sessions": daily,
        "pay": pay,
    }
    await session.commit()
    return result


def _log(played: CabinSession) -> dict[str, Any]:
    assert played.ended_at is not None
    precision = precision_of(played.perfect or 0, played.excellent or 0, played.good or 0, played.misses or 0)
    return {
        "id": str(played.id),
        "machine": played.machine,
        "finished": bool(played.finished),
        "jammed": (played.misses or 0) >= MAX_MISSES,
        "level": level_reached(played.passed or []),
        "precision": math.floor(precision * 100 + 0.5),
        "best_streak": played.best_streak or 0,
        "bobines": played.bobines or 0,
        "ended_at": played.ended_at.isoformat(),
    }


async def _hall_of_fame(session: AsyncSession, user: User) -> tuple[list[dict[str, Any]], int | None, uuid.UUID | None]:
    """Each player's best session: most Bobines, then best precision, then the earliest."""
    notes = CabinSession.perfect + CabinSession.excellent + CabinSession.good + CabinSession.misses
    weighted = (
        WEIGHTS["perfect"] * CabinSession.perfect
        + WEIGHTS["excellent"] * CabinSession.excellent
        + WEIGHTS["good"] * CabinSession.good
    )
    precision = case((notes > 0, cast(weighted, Float) / notes), else_=0.0)
    best = (
        select(
            CabinSession.id.label("session_id"),
            CabinSession.user_id,
            CabinSession.bobines,
            precision.label("precision"),
            CabinSession.ended_at,
            func.count().over(partition_by=CabinSession.user_id).label("sessions_played"),
            func.row_number()
            .over(
                partition_by=CabinSession.user_id,
                order_by=(desc(CabinSession.bobines), desc(precision), CabinSession.ended_at),
            )
            .label("nth"),
        )
        .where(CabinSession.ended_at.is_not(None))
        .subquery()
    )
    ranked = (
        select(
            best,
            User.username,
            User.avatar_json,
            func.row_number()
            .over(order_by=(desc(best.c.bobines), desc(best.c.precision), best.c.ended_at))
            .label("rank"),
        )
        .join(User, User.id == best.c.user_id)
        .where(best.c.nth == 1, best.c.bobines > 0)
        .subquery()
    )
    rows = (
        await session.execute(
            select(ranked, CabinSession.passed)
            .join(CabinSession, CabinSession.id == ranked.c.session_id)
            .order_by(ranked.c.rank)
            .limit(HALL_OF_FAME_LIMIT)
        )
    ).all()
    mine = (
        await session.execute(select(ranked.c.rank, ranked.c.session_id).where(ranked.c.user_id == user.id))
    ).one_or_none()
    entries = [
        {
            "rank": int(r.rank),
            "username": r.username or f"joueur_{str(r.user_id)[:6]}",
            "avatar": r.avatar_json,
            "bobines": int(r.bobines),
            "level": level_reached(r.passed or []),
            "precision": math.floor(r.precision * 100 + 0.5),
            "sessions_played": int(r.sessions_played),
            "is_me": r.user_id == user.id,
        }
        for r in rows
    ]
    return entries, (int(mine.rank) if mine else None), (mine.session_id if mine else None)


async def read_logbook(session: AsyncSession, *, user: User) -> dict[str, Any]:
    """The player's sessions and the village ranking, that Émile keeps in his logbook."""
    ended = (CabinSession.user_id == user.id, CabinSession.ended_at.is_not(None))
    recent = (
        await session.execute(select(CabinSession).where(*ended).order_by(CabinSession.ended_at.desc()).limit(HISTORY))
    ).scalars().all()
    total, streak = (
        await session.execute(
            select(func.count(CabinSession.id), func.coalesce(func.max(CabinSession.best_streak), 0)).where(*ended)
        )
    ).one()
    favourite = (
        await session.execute(
            select(CabinSession.machine, func.count(CabinSession.id).label("n"))
            .where(*ended)
            .group_by(CabinSession.machine)
            .order_by(desc("n"), func.max(CabinSession.ended_at).desc())
            .limit(1)
        )
    ).one_or_none()
    hall_of_fame, my_rank, best_id = await _hall_of_fame(session, user)
    best = await session.get(CabinSession, best_id) if best_id else None
    return {
        "best": _log(best) if best else None,
        "my_rank": my_rank,
        "total_sessions": int(total),
        "best_streak": int(streak),
        "favourite": {"machine": favourite.machine, "sessions": int(favourite.n)} if favourite else None,
        "recent": [_log(s) for s in recent],
        "hall_of_fame": hall_of_fame,
    }


async def take_headphones(session: AsyncSession, *, user: User) -> dict[str, Any]:
    """Émile gives the headphones once. Asking again changes nothing."""
    row = await _player(session, user, await _daily_sessions(session), create=True)
    assert row is not None
    if row.headphones_at is None:
        row.headphones_at = datetime.now(timezone.utc)
    await session.commit()
    return await read_cabin(session, user=user)


async def start_session(session: AsyncSession, *, user: User, machine: int) -> dict[str, Any]:
    row = await _player(session, user, await _daily_sessions(session))
    if row is None or row.headphones_at is None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Émile ne t'a pas encore donné de casque.")
    if row.sessions < 1:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Plus de séance avant demain.")
    row.sessions -= 1
    played = CabinSession(id=uuid.uuid4(), user_id=user.id, machine=machine)
    session.add(played)
    await session.commit()
    return {"session_id": str(played.id), "sessions": row.sessions, "seed": random.randint(1, 2**31 - 1)}


def _plausible(passed: list[int], finished: bool, misses: int, elapsed: float) -> tuple[list[int], bool]:
    """Keep only what fits in the time spent, in the order it is played."""
    kept = [0] * LEVELS
    for i, n in enumerate(passed):
        for k in range(1, min(n, EXCHANGES_PER_LEVEL) + 1):
            if seconds_to_reach(i + 1, k) * TOLERANCE > elapsed:
                return kept, False
            kept[i] = k
    # Each miss spoils one exchange at most, and the fifth one stops the game
    played_all = seconds_to_reach(LEVELS, EXCHANGES_PER_LEVEL) * TOLERANCE <= elapsed
    enough = sum(kept) >= LEVELS * EXCHANGES_PER_LEVEL - misses
    return kept, finished and played_all and enough and misses < MAX_MISSES


async def end_session(
    session: AsyncSession,
    *,
    user: User,
    session_id: uuid.UUID,
    passed: list[int],
    perfect: int,
    excellent: int,
    good: int,
    misses: int,
    best_streak: int,
    finished: bool,
) -> dict[str, Any]:
    played = (
        await session.execute(
            select(CabinSession)
            .where(CabinSession.id == session_id, CabinSession.user_id == user.id)
            .with_for_update()
        )
    ).scalar_one_or_none()
    if played is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Séance inconnue.")
    if played.ended_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Cette séance est déjà terminée.")

    now = datetime.now(timezone.utc)
    elapsed = (now - played.started_at).total_seconds()
    kept, done = _plausible(passed, finished, misses, elapsed)
    precision = precision_of(perfect, excellent, good, misses)
    pay, finale = await _pay(session)
    bobines = bobines_for(kept, precision, done, pay, finale)

    prev_best = await session.scalar(
        select(func.max(CabinSession.bobines)).where(
            CabinSession.user_id == user.id, CabinSession.ended_at.is_not(None)
        )
    )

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
            motif=ShardLedgerMotif.CABINE.value,
            ref_id=str(played.id),
        )

    played.passed = kept
    played.perfect = perfect
    played.excellent = excellent
    played.good = good
    played.misses = misses
    played.best_streak = min(best_streak, perfect + excellent + good)
    played.finished = done
    played.bobines = bobines
    played.ended_at = now
    await session.flush()
    with_machine = await session.scalar(
        select(func.count(CabinSession.id)).where(
            CabinSession.user_id == user.id,
            CabinSession.machine == played.machine,
            CabinSession.ended_at.is_not(None),
        )
    )
    result = {
        "finished": done,
        "level": level_reached(kept),
        "precision": math.floor(precision * 100 + 0.5),
        "best_streak": played.best_streak,
        "bobines": bobines,
        "shards_balance": shards_balance,
        # The first session is not a record: there was nothing to beat
        "is_record": prev_best is not None and bobines > int(prev_best),
        "machine_sessions": int(with_machine or 0),
    }
    await session.commit()
    return result
