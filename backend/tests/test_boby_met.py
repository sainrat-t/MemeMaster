"""Boby explains each place once per account: the list only grows, whatever the device sends."""

from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_boby_met_only_grows(client) -> None:
    r = (await client.post("/api/auth/guest")).json()
    h = {"Authorization": f"Bearer {r['access_token']}"}

    async def patch(body: dict):
        return await client.patch("/api/auth/me/preferences", headers=h, json=body)

    assert (await patch({"fast_mode": True})).json()["boby_met"] == []
    assert (await patch({"boby_met": ["videoclub"]})).json()["boby_met"] == ["videoclub"]
    # A second device that knows nothing of the first does not erase it
    assert (await patch({"boby_met": ["cineclub"]})).json()["boby_met"] == ["cineclub", "videoclub"]
    assert (await patch({"boby_met": []})).json()["boby_met"] == ["cineclub", "videoclub"]
    assert (await patch({"boby_met": ["ailleurs"]})).status_code == 422

    me = (await client.get("/api/auth/me", headers=h)).json()
    assert me["preferences"]["boby_met"] == ["cineclub", "videoclub"]
    assert me["preferences"]["fast_mode"] is True
