"""Unit & route tests for Phases 3 & 4 Mobile Capacitor architecture:
- HTTPS YouTube IFrame relay (`/embed/trailer/{youtube_key}`) + input sanitization
- iOS Universal Links (`/.well-known/apple-app-site-association`) & Android App Links (`/.well-known/assetlinks.json`)
- Mobile CORS (`capacitor://localhost` & `https://localhost`)
- FCM HTTP v1 RS256 push delivery & automatic `UNREGISTERED` device token deactivation
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.main import app as fastapi_app
from app.models.social import DevicePushToken, PushNotification
from app.models.user import User
from app.services.push_delivery_service import (
    dispatch_due_push_notifications,
    reset_fcm_oauth_cache,
)


def _generate_test_rsa_private_key_pem() -> str:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")


@pytest.mark.asyncio
async def test_trailer_https_relay_and_well_known_deep_links_and_mobile_cors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "MOBILE_APPLE_TEAM_ID", "ABCDE12345")
    monkeypatch.setattr(settings, "MOBILE_IOS_BUNDLE_ID", "fr.studiolamarck.filmarena")
    monkeypatch.setattr(settings, "MOBILE_ANDROID_PACKAGE_NAME", "fr.studiolamarck.filmarena")
    monkeypatch.setattr(
        settings,
        "MOBILE_ANDROID_SHA256_FINGERPRINTS",
        "11:22:33:44:55:66, AA:BB:CC:DD:EE:FF",
    )

    transport = ASGITransport(app=fastapi_app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        # 1. Valid YouTube trailer key -> HTML5 relay with strict-origin-when-cross-origin & postMessage bridge
        r_ok = await ac.get("/embed/trailer/dQw4w9WgXcQ")
        assert r_ok.status_code == 200
        assert "text/html" in r_ok.headers["content-type"]
        assert r_ok.headers["referrer-policy"] == "strict-origin-when-cross-origin"
        assert "filmarena-yt-relay" in r_ok.text
        assert '"dQw4w9WgXcQ"' in r_ok.text

        # Invalid / XSS YouTube keys rejected with 400
        r_bad = await ac.get("/embed/trailer/bad$key!")
        assert r_bad.status_code == 400
        r_short = await ac.get("/embed/trailer/abc")
        assert r_short.status_code == 400

        # 2. Apple Universal Links AASA
        r_aasa = await ac.get("/.well-known/apple-app-site-association")
        assert r_aasa.status_code == 200
        aasa = r_aasa.json()
        detail = aasa["applinks"]["details"][0]
        assert detail["appID"] == "ABCDE12345.fr.studiolamarck.filmarena"
        assert "/cinema/rejoindre/*" in detail["paths"]
        assert "/@*" in detail["paths"]
        assert "/tape-report*" in detail["paths"]

        # 3. Android App Links assetlinks.json
        r_al = await ac.get("/.well-known/assetlinks.json")
        assert r_al.status_code == 200
        al = r_al.json()
        assert al[0]["target"]["package_name"] == "fr.studiolamarck.filmarena"
        assert al[0]["target"]["sha256_cert_fingerprints"] == [
            "11:22:33:44:55:66",
            "AA:BB:CC:DD:EE:FF",
        ]

        # 4. Mobile Capacitor CORS origins (`capacitor://localhost` for iOS & `https://localhost` for Android)
        for origin in ("capacitor://localhost", "https://localhost"):
            r_cors = await ac.options(
                "/api/health",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert r_cors.headers.get("access-control-allow-origin") == origin


@pytest.mark.asyncio
async def test_fcm_http_v1_push_dispatch_and_unregistered_token_cleanup(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    reset_fcm_oauth_cache()
    pem = _generate_test_rsa_private_key_pem()
    sa_json = json.dumps(
        {
            "type": "service_account",
            "project_id": "filmarena-mobile-test",
            "client_email": "firebase-adminsdk@filmarena-mobile-test.iam.gserviceaccount.com",
            "private_key": pem,
            "token_uri": "https://oauth2.googleapis.com/token",
        }
    )
    settings = get_settings()
    monkeypatch.setattr(settings, "FCM_PROJECT_ID", "filmarena-mobile-test")
    monkeypatch.setattr(settings, "FCM_SERVICE_ACCOUNT_JSON", sa_json)

    now = datetime(2026, 12, 16, 15, 5, tzinfo=timezone.utc)
    uid = uuid.uuid4()
    user = User(id=uid, username="leo_cine", is_guest=False, preferences_json={"push_enabled": True})
    push = PushNotification(
        id=uuid.uuid4(),
        user_id=uid,
        kind="tape_report",
        title="filmarena — Tape Report",
        body="Score : 8 420 (×3,5) · Top 10 %",
        target_url="/tape-report/2026-W50",
        status="queued",
        scheduled_for=now - timedelta(minutes=2),
    )
    tok_valid = DevicePushToken(
        id=uuid.uuid4(),
        user_id=uid,
        platform="ios",
        token="valid_apns_fcm_token_123456",
        is_active=True,
        last_seen_at=now,
    )
    tok_stale = DevicePushToken(
        id=uuid.uuid4(),
        user_id=uid,
        platform="android",
        token="stale_android_fcm_token_999999",
        is_active=True,
        last_seen_at=now,
    )

    res_due = MagicMock()
    res_due.scalars.return_value.all.return_value = [push]
    res_users = MagicMock()
    res_users.scalars.return_value.all.return_value = [user]
    res_tokens = MagicMock()
    res_tokens.scalars.return_value.all.return_value = [tok_valid, tok_stale]

    mock_session = MagicMock()
    mock_session.execute = AsyncMock(side_effect=[res_due, res_users, res_tokens])

    captured_fcm_messages: list[dict] = []

    def handler(request: httpx.Request) -> httpx.Response:
        if str(request.url) == "https://oauth2.googleapis.com/token":
            body_str = request.content.decode("utf-8")
            assert "jwt-bearer" in body_str
            return httpx.Response(
                200,
                json={"access_token": "ya29.mock_fcm_access_token", "expires_in": 3600},
            )
        if str(request.url) == "https://fcm.googleapis.com/v1/projects/filmarena-mobile-test/messages:send":
            assert request.headers.get("authorization") == "Bearer ya29.mock_fcm_access_token"
            payload = json.loads(request.content.decode("utf-8"))
            captured_fcm_messages.append(payload)
            if payload["message"]["token"] == "stale_android_fcm_token_999999":
                return httpx.Response(
                    404,
                    json={
                        "error": {
                            "code": 404,
                            "status": "NOT_FOUND",
                            "details": [{"errorCode": "UNREGISTERED"}],
                        }
                    },
                )
            return httpx.Response(200, json={"name": "projects/filmarena-mobile-test/messages/1"})
        return httpx.Response(500)

    out = await dispatch_due_push_notifications(
        mock_session,
        now=now,
        http_transport=httpx.MockTransport(handler),
    )
    reset_fcm_oauth_cache()

    assert out["fcm_configured"] is True
    assert out["processed"] == 1
    assert out["fcm_sent"] == 1
    assert out["fcm_failed"] == 1
    assert out["tokens_deactivated"] == 1
    assert tok_valid.is_active is True
    assert tok_stale.is_active is False
    assert push.status == "sent"
    assert push.sent_at == now
    assert captured_fcm_messages[0]["message"]["data"]["url"] == "/tape-report/2026-W50"
