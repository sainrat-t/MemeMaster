"""Bobines (`shard_ledger`) recording service (PLAN_FRONT §6 validated 06/12/2026)."""

from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.film import ShardLedger


def record_shard_movement(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    delta: int,
    balance_after: int,
    motif: str,
    ref_id: str | None = None,
) -> ShardLedger:
    """Append an immutable movement entry to `shard_ledger` inside the caller's transaction."""
    entry = ShardLedger(
        user_id=user_id,
        delta=int(delta),
        balance_after=int(balance_after),
        motif=str(motif),
        ref_id=str(ref_id) if ref_id is not None else None,
    )
    session.add(entry)
    return entry
