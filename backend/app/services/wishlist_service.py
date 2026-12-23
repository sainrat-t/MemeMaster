"""The films a player is looking for (M§12): a short list, shown on their FloydBook profile."""

from __future__ import annotations

import uuid
from collections.abc import Iterable

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.catalog import ShortCatalog
from app.models.social import WishlistEntry
from app.models.user import User
from app.schemas import ShortMetaOut
from app.services.card_presenter import serialize_short
from app.services.tape_report_service import get_copies_left_map

WISHES_MAX = 4  # Also SOUHAITS_MAX in the app (components/echange/pieces.tsx)


async def get_wishes(session: AsyncSession, user_id: uuid.UUID, *, limit: int | None = None) -> list[ShortMetaOut]:
    rows = (
        await session.execute(
            select(ShortCatalog)
            .join(WishlistEntry, WishlistEntry.video_id == ShortCatalog.video_id)
            .where(WishlistEntry.user_id == user_id)
            .order_by(WishlistEntry.created_at.desc())
            .limit(limit)
        )
    ).scalars().all()
    copies = await get_copies_left_map(session, (s.video_id for s in rows))
    return [serialize_short(s, copies_left=copies.get(s.video_id, 0)) for s in rows]


async def add_wish(session: AsyncSession, user_id: uuid.UUID, video_id: str) -> None:
    # The player's row is locked: two taps at once cannot go over the limit
    await session.execute(select(User.id).where(User.id == user_id).with_for_update())
    if await session.get(WishlistEntry, (user_id, video_id)) is not None:
        return
    count = await session.scalar(select(func.count()).select_from(WishlistEntry).where(WishlistEntry.user_id == user_id))
    if (count or 0) >= WISHES_MAX:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{WISHES_MAX} souhaits au maximum. Retires-en un pour en ajouter un autre.",
        )
    session.add(WishlistEntry(user_id=user_id, video_id=video_id))
    await session.commit()


async def fulfil_wishes(session: AsyncSession, user_id: uuid.UUID, video_ids: Iterable[str]) -> None:
    """The player has just obtained these films: they leave the list. Call it wherever a tape joins a Vidéothèque.

    Only the arrival counts, so a player may still wish for another copy of a film they own.
    The caller commits.
    """
    await session.execute(
        delete(WishlistEntry).where(WishlistEntry.user_id == user_id, WishlistEntry.video_id.in_(set(video_ids)))
    )
