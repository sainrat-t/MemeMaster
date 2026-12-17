"""Native mobile push token registry & FCM HTTP v1 dispatcher (Phases 3 & 4).

Uses `pyjwt` (RS256) + `httpx` to authenticate directly against Google OAuth2 and send
Firebase Cloud Messaging HTTP v1 notifications to Android & iOS (via Firebase APNs bridge),
without requiring the heavy `firebase-admin` gRPC dependency.
When `FCM_SERVICE_ACCOUNT_JSON` is empty (local dev / playtest web), queued notifications
are cleanly marked `sent` in dry-run mode.
"""

from __future__ import annotations

import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any

import httpx
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.social import DevicePushToken, PushNotification
from app.models.user import User

_GOOGLE_TOKEN_URI = "https://oauth2.googleapis.com/token"
_FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging"

# Process-local OAuth2 access token cache: (project_id, access_token, expires_epoch)
_cached_fcm_oauth: tuple[str, str, float] | None = None


def reset_fcm_oauth_cache() -> None:
    global _cached_fcm_oauth
    _cached_fcm_oauth = None


async def register_device_push_token(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    platform: str,
    token: str,
    app_version: str | None = None,
    now: datetime | None = None,
) -> DevicePushToken:
    ref_now = now or datetime.now(timezone.utc)
    clean_platform = platform.strip().lower()
    if clean_platform not in ("ios", "android"):
        raise ValueError("Plateforme mobile invalide (attendu: 'ios' ou 'android').")
    clean_token = token.strip()
    if len(clean_token) < 12 or len(clean_token) > 512:
        raise ValueError("Jeton push mobile invalide.")

    existing = (
        await session.execute(
            select(DevicePushToken).where(DevicePushToken.token == clean_token)
        )
    ).scalar_one_or_none()

    if existing is not None:
        existing.user_id = user_id
        existing.platform = clean_platform
        existing.app_version = app_version
        existing.is_active = True
        existing.last_seen_at = ref_now
        return existing

    row = DevicePushToken(
        user_id=user_id,
        platform=clean_platform,
        token=clean_token,
        app_version=app_version,
        is_active=True,
        last_seen_at=ref_now,
    )
    session.add(row)
    return row


async def deactivate_device_push_token(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    token: str | None = None,
) -> int:
    stmt = select(DevicePushToken).where(
        DevicePushToken.user_id == user_id,
        DevicePushToken.is_active.is_(True),
    )
    if token:
        stmt = stmt.where(DevicePushToken.token == token.strip())
    rows = (await session.execute(stmt)).scalars().all()
    for r in rows:
        r.is_active = False
    return len(rows)


def _parse_fcm_service_account() -> dict[str, Any] | None:
    settings = get_settings()
    raw = (settings.FCM_SERVICE_ACCOUNT_JSON or "").strip()
    if not raw:
        return None
    data = json.loads(raw)
    if not isinstance(data, dict):
        return None
    if not data.get("client_email") or not data.get("private_key"):
        return None
    return data


async def _get_fcm_access_token(
    client: httpx.AsyncClient,
    service_account: dict[str, Any],
    project_id: str,
) -> str:
    global _cached_fcm_oauth
    now_ts = time.time()
    if _cached_fcm_oauth is not None:
        cached_proj, cached_tok, exp_ts = _cached_fcm_oauth
        if cached_proj == project_id and now_ts < exp_ts - 60:
            return cached_tok

    token_uri = str(service_account.get("token_uri") or _GOOGLE_TOKEN_URI)
    iat = int(now_ts)
    assertion = jwt.encode(
        {
            "iss": service_account["client_email"],
            "scope": _FCM_SCOPE,
            "aud": token_uri,
            "iat": iat,
            "exp": iat + 3600,
        },
        service_account["private_key"],
        algorithm="RS256",
    )
    resp = await client.post(
        token_uri,
        data={
            "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
            "assertion": assertion,
        },
    )
    resp.raise_for_status()
    payload = resp.json()
    access_token = str(payload["access_token"])
    expires_in = float(payload.get("expires_in", 3600))
    _cached_fcm_oauth = (project_id, access_token, now_ts + expires_in)
    return access_token


def _is_fcm_unregistered_response(resp: httpx.Response) -> bool:
    if resp.status_code == 404:
        return True
    try:
        data = resp.json()
        details = (data.get("error") or {}).get("details") or []
        for d in details:
            if isinstance(d, dict) and d.get("errorCode") == "UNREGISTERED":
                return True
    except Exception:
        pass
    return False


async def dispatch_due_push_notifications(
    session: AsyncSession,
    *,
    now: datetime | None = None,
    limit: int = 100,
    http_transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any]:
    """Dispatches queued `PushNotification` rows whose `scheduled_for <= now`."""
    ref_now = now or datetime.now(timezone.utc)
    if ref_now.tzinfo is None:
        ref_now = ref_now.replace(tzinfo=timezone.utc)

    due_rows = (
        await session.execute(
            select(PushNotification)
            .where(
                PushNotification.status == "queued",
                PushNotification.scheduled_for <= ref_now,
            )
            .order_by(PushNotification.scheduled_for.asc())
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
    ).scalars().all()

    if not due_rows:
        return {
            "processed": 0,
            "fcm_sent": 0,
            "fcm_failed": 0,
            "tokens_deactivated": 0,
            "fcm_configured": _parse_fcm_service_account() is not None,
        }

    user_ids = list({p.user_id for p in due_rows})
    users = (
        await session.execute(select(User).where(User.id.in_(user_ids)))
    ).scalars().all()
    push_allowed_by_uid: dict[uuid.UUID, bool] = {}
    for u in users:
        prefs = u.preferences_json or {}
        enabled = prefs.get("notifications_enabled")
        if enabled is None:
            enabled = prefs.get("push_enabled", True)
        push_allowed_by_uid[u.id] = bool(enabled)

    tokens = (
        await session.execute(
            select(DevicePushToken).where(
                DevicePushToken.user_id.in_(user_ids),
                DevicePushToken.is_active.is_(True),
            )
        )
    ).scalars().all()
    tokens_by_uid: dict[uuid.UUID, list[DevicePushToken]] = {}
    for tok in tokens:
        tokens_by_uid.setdefault(tok.user_id, []).append(tok)

    service_account = _parse_fcm_service_account()
    settings = get_settings()
    project_id = (
        settings.FCM_PROJECT_ID.strip()
        or (str(service_account.get("project_id") or "").strip() if service_account else "")
    )

    fcm_sent = 0
    fcm_failed = 0
    tokens_deactivated = 0

    if service_account and project_id and tokens:
        fcm_url = f"https://fcm.googleapis.com/v1/projects/{project_id}/messages:send"
        async with httpx.AsyncClient(timeout=15.0, transport=http_transport) as client:
            bearer = await _get_fcm_access_token(client, service_account, project_id)
            headers = {
                "Authorization": f"Bearer {bearer}",
                "Content-Type": "application/json",
            }
            for push in due_rows:
                if not push_allowed_by_uid.get(push.user_id, True):
                    continue
                for dev in tokens_by_uid.get(push.user_id, []):
                    if not dev.is_active:
                        continue
                    msg_payload = {
                        "message": {
                            "token": dev.token,
                            "notification": {
                                "title": push.title,
                                "body": push.body,
                            },
                            "data": {
                                "url": push.target_url or "/",
                                "kind": push.kind or "tape_report",
                            },
                            "android": {
                                "priority": "HIGH",
                                "notification": {"sound": "default"},
                            },
                            "apns": {
                                "payload": {"aps": {"sound": "default"}},
                            },
                        }
                    }
                    try:
                        resp = await client.post(fcm_url, headers=headers, json=msg_payload)
                        if 200 <= resp.status_code < 300:
                            fcm_sent += 1
                        else:
                            fcm_failed += 1
                            if _is_fcm_unregistered_response(resp):
                                dev.is_active = False
                                tokens_deactivated += 1
                    except httpx.HTTPError:
                        fcm_failed += 1

    for push in due_rows:
        push.status = "sent"
        push.sent_at = ref_now

    return {
        "processed": len(due_rows),
        "fcm_sent": fcm_sent,
        "fcm_failed": fcm_failed,
        "tokens_deactivated": tokens_deactivated,
        "fcm_configured": bool(service_account and project_id),
    }
