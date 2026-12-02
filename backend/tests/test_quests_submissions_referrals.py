"""Quests, Community Short Submissions & Referral Anti-Abuse tests."""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import QuestFrequency, ShortStatus
from app.models.catalog import ShortCatalog
from app.models.game import Quest, UserQuest
from app.models.user import User
from app.services.quest_service import claim_quest_reward, list_user_quests, period_key_for_frequency


@pytest.mark.asyncio
async def test_daily_quests_progress_and_atomic_claim(client: AsyncClient) -> None:
    g = await client.post("/api/auth/guest")
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}

    # Open 2 tutorial boosters -> completes daily_open_2_boosters (reward: 50 Shards)
    for _ in range(2):
        r = await client.post("/api/boosters/open", headers=headers)
        assert r.status_code == 200

    quests_resp = await client.get("/api/quests", headers=headers)
    assert quests_resp.status_code == 200
    payload = quests_resp.json()
    q_map = {q["code"]: q for q in payload["quests"]}
    assert q_map["daily_open_2_boosters"]["completed"] is True
    assert q_map["daily_open_2_boosters"]["claimed"] is False
    assert payload["daily_bonus"] == {
        "claimed": 0,
        "target": 3,
        "reward_shards": 50,
        "granted": False,
    }

    # Claim reward (Manifeste §10.2: 50 Shards per daily quest, bonus_shards=0 on 1st claim)
    claim = await client.post("/api/quests/daily_open_2_boosters/claim", headers=headers)
    assert claim.status_code == 200
    assert claim.json()["reward_shards"] == 50
    assert claim.json()["bonus_shards"] == 0

    # Double claim must fail with 409
    double_claim = await client.post("/api/quests/daily_open_2_boosters/claim", headers=headers)
    assert double_claim.status_code == 409


@pytest.mark.asyncio
async def test_daily_quest_set_bonus_sequential_and_reset(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    g = await client.post("/api/auth/guest")
    user_id = g.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}

    now = datetime.now(timezone.utc)
    today_pkey = period_key_for_frequency(QuestFrequency.DAILY.value, now)

    async with session_factory() as db:
        daily_quests = (
            await db.execute(
                select(Quest).where(
                    Quest.is_active.is_(True),
                    Quest.frequency == QuestFrequency.DAILY.value,
                )
            )
        ).scalars().all()
        assert len(daily_quests) == 3
        for q in daily_quests:
            db.add(
                UserQuest(
                    user_id=user_id,
                    quest_id=q.id,
                    period_key=today_pkey,
                    progress=q.target,
                    target=q.target,
                )
            )
        await db.commit()
        codes = [q.code for q in daily_quests]

    # 1st CLAIM -> bonus_shards = 0
    c1 = await client.post(f"/api/quests/{codes[0]}/claim", headers=headers)
    assert c1.status_code == 200
    assert c1.json()["reward_shards"] == 50
    assert c1.json()["bonus_shards"] == 0
    assert c1.json()["new_shards_balance"] == 50

    # 2nd CLAIM -> bonus_shards = 0
    c2 = await client.post(f"/api/quests/{codes[1]}/claim", headers=headers)
    assert c2.status_code == 200
    assert c2.json()["reward_shards"] == 50
    assert c2.json()["bonus_shards"] == 0
    assert c2.json()["new_shards_balance"] == 100

    # Check GET /api/quests before 3rd claim
    q_mid = await client.get("/api/quests", headers=headers)
    assert q_mid.status_code == 200
    assert q_mid.json()["daily_bonus"] == {
        "claimed": 2,
        "target": 3,
        "reward_shards": 50,
        "granted": False,
    }

    # 3rd CLAIM -> bonus_shards = 50, total = 3*50 + 50 = 200
    c3 = await client.post(f"/api/quests/{codes[2]}/claim", headers=headers)
    assert c3.status_code == 200
    assert c3.json()["reward_shards"] == 50
    assert c3.json()["bonus_shards"] == 50
    assert c3.json()["new_shards_balance"] == 200

    # Check GET /api/quests after 3rd claim
    q_done = await client.get("/api/quests", headers=headers)
    assert q_done.status_code == 200
    assert q_done.json()["daily_bonus"] == {
        "claimed": 3,
        "target": 3,
        "reward_shards": 50,
        "granted": True,
    }

    # 4th call (re-claim) -> 409 Conflict, no extra shards
    c4 = await client.post(f"/api/quests/{codes[2]}/claim", headers=headers)
    assert c4.status_code == 409

    async with session_factory() as db:
        u = await db.get(User, user_id)
        assert u is not None
        assert u.shards_balance == 200

        # After daily reset (tomorrow), counter restarts at 0 and granted=False
        tomorrow = now + timedelta(days=1)
        res_tomorrow = await list_user_quests(db, u.id, now=tomorrow)
        assert res_tomorrow.daily_bonus.claimed == 0
        assert res_tomorrow.daily_bonus.target == 3
        assert res_tomorrow.daily_bonus.reward_shards == 50
        assert res_tomorrow.daily_bonus.granted is False


@pytest.mark.asyncio
async def test_daily_quest_set_bonus_concurrent_claims_grant_only_once(
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    now = datetime.now(timezone.utc)
    today_pkey = period_key_for_frequency(QuestFrequency.DAILY.value, now)

    async with session_factory() as db:
        u = User(is_guest=True, shards_balance=0)
        db.add(u)
        await db.flush()
        daily_quests = (
            await db.execute(
                select(Quest).where(
                    Quest.is_active.is_(True),
                    Quest.frequency == QuestFrequency.DAILY.value,
                )
            )
        ).scalars().all()
        assert len(daily_quests) == 3
        for q in daily_quests:
            db.add(
                UserQuest(
                    user_id=u.id,
                    quest_id=q.id,
                    period_key=today_pkey,
                    progress=q.target,
                    target=q.target,
                )
            )
        await db.commit()
        uid = u.id
        codes = [q.code for q in daily_quests]

    async def _claim(code: str) -> int:
        async with session_factory() as sess:
            res = await claim_quest_reward(sess, uid, code, now=now)
            return res.bonus_shards

    bonuses = await asyncio.gather(*[_claim(c) for c in codes])
    assert sorted(bonuses) == [0, 0, 50]

    async with session_factory() as verify_db:
        u_after = await verify_db.get(User, uid)
        assert u_after is not None
        # 3 * 50 + 50 bonus = 200 Spools total
        assert u_after.shards_balance == 200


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
