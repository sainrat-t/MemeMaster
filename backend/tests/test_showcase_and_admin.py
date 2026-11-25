"""Public Showcase (/@username JSON + PNG 9:16 Story & 16:9 OG) and Admin Supervision tests."""

from __future__ import annotations

from io import BytesIO

import pytest
from httpx import AsyncClient
from PIL import Image


@pytest.mark.asyncio
async def test_public_showcase_json_and_png_exports(client: AsyncClient) -> None:
    auth = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": "showcase-trainer-1"},
    )
    headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}

    # Claim username & open a booster to get 5 cards
    u_resp = await client.patch(
        "/api/auth/me/username", json={"username": "PixelTrainer"}, headers=headers
    )
    assert u_resp.status_code == 200

    pack = await client.post("/api/boosters/open", headers=headers)
    assert pack.status_code == 200
    card_ids = [c["id"] for c in pack.json()["cards"][:4]]

    # Configure showcase with 4 cards
    put_resp = await client.put(
        "/api/showcase", json={"card_ids": card_ids}, headers=headers
    )
    assert put_resp.status_code == 200
    assert len(put_resp.json()["cards"]) == 4

    # Public JSON endpoint /@PixelTrainer (no auth required)
    pub_json = await client.get("/@PixelTrainer")
    assert pub_json.status_code == 200
    assert pub_json.json()["username"] == "PixelTrainer"
    assert len(pub_json.json()["cards"]) == 4

    # Export 16:9 OpenGraph PNG (1200x630)
    og_resp = await client.get("/@PixelTrainer/export.png?format=og")
    assert og_resp.status_code == 200
    assert og_resp.headers["content-type"] == "image/png"
    og_img = Image.open(BytesIO(og_resp.content))
    assert og_img.size == (1200, 630)

    # Export 9:16 Story PNG (1080x1920)
    story_resp = await client.get("/@PixelTrainer/export.png?format=story")
    assert story_resp.status_code == 200
    story_img = Image.open(BytesIO(story_resp.content))
    assert story_img.size == (1080, 1920)


@pytest.mark.asyncio
async def test_admin_auth_guard_and_live_game_config(
    client: AsyncClient,
    admin_headers: dict[str, str],
) -> None:
    # Unauthenticated request rejected
    unauth = await client.get("/api/admin/config")
    assert unauth.status_code == 401

    # Regular user rejected with 403
    g = await client.post("/api/auth/guest")
    g_headers = {"Authorization": f"Bearer {g.json()['access_token']}"}
    forbidden = await client.get("/api/admin/config", headers=g_headers)
    assert forbidden.status_code == 403

    # Admin token succeeds and can hot-update rarity_thresholds
    cfg = await client.get("/api/admin/config", headers=admin_headers)
    assert cfg.status_code == 200
    assert "booster_probabilities" in cfg.json()

    new_thresholds = {
        "common": 0,
        "uncommon": 600_000,
        "rare": 2_500_000,
        "super_rare": 9_000_000,
        "ultra_rare": 30_000_000,
        "legendary": 80_000_000,
    }
    upd = await client.put(
        "/api/admin/config/rarity_thresholds",
        headers=admin_headers,
        json={"value_json": new_thresholds, "description": "Calibrated Phase 0 thresholds"},
    )
    assert upd.status_code == 200
    assert upd.json()["value_json"]["legendary"] == 80_000_000


@pytest.mark.asyncio
async def test_admin_curation_workflow_shorts_channels_and_submissions(
    client: AsyncClient,
    admin_headers: dict[str, str],
) -> None:
    # 1. Create a curated channel and list channels with counts
    ch_resp = await client.post(
        "/api/admin/curation/channels",
        headers=admin_headers,
        json={
            "channel_id": "UCCURATE00000000000001",
            "title": "Curated Test Creator",
            "default_theme": "science",
            "status": "candidate",
            "notes": "Phase 0 candidate",
        },
    )
    assert ch_resp.status_code == 201
    assert ch_resp.json()["uploads_playlist_id"] == "UUCURATE00000000000001"

    ch_list = await client.get(
        "/api/admin/curation/channels?q=Curated%20Test", headers=admin_headers
    )
    assert ch_list.status_code == 200
    assert len(ch_list.json()) == 1

    # 2. Manually add two Shorts to pending_review
    s1 = await client.post(
        "/api/admin/curation/shorts",
        headers=admin_headers,
        json={
            "url_or_id": "https://www.youtube.com/shorts/AbCdEfGhIj1",
            "clean_title": "Liquid Nitrogen Rocket",
            "channel_title": "@LabHero",
            "theme": "science",
            "tag": "#satisfying",
            "status": "pending_review",
            "view_count": 3_200_000,
            "like_count": 290_000,
            "duration_sec": 38,
            "ai_quality_score": 8.9,
        },
    )
    assert s1.status_code == 201
    assert s1.json()["video_id"] == "AbCdEfGhIj1"
    assert s1.json()["status"] == "pending_review"

    s2 = await client.post(
        "/api/admin/curation/shorts",
        headers=admin_headers,
        json={
            "url_or_id": "ZyXwVuTsRq2",
            "clean_title": "Top 10 Reposted Clips",
            "channel_title": "@ClipDump",
            "theme": "humor",
            "status": "pending_review",
            "view_count": 200_000,
            "like_count": 8_000,
            "duration_sec": 45,
            "ai_quality_score": 3.5,
        },
    )
    assert s2.status_code == 201

    # 3. Check curation stats
    stats = await client.get("/api/admin/curation/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["shorts_by_status"]["pending_review"] >= 2

    # 4. Review single short with edited metadata
    rev = await client.post(
        "/api/admin/curation/shorts/AbCdEfGhIj1/review",
        headers=admin_headers,
        json={
            "decision": "approve",
            "clean_title": "Liquid Nitrogen Rocket (HD)",
            "theme": "science",
            "tag": "#plot_twist",
            "current_rarity": "epic",
        },
    )
    assert rev.status_code == 200
    assert rev.json()["status"] == "active"
    assert rev.json()["clean_title"] == "Liquid Nitrogen Rocket (HD)"
    assert rev.json()["tag"] == "#plot_twist"
    assert rev.json()["current_rarity"] == "epic"

    # 5. Batch reject second short
    batch = await client.post(
        "/api/admin/curation/shorts/batch-review",
        headers=admin_headers,
        json={
            "video_ids": ["ZyXwVuTsRq2"],
            "decision": "reject",
            "rejection_reason": "compilation",
        },
    )
    assert batch.status_code == 200
    assert batch.json()["updated_count"] == 1

    # 6. Community submission -> admin approval grants Discoverer rewards
    auth = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": "scout-user-curation-1"},
    )
    user_headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
    sub_create = await client.post(
        "/api/submissions",
        headers=user_headers,
        json={"url": "https://www.youtube.com/shorts/MnOpQrStUv3"},
    )
    assert sub_create.status_code == 201
    sub_id = sub_create.json()["id"]

    subs_admin = await client.get("/api/admin/curation/submissions", headers=admin_headers)
    assert subs_admin.status_code == 200
    assert any(row["id"] == sub_id for row in subs_admin.json())

    sub_rev = await client.post(
        f"/api/admin/curation/submissions/{sub_id}/review",
        headers=admin_headers,
        json={
            "decision": "approve",
            "clean_title": "Scout Gem Short",
            "channel_title": "@OriginalScout",
            "theme": "animals",
            "tag": "#wholesome",
        },
    )
    assert sub_rev.status_code == 200
    assert sub_rev.json()["status"] == "approved"
    assert sub_rev.json()["reward_granted"] is True


@pytest.mark.asyncio
async def test_admin_staging_and_batch_release_with_notifications(
    client: AsyncClient,
    admin_headers: dict[str, str],
) -> None:
    # Create a user so we can verify broadcast notification on batch publish
    user_auth = await client.post("/api/auth/guest")
    user_headers = {"Authorization": f"Bearer {user_auth.json()['access_token']}"}

    # 1. Create a draft release batch
    batch_resp = await client.post(
        "/api/admin/curation/batches",
        headers=admin_headers,
        json={
            "name": "Drop #1 — Science & Gaming",
            "description": "Première vague thématique test",
            "theme_focus": "science",
            "notify_users": True,
            "notification_title": "Nouvelles cassettes Science !",
            "notification_body": "2 nouvelles cassettes Science viennent d'arriver dans les boosters !",
        },
    )
    assert batch_resp.status_code == 201
    batch_id = batch_resp.json()["id"]
    assert batch_resp.json()["status"] == "draft"

    # 2. Add two Shorts and stage them into ready_to_publish (NOT yet active in app!)
    for idx, vid in enumerate(["StAgE000001", "StAgE000002"], start=1):
        created = await client.post(
            "/api/admin/curation/shorts",
            headers=admin_headers,
            json={
                "url_or_id": vid,
                "clean_title": f"Staged Science Drop #{idx}",
                "channel_title": "@ScienceLab",
                "theme": "science",
                "tag": "#satisfying",
                "status": "pending_review",
            },
        )
        assert created.status_code == 201

    # Stage first Short directly into the draft batch
    rev1 = await client.post(
        "/api/admin/curation/shorts/StAgE000001/review",
        headers=admin_headers,
        json={"decision": "stage", "release_batch_id": batch_id},
    )
    assert rev1.status_code == 200
    assert rev1.json()["status"] == "ready_to_publish"

    # Stage second Short unassigned, then pull all unassigned ready Shorts into batch
    rev2 = await client.post(
        "/api/admin/curation/shorts/StAgE000002/review",
        headers=admin_headers,
        json={"decision": "stage"},
    )
    assert rev2.status_code == 200
    assert rev2.json()["status"] == "ready_to_publish"

    assign_resp = await client.post(
        f"/api/admin/curation/batches/{batch_id}/shorts",
        headers=admin_headers,
        json={"add_all_unassigned_ready": True},
    )
    assert assign_resp.status_code == 200
    assert assign_resp.json()["ready_shorts_count"] == 2

    # Verify stats clearly separate ready_to_publish from active
    stats = await client.get("/api/admin/curation/stats", headers=admin_headers)
    assert stats.status_code == 200
    assert stats.json()["shorts_by_status"]["ready_to_publish"] == 2
    assert stats.json()["batches_by_status"]["draft"] >= 1

    # 3. Publish the batch atomically -> moves both Shorts to active + notifies users
    pub = await client.post(
        f"/api/admin/curation/batches/{batch_id}/publish",
        headers=admin_headers,
        json={},
    )
    assert pub.status_code == 200
    assert pub.json()["status"] == "published"
    assert pub.json()["published_count"] == 2
    assert pub.json()["notified_users_count"] >= 1

    # Verify both Shorts are now active
    active_list = await client.get(
        f"/api/admin/curation/shorts?status=active&release_batch_id={batch_id}",
        headers=admin_headers,
    )
    assert active_list.status_code == 200
    assert len(active_list.json()) == 2

    # Verify user received the drop notification
    notifs = await client.get("/api/notifications", headers=user_headers)
    assert notifs.status_code == 200
    assert any(n["title"] == "Nouvelles cassettes Science !" for n in notifs.json())
