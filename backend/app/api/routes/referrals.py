"""Referral routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, require_non_guest
from app.db.session import get_db
from app.models.user import User
from app.schemas import ApplyReferralRequest, ReferralStatusOut
from app.services.referral_service import attach_referral_code, get_referral_status

router = APIRouter(prefix="/api/referrals", tags=["referrals"])


@router.get("/me", response_model=ReferralStatusOut)
async def my_referrals(
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> ReferralStatusOut:
    return await get_referral_status(db, user)


@router.post("/apply", response_model=ReferralStatusOut)
async def apply_referral(
    payload: ApplyReferralRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ReferralStatusOut:
    await attach_referral_code(db, user, payload.referral_code)
    await db.commit()
    await db.refresh(user)
    return await get_referral_status(db, user)
