"""Self-hosted Authentication service: Guest Mode + OAuth2 Google/Discord upgrade + Rotating Refresh Tokens."""

from __future__ import annotations

import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import OAuthProvider
from app.core.game_config import get_game_config
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
from app.models.user import OAuthAccount, RefreshToken, User
from app.services.referral_service import attach_referral_code, try_settle_referral_reward

OAUTH_ENDPOINTS: dict[str, dict[str, str]] = {
    OAuthProvider.GOOGLE.value: {
        "authorize_url": "https://accounts.google.com/o/oauth2/v2/auth",
        "token_url": "https://oauth2.googleapis.com/token",
        "userinfo_url": "https://openidconnect.googleapis.com/v1/userinfo",
        "scope": "openid email profile",
    },
    OAuthProvider.DISCORD.value: {
        "authorize_url": "https://discord.com/api/oauth2/authorize",
        "token_url": "https://discord.com/api/oauth2/token",
        "userinfo_url": "https://discord.com/api/users/@me",
        "scope": "identify email",
    },
}


async def issue_token_pair(
    session: AsyncSession,
    user: User,
    device_info: str | None = None,
) -> tuple[str, str, int]:
    settings = get_settings()
    access_token = create_access_token(user.id, user.role, user.is_guest)
    raw_refresh = generate_refresh_token()
    expires_at = datetime.now(timezone.utc) + timedelta(
        days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS
    )
    session.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            device_info=device_info[:255] if device_info else None,
            expires_at=expires_at,
        )
    )
    await session.flush()
    return access_token, raw_refresh, settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60


async def create_guest_session(
    session: AsyncSession,
    referral_code: str | None = None,
    device_info: str | None = None,
) -> tuple[User, str, str, int]:
    eco = await get_game_config(session, "economy")
    tutorial_boosters = int(eco.get("tutorial_free_boosters", 5))
    user = User(
        is_guest=True,
        shards_balance=0,
        booster_charges=0,
        bonus_boosters=tutorial_boosters,
        tutorial_completed=False,
    )
    session.add(user)
    await session.flush()

    if referral_code:
        await attach_referral_code(session, user, referral_code)

    access, refresh, expires_in = await issue_token_pair(
        session, user, device_info=device_info
    )
    await session.commit()
    await session.refresh(user)
    return user, access, refresh, expires_in


async def rotate_refresh_token(
    session: AsyncSession,
    raw_refresh_token: str,
    device_info: str | None = None,
) -> tuple[User, str, str, int]:
    token_hash = hash_token(raw_refresh_token)
    res = await session.execute(
        select(RefreshToken)
        .where(RefreshToken.token_hash == token_hash)
        .with_for_update()
    )
    token_row = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if token_row is None or token_row.revoked_at is not None or token_row.expires_at <= now:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid, revoked, or expired refresh token.",
        )

    token_row.revoked_at = now
    user = await session.get(User, token_row.user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
        )

    access, new_refresh, expires_in = await issue_token_pair(
        session, user, device_info=device_info or token_row.device_info
    )
    await session.commit()
    return user, access, new_refresh, expires_in


async def revoke_refresh_token(session: AsyncSession, raw_refresh_token: str | None) -> None:
    if not raw_refresh_token:
        return
    token_hash = hash_token(raw_refresh_token)
    res = await session.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    )
    token_row = res.scalar_one_or_none()
    if token_row and token_row.revoked_at is None:
        token_row.revoked_at = datetime.now(timezone.utc)
        await session.commit()


def build_oauth_authorize_url(
    provider: str,
    redirect_uri: str | None = None,
    code_challenge: str | None = None,
) -> dict[str, str]:
    if provider not in OAUTH_ENDPOINTS:
        raise HTTPException(status_code=400, detail=f"Unsupported OAuth provider: {provider}")
    settings = get_settings()
    client_id = (
        settings.GOOGLE_CLIENT_ID
        if provider == OAuthProvider.GOOGLE.value
        else settings.DISCORD_CLIENT_ID
    )
    default_redirect = (
        settings.GOOGLE_REDIRECT_URI
        if provider == OAuthProvider.GOOGLE.value
        else settings.DISCORD_REDIRECT_URI
    )
    state = secrets.token_urlsafe(24)
    params = {
        "client_id": client_id or f"dev-mock-{provider}-client",
        "redirect_uri": redirect_uri or default_redirect,
        "response_type": "code",
        "scope": OAUTH_ENDPOINTS[provider]["scope"],
        "state": state,
    }
    if code_challenge:
        params["code_challenge"] = code_challenge
        params["code_challenge_method"] = "S256"

    url = f"{OAUTH_ENDPOINTS[provider]['authorize_url']}?{urlencode(params)}"
    return {"authorize_url": url, "state": state, "provider": provider}


async def _exchange_live_oauth_code(
    provider: str,
    code: str,
    redirect_uri: str | None,
) -> tuple[str, str | None]:
    settings = get_settings()
    ep = OAUTH_ENDPOINTS[provider]
    if provider == OAuthProvider.GOOGLE.value:
        client_id = settings.GOOGLE_CLIENT_ID
        client_secret = settings.GOOGLE_CLIENT_SECRET
        default_redirect = settings.GOOGLE_REDIRECT_URI
    else:
        client_id = settings.DISCORD_CLIENT_ID
        client_secret = settings.DISCORD_CLIENT_SECRET
        default_redirect = settings.DISCORD_REDIRECT_URI

    if not client_id or not client_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"OAuth2 provider '{provider}' credentials are not configured on this server.",
        )

    async with httpx.AsyncClient(timeout=15.0) as client:
        token_resp = await client.post(
            ep["token_url"],
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "code": code,
                "grant_type": "authorization_code",
                "redirect_uri": redirect_uri or default_redirect,
            },
            headers={"Accept": "application/json"},
        )
        if token_resp.status_code >= 400:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Failed to exchange OAuth2 authorization code.",
            )
        access_token = token_resp.json().get("access_token")
        if not access_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="OAuth2 provider did not return an access token.",
            )

        user_resp = await client.get(
            ep["userinfo_url"],
            headers={"Authorization": f"Bearer {access_token}"},
        )
        user_resp.raise_for_status()
        info = user_resp.json()
        provider_uid = str(info.get("sub") or info.get("id"))
        email = info.get("email")
        return provider_uid, email


async def complete_oauth_login_or_upgrade(
    session: AsyncSession,
    *,
    provider: str,
    current_user: User | None,
    code: str | None = None,
    redirect_uri: str | None = None,
    mock_provider_user_id: str | None = None,
    mock_email: str | None = None,
    device_info: str | None = None,
) -> tuple[User, str, str, int]:
    """
    Handles OAuth2 login and seamless Guest -> Permanent account upgrade:
    - If `current_user` is a Guest and the OAuth identity is new, promotes `current_user.id`
      in-place (`is_guest = False`) so ZERO cards/shards/progress are lost!
    - If the OAuth identity already exists, logs into that existing permanent user.
    - If no current_user and new OAuth identity, creates a new permanent user with 5 tutorial boosters.
    """
    if provider not in OAUTH_ENDPOINTS:
        raise HTTPException(status_code=400, detail=f"Unsupported OAuth provider: {provider}")

    settings = get_settings()
    if mock_provider_user_id:
        if settings.APP_ENV not in ("development", "test"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Mock OAuth login is disabled outside development/test environments.",
            )
        provider_uid = mock_provider_user_id
        email = mock_email
    elif code:
        provider_uid, email = await _exchange_live_oauth_code(provider, code, redirect_uri)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either OAuth 'code' or dev 'mock_provider_user_id' is required.",
        )

    existing_res = await session.execute(
        select(OAuthAccount).where(
            OAuthAccount.provider == provider,
            OAuthAccount.provider_user_id == provider_uid,
        )
    )
    existing_oauth = existing_res.scalar_one_or_none()

    if existing_oauth is not None:
        user = await session.get(User, existing_oauth.user_id)
        assert user is not None
    elif current_user is not None and current_user.is_guest:
        # Promote guest account IN-PLACE -> 0 inventory loss!
        u_res = await session.execute(
            select(User).where(User.id == current_user.id).with_for_update()
        )
        user = u_res.scalar_one()
        user.is_guest = False
        session.add(
            OAuthAccount(
                user_id=user.id,
                provider=provider,
                provider_user_id=provider_uid,
                email=email,
            )
        )
        await session.flush()
        await try_settle_referral_reward(session, user.id)
    elif current_user is not None and not current_user.is_guest:
        # Link second provider (e.g. Discord to an already Google-linked user)
        user = current_user
        session.add(
            OAuthAccount(
                user_id=user.id,
                provider=provider,
                provider_user_id=provider_uid,
                email=email,
            )
        )
        await session.flush()
    else:
        eco = await get_game_config(session, "economy")
        user = User(
            is_guest=False,
            shards_balance=0,
            booster_charges=0,
            bonus_boosters=int(eco.get("tutorial_free_boosters", 5)),
            tutorial_completed=False,
        )
        session.add(user)
        await session.flush()
        session.add(
            OAuthAccount(
                user_id=user.id,
                provider=provider,
                provider_user_id=provider_uid,
                email=email,
            )
        )
        await session.flush()

    access, refresh, expires_in = await issue_token_pair(
        session, user, device_info=device_info
    )
    await session.commit()
    await session.refresh(user)
    return user, access, refresh, expires_in


async def register_or_upgrade_with_email(
    session: AsyncSession,
    *,
    email: str,
    password: str,
    username: str | None = None,
    current_user: User | None = None,
    referral_code: str | None = None,
    device_info: str | None = None,
) -> tuple[User, str, str, int]:
    """Create a new email+password account OR promote an active guest session in-place.

    Guest promotion preserves 100% of cards, Bobines, boosters, tutorial progress & referral link.
    """
    norm_email = str(email or "").strip().lower()
    if not EMAIL_RE.match(norm_email) or len(norm_email) > 255:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Adresse email invalide.",
        )
    if len(password or "") < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Le mot de passe doit contenir au moins 8 caractères.",
        )

    existing_email = (
        await session.execute(select(User.id).where(func.lower(User.email) == norm_email))
    ).scalar_one_or_none()
    if existing_email is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Un compte existe déjà avec cet email. Connecte-toi.",
        )

    clean_username: str | None = None
    if username is not None and username.strip():
        clean_username = username.strip()
        if not re.match(r"^[a-zA-Z0-9_]{3,24}$", clean_username):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Le pseudo doit faire 3 à 24 caractères (lettres, chiffres, _).",
            )
        u_exists = (
            await session.execute(
                select(User.id).where(
                    func.lower(User.username) == clean_username.lower(),
                    User.id != (current_user.id if current_user else uuid.UUID(int=0)),
                )
            )
        ).scalar_one_or_none()
        if u_exists is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ce pseudo est déjà pris.",
            )

    pw_hash = hash_password(password)
    now = datetime.now(timezone.utc)

    if current_user is not None and current_user.is_guest and not current_user.email:
        locked = (
            await session.execute(select(User).where(User.id == current_user.id).with_for_update())
        ).scalar_one()
        locked.email = norm_email
        locked.password_hash = pw_hash
        locked.is_guest = False
        locked.last_seen_at = now
        if clean_username:
            locked.username = clean_username
        user = locked
        await session.flush()
        await try_settle_referral_reward(session, user.id)
    else:
        eco = await get_game_config(session, "economy")
        user = User(
            email=norm_email,
            password_hash=pw_hash,
            username=clean_username,
            is_guest=False,
            shards_balance=0,
            booster_charges=0,
            bonus_boosters=int(eco.get("tutorial_free_boosters", 5)),
            tutorial_completed=False,
            last_seen_at=now,
        )
        session.add(user)
        await session.flush()
        if referral_code:
            await attach_referral_code(session, user, referral_code)

    access, refresh, expires_in = await issue_token_pair(
        session, user, device_info=device_info
    )
    await session.commit()
    await session.refresh(user)
    return user, access, refresh, expires_in


async def login_with_email(
    session: AsyncSession,
    *,
    email: str,
    password: str,
    device_info: str | None = None,
) -> tuple[User, str, str, int]:
    """Authenticate an existing player with email + password."""
    norm_email = str(email or "").strip().lower()
    user = (
        await session.execute(select(User).where(func.lower(User.email) == norm_email))
    ).scalar_one_or_none()

    if user is None or not verify_password(password or "", user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email ou mot de passe incorrect.",
        )

    user.last_seen_at = datetime.now(timezone.utc)
    access, refresh, expires_in = await issue_token_pair(
        session, user, device_info=device_info
    )
    await session.commit()
    await session.refresh(user)
    return user, access, refresh, expires_in


async def set_username(session: AsyncSession, user: User, username: str) -> User:
    if user.is_guest:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Link a Google or Discord account before claiming a public @username.",
        )
    normalized = username.strip()
    existing = await session.execute(
        select(User).where(
            func.lower(User.username) == normalized.lower(),
            User.id != user.id,
        )
    )
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username is already taken.",
        )

    u_res = await session.execute(
        select(User).where(User.id == user.id).with_for_update()
    )
    locked_user = u_res.scalar_one()
    locked_user.username = normalized
    await session.commit()
    await session.refresh(locked_user)
    return locked_user


async def mark_tutorial_completed(session: AsyncSession, user_id: uuid.UUID) -> User:
    u_res = await session.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = u_res.scalar_one()
    if not user.tutorial_completed:
        user.tutorial_completed = True
        await session.flush()
        await try_settle_referral_reward(session, user.id)
        await session.commit()
        await session.refresh(user)
    return user
