"""Authentication routes: Guest Mode, OAuth2 Google/Discord + Upgrade, Dual Cookies/Bearer Refresh."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_current_user_optional, require_non_guest
from app.core.config import get_settings
from app.core.constants import ShardLedgerMotif
from app.core.game_config import get_game_config
from app.core.security import (
    REFRESH_COOKIE_NAME,
    clear_auth_cookies,
    set_auth_cookies,
)
from app.db.session import get_db
from app.models.user import User
from app.schemas import (
    AuthTokenResponse,
    EmailLoginRequest,
    EmailRegisterRequest,
    GuestAuthRequest,
    OAuthCallbackRequest,
    RefreshRequest,
    UserPreferencesIn,
    UserPreferencesOut,
    UsernameUpdateRequest,
    UserProfileOut,
)
from app.services.ledger_service import record_shard_movement
from app.services.auth_service import (
    build_oauth_authorize_url,
    complete_oauth_login_or_upgrade,
    create_guest_session,
    login_with_email,
    mark_tutorial_completed,
    register_or_upgrade_with_email,
    revoke_refresh_token,
    rotate_refresh_token,
    set_username,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.get("/providers")
async def list_auth_providers() -> dict[str, bool]:
    """Expose which login providers are configured in this environment."""
    s = get_settings()
    return {
        "email": True,
        "google": bool((s.GOOGLE_CLIENT_ID or "").strip()),
        "discord": bool((s.DISCORD_CLIENT_ID or "").strip()),
    }


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
async def register_with_email_route(
    payload: EmailRegisterRequest,
    response: Response,
    current_user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new account or promote the current guest session with email + password."""
    user, access, refresh, expires_in = await register_or_upgrade_with_email(
        db,
        email=payload.email,
        password=payload.password,
        username=payload.username,
        current_user=current_user,
        referral_code=payload.referral_code,
        device_info=payload.device_info,
    )
    set_auth_cookies(response, access, refresh)
    return AuthTokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in=expires_in,
        user=UserProfileOut.model_validate(user),
    )


@router.post("/login", response_model=AuthTokenResponse)
async def login_with_email_route(
    payload: EmailLoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    """Sign in with email + password (sets HttpOnly cookies + returns tokens)."""
    user, access, refresh, expires_in = await login_with_email(
        db,
        email=payload.email,
        password=payload.password,
        device_info=payload.device_info,
    )
    set_auth_cookies(response, access, refresh)
    return AuthTokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in=expires_in,
        user=UserProfileOut.model_validate(user),
    )


@router.post("/guest", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
async def start_guest_session(
    response: Response,
    payload: GuestAuthRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    req = payload or GuestAuthRequest()
    user, access, refresh, expires_in = await create_guest_session(
        db, referral_code=req.referral_code, device_info=req.device_info
    )
    set_auth_cookies(response, access, refresh)
    return AuthTokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in=expires_in,
        user=UserProfileOut.model_validate(user),
    )


@router.post("/refresh", response_model=AuthTokenResponse)
async def refresh_session(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    raw_token = (payload.refresh_token if payload else None) or request.cookies.get(
        REFRESH_COOKIE_NAME
    )
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing refresh token (JSON body or HttpOnly cookie).",
        )
    user, access, new_refresh, expires_in = await rotate_refresh_token(
        db,
        raw_refresh_token=raw_token,
        device_info=payload.device_info if payload else None,
    )
    set_auth_cookies(response, access, new_refresh)
    return AuthTokenResponse(
        access_token=access,
        refresh_token=new_refresh,
        expires_in=expires_in,
        user=UserProfileOut.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> None:
    raw_token = (payload.refresh_token if payload else None) or request.cookies.get(
        REFRESH_COOKIE_NAME
    )
    await revoke_refresh_token(db, raw_token)
    clear_auth_cookies(response)


@router.get("/oauth/{provider}/authorize")
async def oauth_authorize(
    provider: str,
    redirect_uri: str | None = None,
    code_challenge: str | None = None,
) -> dict[str, str]:
    return build_oauth_authorize_url(
        provider=provider, redirect_uri=redirect_uri, code_challenge=code_challenge
    )


@router.post("/oauth/{provider}/callback", response_model=AuthTokenResponse)
async def oauth_callback(
    provider: str,
    payload: OAuthCallbackRequest,
    response: Response,
    current_user: User | None = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db),
) -> AuthTokenResponse:
    user, access, refresh, expires_in = await complete_oauth_login_or_upgrade(
        db,
        provider=provider,
        current_user=current_user,
        code=payload.code,
        redirect_uri=payload.redirect_uri,
        mock_provider_user_id=payload.mock_provider_user_id,
        mock_email=payload.mock_email,
        device_info=payload.device_info,
    )
    set_auth_cookies(response, access, refresh)
    return AuthTokenResponse(
        access_token=access,
        refresh_token=refresh,
        expires_in=expires_in,
        user=UserProfileOut.model_validate(user),
    )


@router.get("/me", response_model=UserProfileOut)
async def get_me(user: User = Depends(get_current_user)) -> UserProfileOut:
    return UserProfileOut.model_validate(user)


@router.patch("/me/username", response_model=UserProfileOut)
async def claim_username(
    payload: UsernameUpdateRequest,
    user: User = Depends(require_non_guest),
    db: AsyncSession = Depends(get_db),
) -> UserProfileOut:
    updated = await set_username(db, user, payload.username)
    return UserProfileOut.model_validate(updated)


@router.post("/tutorial/complete", response_model=UserProfileOut)
async def complete_tutorial(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserProfileOut:
    updated = await mark_tutorial_completed(db, user.id)
    return UserProfileOut.model_validate(updated)


@router.get("/username-available")
async def username_available(
    username: str = Query(min_length=3, max_length=24),
    db: AsyncSession = Depends(get_db),
) -> dict:
    cleaned = username.strip()
    if not cleaned.replace("_", "").isalnum():
        return {"available": False, "reason": "Letters, numbers, and underscores only."}
    existing = (
        await db.execute(select(User.id).where(func.lower(User.username) == cleaned.lower()))
    ).scalar_one_or_none()
    return {"available": existing is None, "reason": None if existing is None else "Already taken."}


@router.post("/daily-login")
async def claim_daily_login(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Manifeste §10.2 login streak: +50 Shards/day, +200 bonus on Day 7."""
    now = datetime.now(timezone.utc)
    today = now.date()
    eco = await get_game_config(db, "economy")
    daily_shards = int(eco.get("login_streak_daily_shards", 50))
    day7_bonus = int(eco.get("login_streak_day7_bonus_shards", 200))

    locked = (
        await db.execute(select(User).where(User.id == user.id).with_for_update())
    ).scalar_one()

    if locked.last_login_date == today:
        return {
            "streak": locked.login_streak,
            "reward_shards": 0,
            "already_claimed": True,
            "shards_balance": locked.shards_balance,
        }

    if locked.last_login_date == today - timedelta(days=1):
        locked.login_streak += 1
    else:
        locked.login_streak = 1

    reward = daily_shards + (day7_bonus if locked.login_streak % 7 == 0 else 0)
    locked.shards_balance += reward
    locked.last_login_date = today
    locked.last_seen_at = now
    if reward > 0:
        record_shard_movement(
            db,
            user_id=locked.id,
            delta=reward,
            balance_after=locked.shards_balance,
            motif=ShardLedgerMotif.QUETE.value,
            ref_id=f"daily_login:{today.isoformat()}",
        )
    await db.commit()
    return {
        "streak": locked.login_streak,
        "reward_shards": reward,
        "already_claimed": False,
        "shards_balance": locked.shards_balance,
    }


@router.patch("/me/preferences", response_model=UserPreferencesOut)
async def update_my_preferences(
    payload: UserPreferencesIn,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserPreferencesOut:
    from app.services.tape_report_service import resolve_user_zoneinfo

    current = dict(user.preferences_json or {})
    updates = payload.model_dump(exclude_none=True)
    if "timezone" in updates and updates["timezone"]:
        tz_clean = resolve_user_zoneinfo(updates["timezone"]).key
        updates["timezone"] = tz_clean
        user.timezone = tz_clean
    if "boby_met" in updates:
        updates["boby_met"] = sorted({*(current.get("boby_met") or []), *updates["boby_met"]})
    merged = {
        "fast_mode": False,
        "reduced_motion": False,
        "sound_enabled": True,
        "notifications_enabled": True,
        "timezone": user.timezone,
        **current,
        **updates,
    }
    user.preferences_json = merged
    await db.commit()
    return UserPreferencesOut(**merged)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_account(
    response: Response,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await db.delete(user)
    await db.commit()
    clear_auth_cookies(response)
