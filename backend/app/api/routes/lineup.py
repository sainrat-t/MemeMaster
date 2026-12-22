"""Player-facing Top 5 Lineup routes (EPIC-04 E4-S2 & E4-S3).

Routes:
  - GET  /api/lineup/draft            : Read `Mon prochain Top 5` (5 fixed rooms 1..5, static preview only)
  - PUT  /api/lineup/draft            : Save `Mon prochain Top 5` (rejects duplicates & ARCHIVED)
  - GET  /api/lineup/current          : Read BOTH `in_theaters` (`Mon Top 5 en salle`) & `next_draft`
  - GET  /api/lineup/combos           : Static rulebook of the 10 combos (M§8 — never suggestions)
  - GET  /api/lineup/weeks/{week_key}/alignment : Post-17h01 `% d'alignement` (hidden before fog lift)
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.constants import DEFAULT_GAME_CONFIGS
from app.core.game_config import get_all_game_configs
from app.db.session import get_db
from app.models.user import User
from app.services.lineup_service import (
    get_current_lineups_state,
    get_draft_lineup,
    get_week_alignment_stats,
    put_draft_lineup,
)
from app.services.trade_locks import release_my_expired_trades

router = APIRouter(prefix="/api/lineup", tags=["lineup"])


class DraftSlotIn(BaseModel):
    room_number: int = Field(ge=1, le=5)
    user_card_id: uuid.UUID | None = None


class PutDraftLineupRequest(BaseModel):
    week_key: str | None = Field(default=None, max_length=16)
    slots: list[DraftSlotIn] = Field(default_factory=list, max_length=5)


@router.get("/draft")
async def read_draft_lineup(
    week_key: str | None = Query(default=None, max_length=16),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_draft_lineup(db, user=user, week_key=week_key)


@router.put("/draft", dependencies=[Depends(release_my_expired_trades)])
async def update_draft_lineup(
    payload: PutDraftLineupRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await put_draft_lineup(
        db,
        user=user,
        slots_payload=[s.model_dump() for s in payload.slots],
        week_key=payload.week_key,
    )


@router.get("/current")
async def read_current_lineups(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_current_lineups_state(db, user=user)


@router.get("/combos")
async def read_combo_rulebook(
    db: AsyncSession = Depends(get_db),
) -> dict:
    configs = await get_all_game_configs(db)
    combos_cfg = configs.get("combos") or DEFAULT_GAME_CONFIGS["combos"]
    items = combos_cfg.get("items") or {}
    return {
        "max_surcharges_per_combo": int(combos_cfg.get("max_surcharges_per_combo", 2)),
        "max_combos_per_family": int(combos_cfg.get("max_combos_per_family", 1)),
        "combos": [
            {"code": code, **meta}
            for code, meta in items.items()
        ],
    }


@router.get("/weeks/{week_key}/alignment")
async def read_week_alignment(
    week_key: str,
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await get_week_alignment_stats(db, week_key=week_key)
