"""
Comprehensive tests for MANIFESTE_GAME_DESIGN.md §19 (Tape Report, 7-day suspension -> Lost Media,
embed/geo curation flagging, non-destructive YouTube masking, {N} COPIES LEFT, open trade
cancellation, archetype completion bars, Archivist badges, quiet-hour pushes & dev simulation).
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.constants import HoloVariant, Rarity, ShortStatus, ThemeCode, TradeStatus
from app.models.catalog import CatalogRefreshRun, ShortCatalog
from app.models.game import Trade, UserAchievement, UserCard
from app.models.cine_club import CineClub, CineClubMember
from app.models.social import HallOfFameEntry, Notification, PushNotification
from app.models.user import User
from app.services.catalog_refresh_service import RefreshVideoSnapshot, run_catalog_refresh
from app.services.tape_report_service import (
    build_tape_report_push_body,
    compute_push_scheduled_for,
    prepare_youtube_data_purge_for_lost_media,
)


async def _create_oauth_user(
    client: AsyncClient,
    *,
    username: str,
    provider_uid: str,
) -> tuple[str, dict[str, str]]:
    g = await client.post("/api/auth/guest")
    assert g.status_code == 201
    token = g.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    cb = await client.post(
        "/api/auth/oauth/google/callback",
        headers=headers,
        json={"mock_provider_user_id": provider_uid, "mock_email": f"{username}@test.local"},
    )
    assert cb.status_code == 200
    oauth_token = cb.json()["access_token"]
    oauth_headers = {"Authorization": f"Bearer {oauth_token}"}

    un = await client.patch(
        "/api/auth/me/username",
        headers=oauth_headers,
        json={"username": username},
    )
    assert un.status_code == 200
    return un.json()["id"], oauth_headers


@pytest.mark.asyncio
async def test_suspension_7_day_rule_recovery_and_embed_geo_curation(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    t0 = datetime(2026, 11, 1, 14, 0, tzinfo=timezone.utc)

    async with session_factory() as db:
        shorts = (
            await db.execute(
                select(ShortCatalog)
                .where(ShortCatalog.status == ShortStatus.ACTIVE.value)
                .limit(4)
            )
        ).scalars().all()
        assert len(shorts) == 4
        s_deleted, s_recover, s_no_embed, s_geo = shorts
        vids = [s.video_id for s in shorts]

        # Refresh #1 at t0:
        # - s_deleted & s_recover missing -> suspended (NOT lost_media)
        # - s_no_embed embeddable=False -> suspended + needs_curation_review
        # - s_geo blocked in FR/US -> suspended + needs_curation_review
        r1 = await run_catalog_refresh(
            db,
            only_video_ids=vids,
            mock_videos={
                s_no_embed.video_id: RefreshVideoSnapshot(
                    video_id=s_no_embed.video_id,
                    view_count=50_000_000,  # Should NOT promote while suspended!
                    like_count=4_000_000,
                    comment_count=10_000,
                    embeddable=False,
                ),
                s_geo.video_id: RefreshVideoSnapshot(
                    video_id=s_geo.video_id,
                    view_count=5_000_000,
                    like_count=400_000,
                    comment_count=1_000,
                    blocked_regions=["FR", "US"],
                ),
            },
            now_override=t0,
        )
        assert r1.newly_suspended == 4
        assert r1.curation_flagged == 2
        assert r1.lost_media_marked == 0
        assert r1.rarity_promotions == 0

    # Admin curation review queue (`status=pending_review`) includes embed/geo suspended Shorts
    cur_res = await client.get(
        "/api/admin/curation/shorts?status=pending_review&limit=200",
        headers=admin_headers,
    )
    assert cur_res.status_code == 200
    flagged_ids = {row["video_id"] for row in cur_res.json() if row.get("needs_curation_review")}
    assert s_no_embed.video_id in flagged_ids
    assert s_geo.video_id in flagged_ids

    async with session_factory() as db:
        # Refresh #2 at t0 + 5 days (< 7 days):
        # - s_deleted still missing -> MUST remain suspended (7-day grace rule!)
        # - s_recover back online -> returns to active pool!
        r2 = await run_catalog_refresh(
            db,
            only_video_ids=vids,
            mock_videos={
                s_recover.video_id: RefreshVideoSnapshot(
                    video_id=s_recover.video_id,
                    view_count=s_recover.view_count + 10_000,
                    like_count=s_recover.like_count + 500,
                    comment_count=s_recover.comment_count + 10,
                ),
                s_no_embed.video_id: RefreshVideoSnapshot(
                    video_id=s_no_embed.video_id,
                    view_count=50_000_000,
                    like_count=4_000_000,
                    comment_count=10_000,
                    embeddable=False,
                ),
                s_geo.video_id: RefreshVideoSnapshot(
                    video_id=s_geo.video_id,
                    view_count=5_000_000,
                    like_count=400_000,
                    comment_count=1_000,
                    blocked_regions=["FR"],
                ),
            },
            now_override=t0 + timedelta(days=5),
        )
        assert r2.lost_media_marked == 0
        assert r2.recovered_shorts == 1

        # Refresh #3 at t0 + 8 days (>= 7 days):
        # - s_deleted still missing -> becomes permanent Lost Media!
        # - s_no_embed & s_geo still restricted -> remain suspended (NEVER Lost Media, no ERASED!)
        r3 = await run_catalog_refresh(
            db,
            only_video_ids=vids,
            mock_videos={
                s_recover.video_id: RefreshVideoSnapshot(
                    video_id=s_recover.video_id,
                    view_count=s_recover.view_count + 20_000,
                    like_count=s_recover.like_count + 800,
                    comment_count=s_recover.comment_count + 20,
                ),
                s_no_embed.video_id: RefreshVideoSnapshot(
                    video_id=s_no_embed.video_id,
                    view_count=50_000_000,
                    like_count=4_000_000,
                    comment_count=10_000,
                    embeddable=False,
                ),
                s_geo.video_id: RefreshVideoSnapshot(
                    video_id=s_geo.video_id,
                    view_count=5_000_000,
                    like_count=400_000,
                    comment_count=1_000,
                    blocked_regions=["FR"],
                ),
            },
            now_override=t0 + timedelta(days=8),
        )
        assert r3.lost_media_marked == 1

        # Refresh #4 at t0 + 12 days: s_deleted reappears on YouTube -> MUST remain Lost Media!
        await run_catalog_refresh(
            db,
            only_video_ids=[s_deleted.video_id],
            mock_videos={
                s_deleted.video_id: RefreshVideoSnapshot(
                    video_id=s_deleted.video_id,
                    view_count=99_000_000,
                    like_count=8_000_000,
                    comment_count=50_000,
                )
            },
            now_override=t0 + timedelta(days=12),
        )

        refreshed_deleted = await db.get(ShortCatalog, s_deleted.video_id)
        refreshed_no_embed = await db.get(ShortCatalog, s_no_embed.video_id)
        refreshed_recover = await db.get(ShortCatalog, s_recover.video_id)
        assert refreshed_deleted is not None and refreshed_deleted.status == ShortStatus.LOST_MEDIA.value
        assert refreshed_deleted.erased_at == t0 + timedelta(days=8)
        assert refreshed_no_embed is not None and refreshed_no_embed.status == ShortStatus.SUSPENDED.value
        assert refreshed_no_embed.needs_curation_review is True
        assert refreshed_recover is not None and refreshed_recover.status == ShortStatus.ACTIVE.value


@pytest.mark.asyncio
async def test_cumulative_tape_report_ordering_push_quiet_hours_and_youtube_masking(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    uid, headers = await _create_oauth_user(
        client, username="retro_collector", provider_uid="google_retro_1"
    )
    # Set player's local timezone to Europe/Paris (UTC+1 in November)
    pref_res = await client.patch(
        "/api/auth/me/preferences",
        headers=headers,
        json={"timezone": "Europe/Paris"},
    )
    assert pref_res.status_code == 200

    # Night time in Paris: 2026-11-20 22:30 UTC == 23:30 Europe/Paris -> Push MUST schedule at 09:00 Paris (08:00 UTC next day)
    t_pull = datetime(2026, 11, 1, 10, 0, tzinfo=timezone.utc)
    t_susp = datetime(2026, 11, 10, 12, 0, tzinfo=timezone.utc)
    t_ref1 = datetime(2026, 11, 15, 14, 0, tzinfo=timezone.utc)  # 15:00 Paris -> immediate push
    t_ref2 = datetime(2026, 11, 20, 22, 30, tzinfo=timezone.utc)  # 23:30 Paris -> deferred to 09:00 Paris!

    async with session_factory() as db:
        common_shorts = (
            await db.execute(
                select(ShortCatalog)
                .where(ShortCatalog.current_rarity == Rarity.COMMON.value)
                .limit(2)
            )
        ).scalars().all()
        uncommon_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.UNCOMMON.value)
            )
        ).scalars().first()
        rare_short = (
            await db.execute(
                select(ShortCatalog).where(ShortCatalog.current_rarity == Rarity.RARE.value)
            )
        ).scalars().first()
        assert len(common_shorts) == 2 and uncommon_short is not None and rare_short is not None
        s_c_to_u, s_c_to_r = common_shorts
        original_rare_title = rare_short.clean_title

        # Add another player owning 1 copy of rare_short so total copies_left == 2
        other_user = User(username="second_holder", is_guest=False)
        db.add(other_user)
        await db.flush()

        db.add_all(
            [
                UserCard(
                    user_id=uid,
                    video_id=rare_short.video_id,
                    rarity_at_pull=Rarity.RARE.value,
                    holo_variant=HoloVariant.NONE.value,
                    pulled_at=t_pull,
                ),
                UserCard(
                    user_id=other_user.id,
                    video_id=rare_short.video_id,
                    rarity_at_pull=Rarity.RARE.value,
                    holo_variant=HoloVariant.NONE.value,
                    pulled_at=t_pull,
                ),
                UserCard(
                    user_id=uid,
                    video_id=s_c_to_u.video_id,
                    rarity_at_pull=Rarity.COMMON.value,
                    holo_variant=HoloVariant.NONE.value,
                    pulled_at=t_pull,
                ),
                # 2 copies of uncommon_short -> owned_copies == 2 (`×2`)
                UserCard(
                    user_id=uid,
                    video_id=uncommon_short.video_id,
                    rarity_at_pull=Rarity.UNCOMMON.value,
                    holo_variant=HoloVariant.HOLO_FOIL.value,
                    pulled_at=t_pull,
                ),
                UserCard(
                    user_id=uid,
                    video_id=uncommon_short.video_id,
                    rarity_at_pull=Rarity.UNCOMMON.value,
                    holo_variant=HoloVariant.NONE.value,
                    pulled_at=t_pull,
                ),
                # Multi-level across two missed refreshes: Common -> Uncommon (ref1) -> Rare (ref2)
                UserCard(
                    user_id=uid,
                    video_id=s_c_to_r.video_id,
                    rarity_at_pull=Rarity.COMMON.value,
                    holo_variant=HoloVariant.NONE.value,
                    pulled_at=t_pull,
                ),
            ]
        )
        # Also create a Hall of Fame entry for rare_short to verify title masking without DB deletion
        db.add(
            HallOfFameEntry(
                user_id=uid,
                username="retro_collector",
                pull_type="serial_1",
                card_title=original_rare_title,
                video_id=rare_short.video_id,
                rarity=Rarity.RARE.value,
                holo_variant="none",
                serial_number=1,
            )
        )
        await db.commit()

        # Suspend rare_short at t_susp
        await run_catalog_refresh(
            db,
            only_video_ids=[rare_short.video_id],
            mock_videos={},
            now_override=t_susp,
        )

        # Refresh 1 (15:00 Paris -> immediate push): s_c_to_r goes Common -> Uncommon
        await run_catalog_refresh(
            db,
            only_video_ids=[s_c_to_r.video_id],
            mock_videos={
                s_c_to_r.video_id: RefreshVideoSnapshot(
                    video_id=s_c_to_r.video_id,
                    view_count=900_000,
                    like_count=70_000,
                    comment_count=500,
                )
            },
            now_override=t_ref1,
        )

        # Refresh 2 (23:30 Paris -> deferred to 09:00 Paris):
        # - rare_short missing >= 7 days -> ERASED (2 copies left)
        # - s_c_to_u goes Common -> Uncommon
        # - uncommon_short goes Uncommon -> Rare (1 level)
        # - s_c_to_r goes Uncommon -> Rare (cumulative Common -> Rare = 2 levels!)
        await run_catalog_refresh(
            db,
            only_video_ids=[
                rare_short.video_id,
                s_c_to_u.video_id,
                uncommon_short.video_id,
                s_c_to_r.video_id,
            ],
            mock_videos={
                s_c_to_u.video_id: RefreshVideoSnapshot(
                    video_id=s_c_to_u.video_id,
                    view_count=850_000,
                    like_count=60_000,
                    comment_count=400,
                ),
                uncommon_short.video_id: RefreshVideoSnapshot(
                    video_id=uncommon_short.video_id,
                    view_count=3_500_000,
                    like_count=250_000,
                    comment_count=1_200,
                ),
                s_c_to_r.video_id: RefreshVideoSnapshot(
                    video_id=s_c_to_r.video_id,
                    view_count=4_200_000,
                    like_count=310_000,
                    comment_count=1_600,
                ),
            },
            now_override=t_ref2,
        )

        # STRICT RULE CHECK: Raw YouTube title MUST still exist in DB while YOUTUBE_DATA_PURGE_ENABLED=False!
        db_rare = await db.get(ShortCatalog, rare_short.video_id)
        assert db_rare is not None
        assert db_rare.clean_title == original_rare_title

    # 1. Check Push Outbox: 1 immediate push for ref1, 1 queued night push for ref2 at 09:00 Paris (08:00 UTC)
    pushes_res = await client.get("/api/push/outbox", headers=headers)
    assert pushes_res.status_code == 200
    pushes = pushes_res.json()
    assert len(pushes) == 2

    push_ref2 = pushes[0]
    assert push_ref2["body"] == "Tape report: 3 up, 1 erased."
    assert push_ref2["status"] == "queued"
    assert push_ref2["scheduled_for"].startswith("2026-11-21T08:00:00")

    push_ref1 = pushes[1]
    assert push_ref1["body"] == f"{s_c_to_r.clean_title} went Uncommon. You pulled it as Common."
    assert push_ref1["status"] == "sent"

    # 2. Check Pending Tape Report cumulative aggregation & exact order (§1.8 & §19.5):
    # [0] rare_short ERASED (2 copies left)
    # [1] s_c_to_u Common -> Uncommon (new_rarity=uncommon, +1 level)
    # [2] uncommon_short Uncommon -> Rare (new_rarity=rare, +1 level, owned_copies=2)
    # [3] s_c_to_r Common -> Rare (new_rarity=rare, +2 levels cumulative!)
    rep_res = await client.get("/api/tape-report/pending", headers=headers)
    assert rep_res.status_code == 200
    rep = rep_res.json()
    assert rep["has_pending"] is True
    assert rep["total_items"] == 4
    assert rep["erased_count"] == 1
    assert rep["upgrades_count"] == 3

    items = rep["items"]
    assert [it["video_id"] for it in items] == [
        rare_short.video_id,
        s_c_to_u.video_id,
        uncommon_short.video_id,
        s_c_to_r.video_id,
    ]
    assert items[0]["change_type"] == "erased"
    assert items[0]["copies_left"] == 2
    assert items[0]["card"]["short"]["clean_title"] == ""
    assert items[0]["card"]["short"]["channel_title"] == ""
    assert items[0]["card"]["short"]["thumbnail_url"] == ""
    assert items[0]["card"]["short"]["embed_url"] == ""
    assert items[0]["card"]["short"]["view_count"] == 0

    assert items[2]["owned_copies"] == 2
    assert items[3]["old_rarity"] == "common"
    assert items[3]["new_rarity"] == "rare"
    assert items[3]["levels_gained"] == 2

    # 3. Check in-app Notifications exact strings (§19.4) & zero title leak on erased card
    notifs_res = await client.get("/api/notifications", headers=headers)
    assert notifs_res.status_code == 200
    bodies = [n["body"] for n in notifs_res.json()]
    assert "Tape erased · 2 copies left" in bodies
    assert f"{s_c_to_r.clean_title} → RARE · pulled as COMMON" in bodies
    assert all(original_rare_title not in b for b in bodies)

    # 4. Check Hall of Fame masks Lost Media card_title
    hof_res = await client.get("/api/hall-of-fame")
    assert hof_res.status_code == 200
    erased_hof = [h for h in hof_res.json() if h["video_id"] == rare_short.video_id]
    assert len(erased_hof) == 1
    assert erased_hof[0]["card_title"] == ""

    # 5. Mark Tape Report seen -> has_pending becomes False (shown only once!)
    ack_res = await client.post("/api/tape-report/seen", headers=headers)
    assert ack_res.status_code == 200
    rep_after = await client.get("/api/tape-report/pending", headers=headers)
    assert rep_after.json()["has_pending"] is False


@pytest.mark.asyncio
async def test_trades_cancelled_archetype_bars_wishlist_copies_left_and_archivist_badge(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    u1_id, u1_headers = await _create_oauth_user(
        client, username="alice_swap", provider_uid="google_alice_1"
    )
    u2_id, u2_headers = await _create_oauth_user(
        client, username="bob_swap", provider_uid="google_bob_1"
    )
    t0 = datetime(2026, 11, 2, 11, 0, tzinfo=timezone.utc)

    async with session_factory() as db:
        science_rares = (
            await db.execute(
                select(ShortCatalog)
                .where(
                    ShortCatalog.theme == ThemeCode.SCIENCE.value,
                    ShortCatalog.current_rarity == Rarity.RARE.value,
                    ShortCatalog.status == ShortStatus.ACTIVE.value,
                )
                .limit(3)
            )
        ).scalars().all()
        assert len(science_rares) == 3
        s_erased, s_counter, s_upgraded = science_rares

        c1_erased = UserCard(
            user_id=u1_id,
            video_id=s_erased.video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.NONE.value,
            pulled_at=t0,
        )
        c2_erased = UserCard(
            user_id=u2_id,
            video_id=s_erased.video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.NONE.value,
            pulled_at=t0,
        )
        c2_counter = UserCard(
            user_id=u2_id,
            video_id=s_counter.video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.NONE.value,
            pulled_at=t0,
        )
        c1_upgraded = UserCard(
            user_id=u1_id,
            video_id=s_upgraded.video_id,
            rarity_at_pull=Rarity.RARE.value,
            holo_variant=HoloVariant.NONE.value,
            pulled_at=t0,
        )
        db.add_all([c1_erased, c2_erased, c2_counter, c1_upgraded])
        await db.commit()
        c1_erased_id = c1_erased.id
        c2_erased_id = c2_erased.id
        c2_counter_id = c2_counter.id
        c1_upgraded_id = c1_upgraded.id

    # Create a PENDING_CONFIRM trade between Alice (c1_erased) and Bob (c2_counter),
    # and an OPEN trade from Alice in her Ciné-Club (c1_upgraded): one public + one club offer at most (M§12)
    async with session_factory() as db:
        club = CineClub(name="Les Mardis", owner_user_id=u1_id)
        db.add(club)
        await db.flush()
        db.add(CineClubMember(club_id=club.id, user_id=u1_id, role="owner"))
        await db.commit()
    t_res_1 = await client.post(
        "/api/trades",
        headers=u1_headers,
        json={"initiator_card_id": str(c1_erased_id)},
    )
    assert t_res_1.status_code == 201
    code_1 = t_res_1.json()["share_code"]

    prop_res = await client.post(
        f"/api/trades/{code_1}/propose",
        headers=u2_headers,
        json={"recipient_card_id": str(c2_counter_id)},
    )
    assert prop_res.status_code == 200

    t_res_2 = await client.post(
        "/api/trades",
        headers=u1_headers,
        json={"initiator_card_id": str(c1_upgraded_id), "audience": "club"},
    )
    assert t_res_2.status_code == 201
    code_2 = t_res_2.json()["share_code"]

    # Bob adds s_erased to wishlist
    wl_add = await client.post(f"/api/wishlist/{s_erased.video_id}", headers=u2_headers)
    assert wl_add.status_code == 200

    # Baseline Science active count before Lost Media
    stats_before = await client.get("/api/inventory/stats", headers=u1_headers)
    sci_before = next(t for t in stats_before.json()["themes"] if t["theme"] == "science")
    initial_sci_total = sci_before["total_active"]

    # Suspend s_erased at t0 + 1d, then erase at t0 + 9d + upgrade s_upgraded to Epic!
    async with session_factory() as db:
        await run_catalog_refresh(
            db,
            only_video_ids=[s_erased.video_id],
            mock_videos={},
            now_override=t0 + timedelta(days=1),
        )
        run_final = await run_catalog_refresh(
            db,
            only_video_ids=[s_erased.video_id, s_upgraded.video_id],
            mock_videos={
                s_upgraded.video_id: RefreshVideoSnapshot(
                    video_id=s_upgraded.video_id,
                    view_count=12_000_000,  # Rare -> Epic
                    like_count=900_000,
                    comment_count=4_000,
                )
            },
            now_override=t0 + timedelta(days=9),
        )
        assert run_final.cancelled_trades == 2

        t1_db = (
            await db.execute(select(Trade).where(Trade.share_code == code_1))
        ).scalar_one()
        t2_db = (
            await db.execute(select(Trade).where(Trade.share_code == code_2))
        ).scalar_one()
        assert t1_db.status == TradeStatus.CANCELLED.value
        assert t2_db.status == TradeStatus.CANCELLED.value

        # All locked cards must be unlocked
        for cid in (c1_erased_id, c2_counter_id, c1_upgraded_id):
            c_row = await db.get(UserCard, cid)
            assert c_row is not None and c_row.locked_by_trade_id is None

    # Both Alice and Bob were notified of trade cancellation without citing s_erased's title
    u1_notifs = (await client.get("/api/notifications", headers=u1_headers)).json()
    u2_notifs = (await client.get("/api/notifications", headers=u2_headers)).json()
    assert any(code_1 in n["body"] and "disparu" in n["body"] for n in u1_notifs)
    assert any(code_1 in n["body"] and "disparu" in n["body"] for n in u2_notifs)
    assert any(code_2 in n["body"] and "changé de rareté" in n["body"] for n in u1_notifs)

    # Wishlist marks s_erased as TRADE ONLY and hides title
    wl = (await client.get("/api/wishlist", headers=u2_headers)).json()
    wl_erased = next(item for item in wl if item["video_id"] == s_erased.video_id)
    assert wl_erased["trade_only"] is True
    assert wl_erased["clean_title"] == ""
    assert wl_erased["copies_left"] == 2

    # Recycle Bob's copy -> copies_left drops from 2 to 1; Bob keeps Archivist I badge!
    rec = await client.post(f"/api/cards/{c2_erased_id}/recycle", headers=u2_headers)
    assert rec.status_code == 200
    assert rec.json()["was_lost_media"] is True
    assert rec.json()["copies_left_after"] == 1

    # Archetype completion bars (§19.3):
    # - Bob no longer owns s_erased -> Science total_active for Bob is `initial_sci_total - 1`
    # - Alice still owns s_erased -> Science total_active for Alice stays `initial_sci_total`!
    u2_stats = (await client.get("/api/inventory/stats", headers=u2_headers)).json()
    u1_stats = (await client.get("/api/inventory/stats", headers=u1_headers)).json()
    sci_bob = next(t for t in u2_stats["themes"] if t["theme"] == "science")
    sci_alice = next(t for t in u1_stats["themes"] if t["theme"] == "science")
    assert sci_bob["total_active"] == initial_sci_total - 1
    assert sci_alice["total_active"] == initial_sci_total

    # Archivist / UserLostMediaArchive retired in Lot 0 (replaced by cinema ARCHIVED in Lot 1/3)
    ach_res = await client.get("/api/achievements", headers=u2_headers)
    assert ach_res.status_code == 200


@pytest.mark.asyncio
async def test_admin_30_day_warning_dev_simulation_and_prepared_purge_helper(
    client: AsyncClient,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
) -> None:
    # 1. Initially never_run
    st0 = await client.get("/api/admin/catalog-refresh/status", headers=admin_headers)
    assert st0.status_code == 200
    assert st0.json()["warning_level"] == "never_run"

    # 2. Seed a completed run 25 days ago -> warning_level == 'warning' (5 days left before 30d)
    now = datetime.now(timezone.utc)
    async with session_factory() as db:
        real_count_before = int(
            (
                await db.execute(
                    select(func.count(ShortCatalog.video_id)).where(
                        ShortCatalog.is_dev_simulation.is_(False)
                    )
                )
            ).scalar()
            or 0
        )
        db.add(
            CatalogRefreshRun(
                triggered_by="admin",
                is_simulation=False,
                started_at=now - timedelta(days=25),
                completed_at=now - timedelta(days=25),
            )
        )
        await db.commit()

    st_warn = await client.get("/api/admin/catalog-refresh/status", headers=admin_headers)
    assert st_warn.json()["warning_level"] == "warning"
    assert st_warn.json()["days_until_youtube_deadline"] == 5

    # 3. Run Dev Simulation on a guest/dev account -> real catalog stays 100% untouched!
    g = await client.post("/api/auth/guest")
    headers = {"Authorization": f"Bearer {g.json()['access_token']}"}

    sim_res = await client.post(
        "/api/tape-report/dev-simulate",
        headers=headers,
        json={
            "scenario": "full_tape_report",
            "simulated_local_hour": 23,
            "timezone": "Europe/Paris",
        },
    )
    assert sim_res.status_code == 200
    sim = sim_res.json()
    assert sim["seven_day_trace"] == {
        "after_1st_fail_day_0": "suspended",
        "after_early_refresh_day_3": "suspended",
        "after_refresh_day_8": "lost_media",
    }
    assert sim["latest_push"]["body"] == "Tape report: 3 up, 1 erased."
    assert sim["latest_push"]["status"] == "queued"
    assert sim["pending_tape_report"]["total_items"] == 4

    # Verify real catalog count & statuses were NOT touched by dev simulation
    async with session_factory() as db:
        real_count_after = int(
            (
                await db.execute(
                    select(func.count(ShortCatalog.video_id)).where(
                        ShortCatalog.is_dev_simulation.is_(False)
                    )
                )
            ).scalar()
            or 0
        )
        assert real_count_after == real_count_before

        # Also unit-verify push copy variants & prepared DB purge helper (`force_execute=True` only)
        assert (
            build_tape_report_push_body(
                [{"title": "Test", "new_rarity": "rare", "lowest_pull_rarity": "common"}, {"title": "B", "new_rarity": "epic", "lowest_pull_rarity": "rare"}],
                [],
            )
            == "2 of your tapes leveled up."
        )
        assert (
            build_tape_report_push_body([], [{"copies_left": 47}])
            == "One of your tapes was erased. 47 copies left."
        )
        assert (
            build_tape_report_push_body([], [{"copies_left": 10}, {"copies_left": 5}])
            == "2 of your tapes were erased."
        )
        day_sched = compute_push_scheduled_for(
            datetime(2026, 11, 25, 13, 0, tzinfo=timezone.utc), "Europe/Paris"
        )
        assert day_sched == datetime(2026, 11, 25, 13, 0, tzinfo=timezone.utc)

        sim_erased_vid = sim["pending_tape_report"]["items"][0]["video_id"]
        # Default call (force_execute=False) MUST NOT purge DB
        purged_default = await prepare_youtube_data_purge_for_lost_media(
            db, video_id=sim_erased_vid, copies_left=1, force_execute=False
        )
        assert purged_default is False
        s_before = await db.get(ShortCatalog, sim_erased_vid)
        assert s_before is not None and s_before.clean_title != ""

        # Explicit forced call verifies the prepared purge logic works when legal approves
        purged_forced = await prepare_youtube_data_purge_for_lost_media(
            db, video_id=sim_erased_vid, copies_left=1, force_execute=True, scrub_channel_id=True
        )
        assert purged_forced is True
        s_after = await db.get(ShortCatalog, sim_erased_vid)
        assert s_after is not None and s_after.clean_title == "" and s_after.channel_title == ""
