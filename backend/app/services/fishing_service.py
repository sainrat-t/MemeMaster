"""Fishing (M§22.9). The app plays the mini-game; the server owns the rod, the worms, the exceptional fish
of each cast, the size, the records and the Bobines paid for every catch (`fishing_prices`)."""

from __future__ import annotations

import random
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import ShardLedgerMotif
from app.core.game_config import get_game_config
from app.models.fishing import FishingCast, FishingPlayer
from app.models.user import User
from app.services.ledger_service import record_shard_movement
from app.services.release_status import paris_today

FLOOR_METERS = 20
FLOORS_PER_RARITY = 2
FLOORS = 7 * FLOORS_PER_RARITY

# Rareté (0 à 6) et tailles (cm) : aussi dans `app/src/components/peche/poissons.ts`, change les deux ensemble.
SPECIES: dict[str, tuple[int, int, int]] = {
    "sardine": (0, 12, 24),
    "gobie": (0, 6, 14),
    "maquereau": (0, 25, 45),
    "rouget": (1, 18, 38),
    "daurade": (1, 28, 62),
    "clown": (1, 7, 13),
    "coffre": (2, 18, 42),
    "rascasse": (2, 20, 48),
    "globe": (2, 15, 40),
    "murene": (3, 70, 150),
    "espadon": (3, 160, 320),
    "lune": (4, 120, 280),
    "citron": (4, 180, 340),
    "regalec": (5, 350, 800),
    "baudroie": (5, 40, 120),
    "coelacanthe": (6, 140, 200),
    "thon_or": (4, 200, 330),
    "fantome": (5, 260, 420),
    "megalodon": (6, 1000, 1600),
}
# Absents de la plupart des parties : la chance qu'ils soient là, tirée à chaque lancer
EXCEPTIONAL: dict[str, float] = {"thon_or": 1 / 4, "fantome": 1 / 5, "megalodon": 1 / 6}
HISTORY = 60


async def _daily_baits(session: AsyncSession) -> int:
    return int((await get_game_config(session, "fishing"))["daily_baits"])


async def _player(session: AsyncSession, user: User, daily: int) -> FishingPlayer | None:
    """The player's row, locked, with today's worms. Worms won elsewhere are kept."""
    row = (
        await session.execute(select(FishingPlayer).where(FishingPlayer.user_id == user.id).with_for_update())
    ).scalar_one_or_none()
    today = paris_today()
    if row and row.refilled_on < today:
        row.baits = max(row.baits, daily)
        row.refilled_on = today
    return row


async def _state(session: AsyncSession, user: User, row: FishingPlayer | None, daily: int) -> dict[str, Any]:
    catches = await session.execute(
        select(FishingCast.species, func.count(), func.max(FishingCast.size_cm))
        .where(FishingCast.user_id == user.id, FishingCast.species.is_not(None))
        .group_by(FishingCast.species)
    )
    best_depth = await session.scalar(select(func.max(FishingCast.depth)).where(FishingCast.user_id == user.id))
    return {
        "has_rod": row is not None,
        "baits": row.baits if row else 0,
        "daily_baits": daily,
        "best_depth": best_depth or 0,
        "catches": [{"species": s, "count": n, "best_cm": cm} for s, n, cm in catches],
        "prices": await get_game_config(session, "fishing_prices"),
    }


async def read_catches(session: AsyncSession, *, user: User, species: str | None) -> list[dict[str, Any]]:
    """The latest catches, newest first, each marked if it was a first or a record on the day."""
    before = func.max(FishingCast.size_cm).over(
        partition_by=FishingCast.species, order_by=FishingCast.ended_at, rows=(None, -1)
    )
    c = (
        select(FishingCast, before.label("before"))
        .where(FishingCast.user_id == user.id, FishingCast.species.is_not(None))
        .subquery()
    )
    query = select(c).order_by(c.c.ended_at.desc()).limit(HISTORY)
    if species:
        query = query.where(c.c.species == species)
    return [
        {
            "species": r.species,
            "size_cm": r.size_cm,
            "depth": r.depth,
            "bobines": r.bobines,
            "caught_at": r.ended_at.isoformat(),
            "is_first": r.before is None,
            "is_record": r.before is not None and r.size_cm > r.before,
        }
        for r in await session.execute(query)
    ]


async def read_fishing(session: AsyncSession, *, user: User) -> dict[str, Any]:
    daily = await _daily_baits(session)
    state = await _state(session, user, await _player(session, user, daily), daily)
    await session.commit()
    return state


async def take_rod(session: AsyncSession, *, user: User) -> dict[str, Any]:
    """Joseph gives his rod once, with the worms of the day. Asking again changes nothing."""
    daily = await _daily_baits(session)
    await session.execute(
        insert(FishingPlayer)
        .values(user_id=user.id, baits=daily, refilled_on=paris_today())
        .on_conflict_do_nothing()
    )
    state = await _state(session, user, await _player(session, user, daily), daily)
    await session.commit()
    return state


async def cast_line(session: AsyncSession, *, user: User) -> dict[str, Any]:
    row = await _player(session, user, await _daily_baits(session))
    if row is None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Joseph ne t'a pas encore donné sa canne.")
    if row.baits < 1:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Plus de ver avant demain.")
    row.baits -= 1
    rares = [s for s, chance in EXCEPTIONAL.items() if random.random() < chance]
    cast = FishingCast(id=uuid.uuid4(), user_id=user.id, rares=rares)
    session.add(cast)
    await session.commit()
    return {"cast_id": str(cast.id), "baits": row.baits, "rares": rares}


async def end_cast(
    session: AsyncSession, *, user: User, cast_id: uuid.UUID, species: str | None, depth: int
) -> dict[str, Any]:
    cast = (
        await session.execute(
            select(FishingCast).where(FishingCast.id == cast_id, FishingCast.user_id == user.id).with_for_update()
        )
    ).scalar_one_or_none()
    if cast is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Lancer inconnu.")
    if cast.ended_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Ce lancer est déjà terminé.")
    result: dict[str, Any] = {
        "species": species, "size_cm": None, "is_first": False, "is_record": False, "bobines": 0,
        "shards_balance": user.shards_balance,
    }
    if species is not None:
        if species not in SPECIES:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Poisson inconnu.")
        rarity, small, big = SPECIES[species]
        # Un poisson s'égare parfois un étage au-dessus des siens, jamais plus
        if depth < (rarity * FLOORS_PER_RARITY - 1) * FLOOR_METERS:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Ce poisson vit plus bas.")
        if species in EXCEPTIONAL and species not in (cast.rares or []):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Ce poisson n'était pas là.")
        best = await session.scalar(
            select(func.max(FishingCast.size_cm)).where(
                FishingCast.user_id == user.id, FishingCast.species == species
            )
        )
        # Souvent moyen, rarement géant
        size = round(small + (big - small) * random.betavariate(2, 3))
        bobines = int((await get_game_config(session, "fishing_prices"))[species])
        locked = (
            await session.execute(
                select(User).where(User.id == user.id).with_for_update().execution_options(populate_existing=True)
            )
        ).scalar_one()
        locked.shards_balance += bobines
        record_shard_movement(
            session,
            user_id=locked.id,
            delta=bobines,
            balance_after=locked.shards_balance,
            motif=ShardLedgerMotif.PECHE.value,
            ref_id=str(cast.id),
        )
        cast.species, cast.size_cm, cast.bobines = species, size, bobines
        result |= {
            "size_cm": size, "is_first": best is None, "is_record": best is not None and size > best,
            "bobines": bobines, "shards_balance": locked.shards_balance,
        }
    cast.depth = depth
    cast.ended_at = datetime.now(timezone.utc)
    await session.commit()
    return result
