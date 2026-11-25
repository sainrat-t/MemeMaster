"""Quests, Community Short Submissions & Referral Anti-Abuse tests."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import ShortStatus
from app.models.catalog import ShortCatalog
from app.models.user import User


@pytest.mark.asyncio
async def test_daily_quests_progress_and_atomic_claim(client: AsyncClient) -> None:
    g = await client.post("/api/auth/guest")
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}

    # Open 2 tutorial boosters -> completes daily_open_2_boosters (reward: 75 Shards)
    for _ in range(2):
        r = await client.post("/api/boosters/open", headers=headers)
        assert r.status_code == 200

    quests_resp = await client.get("/api/quests", headers=headers)
    assert quests_resp.status_code == 200
    q_map = {q["code"]: q for q in quests_resp.json()}
    assert q_map["daily_open_2_boosters"]["completed"] is True
    assert q_map["daily_open_2_boosters"]["claimed"] is False

    # Claim reward (Manifeste §10.2: 50 Shards per daily quest)
    claim = await client.post("/api/quests/daily_open_2_boosters/claim", headers=headers)
    assert claim.status_code == 200
    assert claim.json()["reward_shards"] == 50

    # Double claim must fail with 409
    double_claim = await client.post("/api/quests/daily_open_2_boosters/claim", headers=headers)
    assert double_claim.status_code == 409


@pytest.mark.asyncio
async def test_community_submission_rate_limit_and_admin_approval_reward(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    # OAuth user
    auth = await client.post(
        "/api/auth/oauth/discord/callback",
        json={"mock_provider_user_id": "disc-scout-1", "mock_email": "scout@example.com"},
    )
    user_id = auth.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
    initial_boosters = auth.json()["user"]["bonus_boosters"]
    initial_shards = auth.json()["user"]["shards_balance"]

    # Submit 3 valid Shorts (hits 3/day cap)
    vids = ["SUBVID00001", "SUBVID00002", "SUBVID00003"]
    for vid in vids:
        resp = await client.post(
            "/api/submissions",
            json={"url": f"https://www.youtube.com/shorts/{vid}"},
            headers=headers,
        )
        assert resp.status_code == 201
        assert resp.json()["video_id"] == vid

    # 4th submission on same day must be rate-limited (429)
    rate_limited = await client.post(
        "/api/submissions",
        json={"url": "https://www.youtube.com/shorts/SUBVID00004"},
        headers=headers,
    )
    assert rate_limited.status_code == 429

    # Simulate pipeline ingesting SUBVID00001 as pending_review
    async with session_factory() as db:
        db.add(
            ShortCatalog(
                video_id="SUBVID00001",
                channel_id=None,
                channel_title="Scouted Creator",
                raw_title="Amazing Original Short #shorts",
                clean_title="Amazing Original Short",
                theme="irl",
                status=ShortStatus.PENDING_REVIEW.value,
                current_rarity="rare",
                view_count=3_500_000,
                like_count=220_000,
                comment_count=1_800,
                engagement_rate=0.0628,
                duration_sec=32,
                published_at=datetime.now(timezone.utc) - timedelta(days=20),
                ai_quality_score=8.9,
            )
        )
        await db.commit()

    # Admin approves SUBVID00001 -> discoverer receives +1 Booster + 100 Shards + validated_scout (+1 Booster + 100 Shards)
    rev = await client.post(
        "/api/admin/curation/shorts/SUBVID00001/review",
        headers=admin_headers,
        json={"decision": "approve"},
    )
    assert rev.status_code == 200
    assert rev.json()["status"] == "active"

    async with session_factory() as db:
        scout = await db.get(User, user_id)
        assert scout is not None
        # +1 submission reward +1 validated_scout achievement = +2 boosters, +200 shards
        assert scout.bonus_boosters == initial_boosters + 2
        assert scout.shards_balance == initial_shards + 200


@pytest.mark.asyncio
async def test_referral_anti_abuse_requires_tutorial_and_oauth(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    # Referrer must be an OAuth account
    ref_auth = await client.post(
        "/api/auth/oauth/google/callback",
        json={"mock_provider_user_id": "referrer-001"},
    )
    referrer_id = ref_auth.json()["user"]["id"]
    ref_code = ref_auth.json()["user"]["referral_code"]
    referrer_initial_boosters = ref_auth.json()["user"]["bonus_boosters"]

    # Referee arrives as guest using referral code
    guest = await client.post("/api/auth/guest", json={"referral_code": ref_code})
    assert guest.status_code == 201
    referee_id = guest.json()["user"]["id"]
    referee_headers = {"Authorization": f"Bearer {guest.json()['access_token']}"}
    referee_initial_boosters = guest.json()["user"]["bonus_boosters"]

    # Completing tutorial while STILL a guest MUST NOT trigger referral reward
    tut = await client.post("/api/auth/tutorial/complete", headers=referee_headers)
    assert tut.status_code == 200
    assert tut.json()["tutorial_completed"] is True

    async with session_factory() as db:
        r_before = await db.get(User, referrer_id)
        assert r_before is not None
        assert r_before.bonus_boosters == referrer_initial_boosters

    # Now referee upgrades via Discord OAuth -> reward triggers atomically (+2 referrer, +1 referee)!
    up = await client.post(
        "/api/auth/oauth/discord/callback",
        json={"mock_provider_user_id": "referee-discord-001"},
        headers=referee_headers,
    )
    assert up.status_code == 200
    assert up.json()["user"]["bonus_boosters"] == referee_initial_boosters + 1

    async with session_factory() as db:
        r_after = await db.get(User, referrer_id)
        f_after = await db.get(User, referee_id)
        assert r_after is not None and f_after is not None
        assert r_after.bonus_boosters == referrer_initial_boosters + 2
        assert f_after.bonus_boosters == referee_initial_boosters + 1
