"""Inventory, Collection Score / Completion Stats, and Atomic Card Recycling routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_current_user_optional
from app.db.session import get_db
from app.models.user import User
from app.schemas import (
    BulkRecycleCardsRequest,
    BulkRecycleCardsResponse,
    CollectionStatsOut,
    CraftCardRequest,
    CraftCardResponse,
    CraftStatusOut,
    RecycleCardResponse,
    ShortMetaOut,
    UserCardOut,
)
from app.services.inventory_service import (
    compute_collection_stats,
    craft_card_atomic,
    get_catalog_short_detail,
    get_craft_status,
    get_user_card_detail,
    list_user_inventory,
    mark_card_watched_atomic,
    recycle_card_atomic,
    recycle_cards_bulk_atomic,
    search_active_catalog,
)

from app.services.trade_locks import release_my_expired_trades

router = APIRouter(prefix="/api", tags=["inventory"])
FRESH = [Depends(release_my_expired_trades)]


@router.get("/inventory", response_model=list[UserCardOut], dependencies=FRESH)
async def get_inventory(
    video_id: str | None = None,
    theme: str | None = None,
    rarity: str | None = None,
    holo_variant: str | None = None,
    early_pull_only: bool = False,
    lost_media_only: bool = False,
    duplicates_only: bool = False,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[UserCardOut]:
    return await list_user_inventory(
        db,
        user.id,
        video_id=video_id,
        theme=theme,
        rarity=rarity,
        holo_variant=holo_variant,
        early_pull_only=early_pull_only,
        lost_media_only=lost_media_only,
        duplicates_only=duplicates_only,
        limit=limit,
        offset=offset,
    )


@router.get("/inventory/stats", response_model=CollectionStatsOut)
async def get_inventory_stats(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CollectionStatsOut:
    return await compute_collection_stats(db, user.id)


@router.get("/cards/craft/status", response_model=CraftStatusOut)
async def read_craft_status(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CraftStatusOut:
    return await get_craft_status(db, user=user)


@router.post("/cards/craft", response_model=CraftCardResponse)
async def craft_card(
    payload: CraftCardRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CraftCardResponse:
    return await craft_card_atomic(
        db,
        user_id=user.id,
        film_id=payload.film_id,
        video_id=payload.video_id,
    )


@router.post("/cards/recycle/bulk", response_model=BulkRecycleCardsResponse, dependencies=FRESH)
async def recycle_cards_bulk(
    payload: BulkRecycleCardsRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> BulkRecycleCardsResponse:
    return await recycle_cards_bulk_atomic(
        db, user_id=user.id, card_ids=payload.card_ids
    )


@router.post("/cards/{card_id}/recycle", response_model=RecycleCardResponse, dependencies=FRESH)
async def recycle_card(
    card_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RecycleCardResponse:
    return await recycle_card_atomic(db, user_id=user.id, card_id=card_id)


@router.get("/cards/{card_id}", response_model=UserCardOut)
async def get_card(
    card_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserCardOut:
    return await get_user_card_detail(db, user_id=user.id, card_id=card_id)


@router.post("/cards/{card_id}/watch")
async def watch_card(
    card_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await mark_card_watched_atomic(db, user_id=user.id, card_id=card_id)


@router.get("/catalog", response_model=list[ShortMetaOut])
async def search_catalog(
    q: str | None = None,
    theme: str | None = None,
    rarity: str | None = None,
    include_lost_media: bool = False,
    limit: int = Query(default=40, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
) -> list[ShortMetaOut]:
    return await search_active_catalog(
        db,
        q=q,
        theme=theme,
        rarity=rarity,
        include_lost_media=include_lost_media,
        limit=limit,
        offset=offset,
    )


@router.get("/catalog/shorts/{video_id}", response_model=ShortMetaOut)
@router.get("/catalog/{video_id}", response_model=ShortMetaOut)
async def get_catalog_short(
    video_id: str,
    user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> ShortMetaOut:
    return await get_catalog_short_detail(
        db, video_id=video_id, user_id=user.id if user else None
    )
