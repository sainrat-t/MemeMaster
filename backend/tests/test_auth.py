"""Tests for Self-Hosted Auth: Guest Mode, Dual Bearer+Cookie Transport, Refresh Rotation & OAuth2 Upgrade."""

from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_guest_auth_dual_transport_and_refresh_rotation(client: AsyncClient) -> None:
    # 1. Start guest session (zero friction + 5 tutorial boosters)
    resp = await client.post("/api/auth/guest", json={"device_info": "iOS-Safari"})
    assert resp.status_code == 201
    data = resp.json()
    assert data["user"]["is_guest"] is True
    assert data["user"]["bonus_boosters"] == 5
    assert data["user"]["booster_charges"] == 0
    assert data["access_token"]
    assert data["refresh_token"]
    assert "mm_access_token" in resp.cookies
    assert "mm_refresh_token" in resp.cookies

    # 2. Authenticate via HttpOnly Cookie (Web/PWA mode)
    me_cookie = await client.get("/api/auth/me")
    assert me_cookie.status_code == 200
    assert me_cookie.json()["id"] == data["user"]["id"]

    # 3. Authenticate via Authorization: Bearer header (Mobile mode, clearing cookies)
    client.cookies.clear()
    bearer_headers = {"Authorization": f"Bearer {data['access_token']}"}
    me_bearer = await client.get("/api/auth/me", headers=bearer_headers)
    assert me_bearer.status_code == 200
    assert me_bearer.json()["id"] == data["user"]["id"]

    # 4. Refresh token rotation (old refresh token becomes invalid after single use)
    old_refresh = data["refresh_token"]
    ref_resp = await client.post("/api/auth/refresh", json={"refresh_token": old_refresh})
    assert ref_resp.status_code == 200
    new_refresh = ref_resp.json()["refresh_token"]
    assert new_refresh != old_refresh

    # Reusing rotated token must fail with 401
    replay_resp = await client.post("/api/auth/refresh", json={"refresh_token": old_refresh})
    assert replay_resp.status_code == 401


@pytest.mark.asyncio
async def test_guest_upgrade_to_oauth_preserves_inventory_and_unlocks_username(
    client: AsyncClient,
) -> None:
    # Guest starts and opens 2 tutorial boosters (10 cards pulled)
    guest_resp = await client.post("/api/auth/guest")
    assert guest_resp.status_code == 201
    guest_id = guest_resp.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {guest_resp.json()['access_token']}"}

    for _ in range(2):
        open_resp = await client.post("/api/boosters/open", headers=headers)
        assert open_resp.status_code == 200
        assert len(open_resp.json()["cards"]) == 5

    # Guest cannot claim @username before linking OAuth
    blocked_u = await client.patch(
        "/api/auth/me/username", json={"username": "MemeKing99"}, headers=headers
    )
    assert blocked_u.status_code == 403

    # Upgrade Guest in-place via OAuth2 Google callback
    oauth_resp = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": "google-sub-12345", "mock_email": "king@example.com"},
        headers=headers,
    )
    assert oauth_resp.status_code == 200
    upgraded = oauth_resp.json()
    assert upgraded["user"]["id"] == guest_id
    assert upgraded["user"]["is_guest"] is False
    # 5 - 2 ouverts, plus le pack d'un succès si le tirage est beau
    assert upgraded["user"]["bonus_boosters"] >= 3

    new_headers = {"Authorization": f"Bearer {upgraded['access_token']}"}
    inv_resp = await client.get("/api/inventory", headers=new_headers)
    assert inv_resp.status_code == 200
    assert len(inv_resp.json()) == 10  # ZERO inventory loss!

    # Now user can claim a public @username
    u_resp = await client.patch(
        "/api/auth/me/username", json={"username": "MemeKing99"}, headers=new_headers
    )
    assert u_resp.status_code == 200
    assert u_resp.json()["username"] == "MemeKing99"
