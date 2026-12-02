"""
Manual Catalog Refresh Engine, 7-Day Suspension -> Lost Media State Machine,
30-Day YouTube Compliance Status & Dev Sandbox Simulation (MANIFESTE_GAME_DESIGN.md §19).
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import (
    CATALOG_REFRESH_MAX_DAYS,
    CATALOG_REFRESH_WARNING_DAYS,
    CardChangeType,
    HoloVariant,
    LOST_MEDIA_GRACE_DAYS,
    Rarity,
    ShortStatus,
    SuspensionReason,
    ThemeCode,
    compute_mm_dv_number,
    compute_rarity_for_views,
)
from app.core.game_config import get_game_config
from app.models.catalog import CardChangeLog, CatalogRefreshRun, ShortCatalog
from app.models.game import UserCard
from app.models.social import Notification, PushNotification
from app.models.user import User
from app.schemas import (
    CatalogRefreshRunOut,
    CatalogRefreshStatusOut,
    DevSimulateRefreshRequest,
    PushNotificationOut,
)
from app.services.box_set_service import recompute_box_progress_for_erased_videos
from app.services.tape_report_service import (
    EXTENDED_RARITY_RANK,
    HOLO_SORT_PRIORITY,
    build_erased_notification_body,
    build_tape_report_push_body,
    build_upgrade_notification_body,
    cancel_open_trades_for_video,
    compute_push_scheduled_for,
    get_copies_left_map,
    get_pending_tape_report,
    prepare_youtube_data_purge_for_lost_media,
    record_lost_media_ownership_and_badges,
    resolve_user_zoneinfo,
)

CORE_GLOBAL_MARKETS = {"US", "GB", "CA", "AU", "FR", "DE"}
YOUTUBE_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"


@dataclass
class RefreshVideoSnapshot:
    video_id: str
    view_count: int
    like_count: int
    comment_count: int
    privacy_status: str = "public"
    embeddable: bool = True
    blocked_regions: list[str] = field(default_factory=list)
    allowed_regions: list[str] | None = None

    @property
    def engagement_rate(self) -> float:
        if self.view_count <= 0:
            return 0.0
        return self.like_count / self.view_count


def is_geo_restricted(snapshot: RefreshVideoSnapshot) -> bool:
    blocked_set = set(snapshot.blocked_regions or [])
    if CORE_GLOBAL_MARKETS.intersection(blocked_set) or len(blocked_set) >= 40:
        return True
    if snapshot.allowed_regions is not None:
        allowed_set = set(snapshot.allowed_regions)
        if not CORE_GLOBAL_MARKETS.issubset(allowed_set):
            return True
    return False


async def fetch_youtube_snapshots_batch(
    video_ids: list[str],
    *,
    api_key: str,
    http_client: httpx.AsyncClient | None = None,
) -> tuple[dict[str, RefreshVideoSnapshot], int]:
    """Fetches YouTube Data API v3 `videos.list` in chunks of 50 (1 quota unit per chunk)."""
    results: dict[str, RefreshVideoSnapshot] = {}
    unique_ids = list(dict.fromkeys(video_ids))
    quota_units = 0

    own_client = http_client is None
    client = http_client or httpx.AsyncClient(timeout=20.0)
    try:
        for idx in range(0, len(unique_ids), 50):
            chunk = unique_ids[idx : idx + 50]
            params = {
                "part": "snippet,contentDetails,statistics,status",
                "id": ",".join(chunk),
                "key": api_key,
            }
            resp = await client.get(YOUTUBE_VIDEOS_URL, params=params)
            resp.raise_for_status()
            quota_units += 1
            payload: dict[str, Any] = resp.json()

            for item in payload.get("items", []):
                vid = item.get("id")
                if not vid:
                    continue
                stats = item.get("statistics", {}) or {}
                st = item.get("status", {}) or {}
                content = item.get("contentDetails", {}) or {}
                region = content.get("regionRestriction", {}) or {}
                results[vid] = RefreshVideoSnapshot(
                    video_id=vid,
                    view_count=int(stats.get("viewCount", 0)),
                    like_count=int(stats.get("likeCount", 0)),
                    comment_count=int(stats.get("commentCount", 0)),
                    privacy_status=str(st.get("privacyStatus", "private")),
                    embeddable=bool(st.get("embeddable", False)),
                    blocked_regions=list(region.get("blocked", []) or []),
                    allowed_regions=region.get("allowed"),
                )
    finally:
        if own_client:
            await client.aclose()

    return results, quota_units


async def get_catalog_refresh_status(session: AsyncSession) -> CatalogRefreshStatusOut:
    """
    Returns Admin Console status for catalog refresh:
    - Date of last non-simulation refresh
    - Days elapsed & countdown before the 30-day YouTube data retention deadline (§19.1)
    - Early warning (`warning` at >=23 days / <=7 days left, `overdue` at >=30 days, `never_run` initially)
    """
    settings = get_settings()
    now = datetime.now(timezone.utc)

    latest_real_run = (
        await session.execute(
            select(CatalogRefreshRun)
            .where(
                CatalogRefreshRun.is_simulation.is_(False),
                CatalogRefreshRun.completed_at.is_not(None),
            )
            .order_by(CatalogRefreshRun.completed_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    recent_runs = (
        await session.execute(
            select(CatalogRefreshRun)
            .order_by(CatalogRefreshRun.started_at.desc())
            .limit(10)
        )
    ).scalars().all()

    suspended_count = int(
        (
            await session.execute(
                select(func.count(ShortCatalog.video_id)).where(
                    ShortCatalog.is_dev_simulation.is_(False),
                    ShortCatalog.status == ShortStatus.SUSPENDED.value,
                )
            )
        ).scalar()
        or 0
    )
    curation_suspended_count = int(
        (
            await session.execute(
                select(func.count(ShortCatalog.video_id)).where(
                    ShortCatalog.is_dev_simulation.is_(False),
                    ShortCatalog.status == ShortStatus.SUSPENDED.value,
                    ShortCatalog.needs_curation_review.is_(True),
                )
            )
        ).scalar()
        or 0
    )
    lost_media_count = int(
        (
            await session.execute(
                select(func.count(ShortCatalog.video_id)).where(
                    ShortCatalog.is_dev_simulation.is_(False),
                    ShortCatalog.status == ShortStatus.LOST_MEDIA.value,
                )
            )
        ).scalar()
        or 0
    )

    last_refresh_at = latest_real_run.completed_at if latest_real_run else None
    days_since: int | None = None
    days_until_deadline: int | None = None
    warning_level = "never_run"

    if last_refresh_at is not None:
        ref_ts = (
            last_refresh_at
            if last_refresh_at.tzinfo is not None
            else last_refresh_at.replace(tzinfo=timezone.utc)
        )
        days_since = max(0, int((now - ref_ts).total_seconds() // 86_400))
        days_until_deadline = CATALOG_REFRESH_MAX_DAYS - days_since
        if days_since >= CATALOG_REFRESH_MAX_DAYS:
            warning_level = "overdue"
        elif days_since >= CATALOG_REFRESH_WARNING_DAYS:
            warning_level = "warning"
        else:
            warning_level = "ok"

    return CatalogRefreshStatusOut(
        last_refresh_at=last_refresh_at,
        days_since_last_refresh=days_since,
        days_until_youtube_deadline=days_until_deadline,
        warning_level=warning_level,  # type: ignore[arg-type]
        youtube_api_configured=bool(settings.YOUTUBE_API_KEY),
        youtube_db_purge_enabled=bool(settings.YOUTUBE_DATA_PURGE_ENABLED),
        suspended_count=suspended_count,
        curation_review_suspended_count=curation_suspended_count,
        lost_media_count=lost_media_count,
        recent_runs=[CatalogRefreshRunOut.model_validate(r) for r in recent_runs],
    )


async def run_catalog_refresh(
    session: AsyncSession,
    *,
    triggered_by: str = "admin",
    is_simulation: bool = False,
    only_video_ids: list[str] | None = None,
    mock_videos: dict[str, RefreshVideoSnapshot] | None = None,
    offline_mock: bool = False,
    now_override: datetime | None = None,
    batch_size: int = 50,
    notes: str | None = None,
) -> CatalogRefreshRunOut:
    """
    Executes a catalog refresh (MANIFESTE_GAME_DESIGN.md §19):
    1. Reads both `active` and `suspended` Shorts (`lost_media` is permanent and never re-entered).
    2. Missing / non-public video:
       - 1st failure (`active` or curation-only `suspended`) -> `suspended` (`suspended_at = now`).
       - Subsequent failure `< 7 days` -> stays `suspended`.
       - Subsequent failure `>= 7 days` -> `lost_media` (`erased_at = now`).
    3. Disabled embed or regional block:
       - NOT Lost Media: `suspended` + `needs_curation_review = True`, sent to curation review without ERASED stamp.
    4. Healthy video:
       - If `suspended`, returns to `active` pool.
       - Refreshes stats and promotes `current_rarity` upward only (`compute_rarity_for_views`).
    5. Logs `CardChangeLog` entries, cancels open trades, updates `Archivist` badges, writes
       per-event `Notification` rows, and schedules at most 1 `PushNotification` per player
       (respecting 22:00-09:00 local quiet hours -> 09:00).
    """
    settings = get_settings()
    now = now_override or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)

    if mock_videos is None and not offline_mock and not settings.YOUTUBE_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "YOUTUBE_API_KEY non configurée sur le backend. Configure la clé API YouTube "
                "ou utilise la simulation dev / le mode offline."
            ),
        )

    thresholds = await get_game_config(session, "rarity_thresholds")

    run = CatalogRefreshRun(
        triggered_by=triggered_by,
        is_simulation=is_simulation,
        started_at=now,
        notes=notes,
    )
    session.add(run)
    await session.flush()

    stmt = (
        select(ShortCatalog)
        .where(
            ShortCatalog.status.in_(
                [ShortStatus.ACTIVE.value, ShortStatus.SUSPENDED.value]
            )
        )
        .order_by(ShortCatalog.stats_updated_at.asc())
    )
    if only_video_ids is not None:
        stmt = stmt.where(ShortCatalog.video_id.in_(only_video_ids))
    else:
        stmt = stmt.where(ShortCatalog.is_dev_simulation.is_(False))

    shorts = list((await session.execute(stmt)).scalars().all())
    if not shorts:
        run.completed_at = now
        await session.commit()
        await session.refresh(run)
        return CatalogRefreshRunOut.model_validate(run)

    erased_shorts: list[ShortCatalog] = []
    upgraded_shorts: list[tuple[ShortCatalog, str, str]] = []

    for idx in range(0, len(shorts), batch_size):
        chunk = shorts[idx : idx + batch_size]
        chunk_ids = [s.video_id for s in chunk]

        if mock_videos is not None:
            meta_map = {vid: mock_videos[vid] for vid in chunk_ids if vid in mock_videos}
            run.youtube_quota_units += max(1, (len(chunk_ids) + 49) // 50)
        elif offline_mock:
            # Non-destructive offline health pass when no mock overrides are provided
            meta_map = {
                s.video_id: RefreshVideoSnapshot(
                    video_id=s.video_id,
                    view_count=int(s.view_count),
                    like_count=int(s.like_count),
                    comment_count=int(s.comment_count),
                    privacy_status="public",
                    embeddable=True,
                )
                for s in chunk
            }
        else:
            meta_map, units = await fetch_youtube_snapshots_batch(
                chunk_ids, api_key=settings.YOUTUBE_API_KEY
            )
            run.youtube_quota_units += units

        for short in chunk:
            run.checked_shorts += 1
            if short.catalog_number is None:
                short.catalog_number = compute_mm_dv_number(short.video_id)

            meta = meta_map.get(short.video_id)

            # 1. Deleted / private / channel closed -> Suspension then Lost Media (>= 7 days)
            if meta is None or meta.privacy_status != "public":
                fail_reason = (
                    SuspensionReason.MISSING.value
                    if meta is None
                    else SuspensionReason.PRIVACY.value
                )
                was_curation_only = short.suspension_reason in (
                    SuspensionReason.EMBED_DISABLED.value,
                    SuspensionReason.GEO_RESTRICTED.value,
                )

                if short.status == ShortStatus.ACTIVE.value or was_curation_only:
                    short.status = ShortStatus.SUSPENDED.value
                    short.suspended_at = now
                    short.suspension_reason = fail_reason
                    short.needs_curation_review = False
                    short.stats_updated_at = now
                    run.newly_suspended += 1
                    continue

                # Already suspended due to missing/private: check 7-day grace window
                if short.suspended_at is None:
                    short.suspended_at = now
                    short.suspension_reason = fail_reason
                    short.stats_updated_at = now
                    continue

                susp_at = (
                    short.suspended_at
                    if short.suspended_at.tzinfo is not None
                    else short.suspended_at.replace(tzinfo=timezone.utc)
                )
                if now - susp_at < timedelta(days=LOST_MEDIA_GRACE_DAYS):
                    # Refresh launched earlier than 7 days: keep original suspended_at, do not flip
                    short.suspension_reason = fail_reason
                    short.stats_updated_at = now
                    continue

                # >= 7 days after 1st failure -> Permanent Lost Media!
                short.status = ShortStatus.LOST_MEDIA.value
                short.erased_at = now
                short.needs_curation_review = False
                short.stats_updated_at = now
                run.lost_media_marked += 1
                erased_shorts.append(short)
                continue

            # 2. Public video with disabled embed or regional restriction -> Curation review (NEVER Lost Media)
            if not meta.embeddable or is_geo_restricted(meta):
                curation_reason = (
                    SuspensionReason.EMBED_DISABLED.value
                    if not meta.embeddable
                    else SuspensionReason.GEO_RESTRICTED.value
                )
                already_flagged = (
                    short.status == ShortStatus.SUSPENDED.value
                    and short.needs_curation_review
                    and short.suspension_reason == curation_reason
                )
                if short.status == ShortStatus.ACTIVE.value:
                    run.newly_suspended += 1
                if not already_flagged:
                    run.curation_flagged += 1

                short.status = ShortStatus.SUSPENDED.value
                short.suspended_at = short.suspended_at or now
                short.suspension_reason = curation_reason
                short.needs_curation_review = True
                short.stats_updated_at = now
                verdict = dict(short.ai_verdict_json or {})
                verdict["curation_review_reason"] = curation_reason
                verdict["curation_flagged_at"] = now.isoformat()
                short.ai_verdict_json = verdict
                continue

            # 3. Healthy public embeddable video
            if short.status == ShortStatus.SUSPENDED.value:
                short.status = ShortStatus.ACTIVE.value
                short.suspended_at = None
                short.suspension_reason = None
                short.needs_curation_review = False
                verdict = dict(short.ai_verdict_json or {})
                verdict.pop("curation_review_reason", None)
                verdict.pop("curation_flagged_at", None)
                short.ai_verdict_json = verdict
                run.recovered_shorts += 1

            old_rarity = short.current_rarity
            candidate_rarity = compute_rarity_for_views(meta.view_count, thresholds=thresholds)
            if EXTENDED_RARITY_RANK.get(candidate_rarity, 0) > EXTENDED_RARITY_RANK.get(
                old_rarity, 0
            ):
                new_rarity = candidate_rarity
                run.rarity_promotions += 1
                upgraded_shorts.append((short, old_rarity, new_rarity))
            else:
                new_rarity = old_rarity

            short.view_count = meta.view_count
            short.like_count = meta.like_count
            short.comment_count = meta.comment_count
            short.engagement_rate = round(meta.engagement_rate, 6)
            short.current_rarity = new_rarity
            short.stats_updated_at = now
            run.stats_updated += 1

    await session.flush()

    # 4. Journal, Trade Cancellations, Archivist Badges, Notifications & Grouped Push
    changed_video_ids = [s.video_id for s in erased_shorts] + [
        s.video_id for s, _, _ in upgraded_shorts
    ]
    if changed_video_ids:
        copies_left_map = await get_copies_left_map(session, changed_video_ids)

        owned_cards = (
            await session.execute(
                select(UserCard).where(
                    UserCard.video_id.in_(changed_video_ids),
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalars().all()

        cards_by_video_user: dict[str, dict[uuid.UUID, list[UserCard]]] = defaultdict(
            lambda: defaultdict(list)
        )
        affected_user_ids: set[uuid.UUID] = set()
        for c in owned_cards:
            cards_by_video_user[c.video_id][c.user_id].append(c)
            affected_user_ids.add(c.user_id)

        users_by_id: dict[uuid.UUID, User] = {}
        if affected_user_ids:
            u_rows = (
                await session.execute(select(User).where(User.id.in_(affected_user_ids)))
            ).scalars().all()
            users_by_id = {u.id: u for u in u_rows}

        user_upgrades_for_push: dict[uuid.UUID, list[dict]] = defaultdict(list)
        user_erasures_for_push: dict[uuid.UUID, list[dict]] = defaultdict(list)

        # Process erasures
        for short in erased_shorts:
            vid = short.video_id
            copies_left = copies_left_map.get(vid, 0)

            session.add(
                CardChangeLog(
                    refresh_run_id=run.id,
                    video_id=vid,
                    change_type=CardChangeType.ERASED.value,
                    old_rarity=short.current_rarity,
                    new_rarity=short.current_rarity,
                    copies_at_change=copies_left,
                    changed_at=now,
                )
            )

            cancelled_t, cancel_notifs = await cancel_open_trades_for_video(
                session,
                video_id=vid,
                change_type=CardChangeType.ERASED.value,
                now=now,
            )
            run.cancelled_trades += cancelled_t
            run.notifications_created += cancel_notifs

            owners_map = cards_by_video_user.get(vid, {})
            if owners_map:
                await record_lost_media_ownership_and_badges(
                    session,
                    user_ids=owners_map.keys(),
                    video_id=vid,
                    now=now,
                )
                for uid, u_cards in owners_map.items():
                    primary_card = sorted(
                        u_cards,
                        key=lambda c: (
                            EXTENDED_RARITY_RANK.get(c.rarity_at_pull, 0),
                            -HOLO_SORT_PRIORITY.get(c.holo_variant, 0),
                            c.pulled_at,
                        ),
                    )[0]
                    session.add(
                        Notification(
                            user_id=uid,
                            kind="lost_media",
                            title="LOST MEDIA",
                            body=build_erased_notification_body(copies_left),
                            link_path=f"/tape/{primary_card.id}",
                            video_id=vid,
                            created_at=now,
                        )
                    )
                    run.notifications_created += 1
                    user_erasures_for_push[uid].append(
                        {"video_id": vid, "copies_left": copies_left}
                    )

            # Prepared YouTube data erasure (strictly no-op in DB while YOUTUBE_DATA_PURGE_ENABLED=False)
            await prepare_youtube_data_purge_for_lost_media(
                session,
                video_id=vid,
                copies_left=copies_left,
            )

        # Box Sets (§1.2 & §2.4): missing tracks that became Lost Media leave the denominator
        # and can complete a box (e.g. 11/11), paying one-time milestone rewards in this transaction.
        if erased_shorts:
            _, box_notifs = await recompute_box_progress_for_erased_videos(
                session,
                erased_video_ids=[s.video_id for s in erased_shorts],
                now=now,
            )
            run.notifications_created += box_notifs

        # Process rarity upgrades
        for short, old_rarity, new_rarity in upgraded_shorts:
            vid = short.video_id
            copies_left = copies_left_map.get(vid, 0)
            card_title = short.clean_title

            session.add(
                CardChangeLog(
                    refresh_run_id=run.id,
                    video_id=vid,
                    change_type=CardChangeType.UPGRADE.value,
                    old_rarity=old_rarity,
                    new_rarity=new_rarity,
                    copies_at_change=copies_left,
                    changed_at=now,
                )
            )

            cancelled_t, cancel_notifs = await cancel_open_trades_for_video(
                session,
                video_id=vid,
                change_type=CardChangeType.UPGRADE.value,
                now=now,
            )
            run.cancelled_trades += cancelled_t
            run.notifications_created += cancel_notifs

            owners_map = cards_by_video_user.get(vid, {})
            for uid, u_cards in owners_map.items():
                lowest_pull = min(
                    (c.rarity_at_pull for c in u_cards),
                    key=lambda r: EXTENDED_RARITY_RANK.get(r, 0),
                )
                primary_card = sorted(
                    u_cards,
                    key=lambda c: (
                        EXTENDED_RARITY_RANK.get(c.rarity_at_pull, 0),
                        -HOLO_SORT_PRIORITY.get(c.holo_variant, 0),
                        c.pulled_at,
                    ),
                )[0]
                session.add(
                    Notification(
                        user_id=uid,
                        kind="early_pull",
                        title="EARLY PULL",
                        body=build_upgrade_notification_body(
                            card_title, new_rarity, lowest_pull
                        ),
                        link_path=f"/tape/{primary_card.id}",
                        video_id=vid,
                        created_at=now,
                    )
                )
                run.notifications_created += 1
                user_upgrades_for_push[uid].append(
                    {
                        "video_id": vid,
                        "title": card_title,
                        "new_rarity": new_rarity,
                        "lowest_pull_rarity": lowest_pull,
                    }
                )

        # Schedule at most ONE push per player for this refresh (§19.4)
        all_push_uids = set(user_upgrades_for_push.keys()) | set(user_erasures_for_push.keys())
        for uid in all_push_uids:
            u_obj = users_by_id.get(uid)
            if u_obj is None:
                continue
            prefs = u_obj.preferences_json or {}
            if prefs.get("notifications_enabled", True) is False:
                continue

            push_body = build_tape_report_push_body(
                user_upgrades_for_push.get(uid, []),
                user_erasures_for_push.get(uid, []),
            )
            user_tz = u_obj.timezone or prefs.get("timezone")
            scheduled_for = compute_push_scheduled_for(now, user_tz)
            is_immediate = scheduled_for <= now

            session.add(
                PushNotification(
                    user_id=uid,
                    refresh_run_id=run.id,
                    kind="tape_report",
                    title="MemeMasters",
                    body=push_body,
                    target_url="/?source=tape_report_push",
                    status="sent" if is_immediate else "queued",
                    scheduled_for=scheduled_for,
                    sent_at=now if is_immediate else None,
                    created_at=now,
                )
            )
            run.pushes_queued += 1

    run.completed_at = now
    await session.commit()
    await session.refresh(run)
    return CatalogRefreshRunOut.model_validate(run)


# ---------------- Dev Simulation Engine (Zero impact on real catalog) ----------------
def _sim_video_ids_for_user(user_id: uuid.UUID) -> dict[str, str]:
    token = str(user_id).replace("-", "").upper()[:6]
    return {
        "erased": f"SIM{token}ERA",
        "up1": f"SIM{token}UP1",
        "up2": f"SIM{token}UP2",
        "jump": f"SIM{token}JMP",
    }


async def _resolve_dev_simulation_user(
    session: AsyncSession,
    *,
    payload: DevSimulateRefreshRequest,
    fallback_user: User | None = None,
) -> User:
    if payload.target_user_id is not None:
        u = await session.get(User, payload.target_user_id)
        if u is None:
            raise HTTPException(status_code=404, detail="Target test user_id not found.")
        return u

    if payload.target_username and payload.target_username.strip():
        clean = payload.target_username.strip().lstrip("@").lower()
        u = (
            await session.execute(
                select(User).where(func.lower(User.username) == clean)
            )
        ).scalar_one_or_none()
        if u is None:
            raise HTTPException(
                status_code=404,
                detail=f"Target test account '@{clean}' not found.",
            )
        return u

    if fallback_user is not None:
        return fallback_user

    # Default dev sandbox account
    tester = (
        await session.execute(
            select(User).where(func.lower(User.username) == "tape_report_tester")
        )
    ).scalar_one_or_none()
    if tester is None:
        tester = User(
            username="tape_report_tester",
            is_guest=False,
            tutorial_completed=True,
            shards_balance=500,
            bonus_boosters=3,
            timezone="Europe/Paris",
        )
        session.add(tester)
        await session.flush()
    return tester


async def _cleanup_sim_shorts_for_user(
    session: AsyncSession,
    user: User,
) -> int:
    sim_ids = list(_sim_video_ids_for_user(user.id).values())
    await session.execute(
        delete(Notification).where(
            Notification.user_id == user.id,
            Notification.video_id.in_(sim_ids),
        )
    )
    await session.execute(delete(UserCard).where(UserCard.video_id.in_(sim_ids)))
    res = await session.execute(
        delete(ShortCatalog).where(
            ShortCatalog.video_id.in_(sim_ids),
            ShortCatalog.is_dev_simulation.is_(True),
        )
    )
    return int(res.rowcount or 0)


async def _ensure_sim_shorts_and_cards(
    session: AsyncSession,
    *,
    user: User,
    pulled_at: datetime,
) -> dict[str, str]:
    ids = _sim_video_ids_for_user(user.id)
    specs = [
        (
            ids["erased"],
            "Ice cube in the microwave",
            "@KitchenLab",
            ThemeCode.SCIENCE.value,
            "#challenge",
            Rarity.RARE.value,
            3_200_000,
            1,
            HoloVariant.NONE.value,
        ),
        (
            ids["up1"],
            "Grandma rates gas snacks",
            "@NanaReviews",
            ThemeCode.COOKING.value,
            "#wholesome",
            Rarity.COMMON.value,
            180_000,
            1,
            HoloVariant.NONE.value,
        ),
        (
            ids["up2"],
            "Goose steals my fries",
            "@ParkChaos",
            ThemeCode.ANIMALS.value,
            "#fail",
            Rarity.UNCOMMON.value,
            720_000,
            2,  # 2 copies to verify `×2` badge in Recap!
            HoloVariant.HOLO_FOIL.value,
        ),
        (
            ids["jump"],
            "Dog hears its own bark",
            "@BarkLoop",
            ThemeCode.ANIMALS.value,
            "#wholesome",
            Rarity.COMMON.value,
            140_000,
            1,
            HoloVariant.NONE.value,
        ),
    ]

    for vid, title, channel_title, theme, tag, rarity, views, copies, holo in specs:
        existing = await session.get(ShortCatalog, vid)
        if existing is None:
            short = ShortCatalog(
                video_id=vid,
                catalog_number=compute_mm_dv_number(vid),
                channel_id=None,
                channel_title=channel_title,
                raw_title=f"{title} #shorts",
                clean_title=title,
                theme=theme,
                tag=tag,
                status=ShortStatus.ACTIVE.value,
                current_rarity=rarity,
                view_count=views,
                like_count=int(views * 0.08),
                comment_count=420,
                engagement_rate=0.08,
                duration_sec=28,
                published_at=pulled_at - timedelta(days=30),
                stats_updated_at=pulled_at,
                is_dev_simulation=True,
            )
            session.add(short)
            await session.flush()
            for copy_idx in range(copies):
                session.add(
                    UserCard(
                        user_id=user.id,
                        video_id=vid,
                        rarity_at_pull=rarity,
                        holo_variant=holo if copy_idx == 0 else HoloVariant.NONE.value,
                        pulled_at=pulled_at,
                    )
                )
    await session.flush()
    return ids


async def simulate_dev_tape_report(
    session: AsyncSession,
    *,
    payload: DevSimulateRefreshRequest,
    fallback_user: User | None = None,
) -> dict:
    """
    Dev-only simulation of Catalog Refresh & Tape Report on a test account WITHOUT touching
    any real `shorts_catalog` row (`is_dev_simulation = True` sandboxed rows only).
    Covers:
    - Multi-level rarity upgrade (Common -> Rare, +2 levels) + duplicate card (`×2`)
    - 7-day suspension rule (1st fail -> suspended; refresh <7d -> still suspended; >=7d -> ERASED)
    - Push notification (with optional simulated local hour to test 22h-9h -> 9h rule)
    - Pending Tape Report ready for front-end playback before HOME
    """
    settings = get_settings()
    if settings.APP_ENV == "production":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dev simulation is disabled in production.",
        )

    user = await _resolve_dev_simulation_user(
        session, payload=payload, fallback_user=fallback_user
    )
    if payload.timezone:
        user.timezone = resolve_user_zoneinfo(payload.timezone).key
    elif not user.timezone:
        user.timezone = "Europe/Paris"

    base_now = datetime.now(timezone.utc)
    if payload.simulated_local_hour is not None:
        tz = resolve_user_zoneinfo(user.timezone)
        local_dt = base_now.astimezone(tz).replace(
            hour=payload.simulated_local_hour, minute=15, second=0, microsecond=0
        )
        sim_now = local_dt.astimezone(timezone.utc)
    else:
        sim_now = base_now

    if payload.scenario == "cleanup":
        removed = await _cleanup_sim_shorts_for_user(session, user)
        await session.commit()
        return {
            "scenario": "cleanup",
            "target_user_id": str(user.id),
            "target_username": user.username,
            "removed_simulation_shorts": removed,
        }

    ids = _sim_video_ids_for_user(user.id)

    if payload.scenario in ("full_tape_report", "multi_level_upgrade", "erase_with_7d_rule"):
        await _cleanup_sim_shorts_for_user(session, user)
        pulled_at = sim_now - timedelta(days=12)
        user.last_tape_report_seen_at = pulled_at
        await _ensure_sim_shorts_and_cards(session, user=user, pulled_at=pulled_at)

    runs_out: list[dict] = []
    seven_day_trace: dict[str, str] = {}

    if payload.scenario == "multi_level_upgrade":
        run = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=[ids["jump"]],
            mock_videos={
                ids["jump"]: RefreshVideoSnapshot(
                    video_id=ids["jump"],
                    view_count=4_800_000,  # Common -> Rare (+2 levels)
                    like_count=390_000,
                    comment_count=1_900,
                )
            },
            now_override=sim_now,
            notes="Dev simulation: multi-level upgrade (Common -> Rare)",
        )
        runs_out.append(run.model_dump(mode="json"))

    elif payload.scenario in ("erase_with_7d_rule", "full_tape_report"):
        # Step A (T - 8 days): 1st failure -> suspended
        t1 = sim_now - timedelta(days=8)
        r1 = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=[ids["erased"]],
            mock_videos={},  # missing on YouTube
            now_override=t1,
            notes="Dev sim 1/3: 1st failure -> suspended",
        )
        s_after_1 = await session.get(ShortCatalog, ids["erased"])
        seven_day_trace["after_1st_fail_day_0"] = s_after_1.status if s_after_1 else "unknown"
        runs_out.append(r1.model_dump(mode="json"))

        # Step B (T - 5 days, i.e. +3 days < 7 days): still missing -> MUST stay suspended
        t2 = sim_now - timedelta(days=5)
        r2 = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=[ids["erased"]],
            mock_videos={},  # still missing
            now_override=t2,
            notes="Dev sim 2/3: +3 days (<7d) -> stays suspended",
        )
        s_after_2 = await session.get(ShortCatalog, ids["erased"])
        seven_day_trace["after_early_refresh_day_3"] = (
            s_after_2.status if s_after_2 else "unknown"
        )
        runs_out.append(r2.model_dump(mode="json"))

        # Step C (T = sim_now, i.e. +8 days >= 7 days): Lost Media + upgrades!
        target_ids = (
            [ids["erased"]]
            if payload.scenario == "erase_with_7d_rule"
            else [ids["erased"], ids["up1"], ids["up2"], ids["jump"]]
        )
        mock_step3: dict[str, RefreshVideoSnapshot] = {}
        if payload.scenario == "full_tape_report":
            mock_step3 = {
                ids["up1"]: RefreshVideoSnapshot(
                    video_id=ids["up1"],
                    view_count=900_000,  # Common -> Uncommon
                    like_count=72_000,
                    comment_count=510,
                ),
                ids["up2"]: RefreshVideoSnapshot(
                    video_id=ids["up2"],
                    view_count=3_600_000,  # Uncommon -> Rare (x2 copies)
                    like_count=290_000,
                    comment_count=1_200,
                ),
                ids["jump"]: RefreshVideoSnapshot(
                    video_id=ids["jump"],
                    view_count=5_200_000,  # Common -> Rare (+2 levels)
                    like_count=440_000,
                    comment_count=2_100,
                ),
            }
        r3 = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=target_ids,
            mock_videos=mock_step3,
            now_override=sim_now,
            notes="Dev sim 3/3: +8 days (>=7d) -> ERASED + upgrades",
        )
        s_after_3 = await session.get(ShortCatalog, ids["erased"])
        seven_day_trace["after_refresh_day_8"] = s_after_3.status if s_after_3 else "unknown"
        runs_out.append(r3.model_dump(mode="json"))

    elif payload.scenario == "step_1_suspend":
        await _cleanup_sim_shorts_for_user(session, user)
        pulled_at = sim_now - timedelta(days=12)
        user.last_tape_report_seen_at = pulled_at
        await _ensure_sim_shorts_and_cards(session, user=user, pulled_at=pulled_at)
        r1 = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=[ids["erased"]],
            mock_videos={},
            now_override=sim_now,
            notes="Dev sim step 1: 1st failure -> suspended",
        )
        s_cur = await session.get(ShortCatalog, ids["erased"])
        seven_day_trace["status"] = s_cur.status if s_cur else "unknown"
        runs_out.append(r1.model_dump(mode="json"))

    elif payload.scenario == "step_2_before_7d":
        await _ensure_sim_shorts_and_cards(
            session, user=user, pulled_at=sim_now - timedelta(days=12)
        )
        s_cur = await session.get(ShortCatalog, ids["erased"])
        if s_cur and s_cur.suspended_at:
            base_susp = (
                s_cur.suspended_at
                if s_cur.suspended_at.tzinfo
                else s_cur.suspended_at.replace(tzinfo=timezone.utc)
            )
            step_now = base_susp + timedelta(days=3)
        else:
            step_now = sim_now
        r2 = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=[ids["erased"]],
            mock_videos={},
            now_override=step_now,
            notes="Dev sim step 2: +3 days (<7d) -> stays suspended",
        )
        s_after = await session.get(ShortCatalog, ids["erased"])
        seven_day_trace["status"] = s_after.status if s_after else "unknown"
        runs_out.append(r2.model_dump(mode="json"))

    elif payload.scenario == "step_3_after_7d_erase":
        await _ensure_sim_shorts_and_cards(
            session, user=user, pulled_at=sim_now - timedelta(days=12)
        )
        s_cur = await session.get(ShortCatalog, ids["erased"])
        if s_cur and s_cur.suspended_at:
            base_susp = (
                s_cur.suspended_at
                if s_cur.suspended_at.tzinfo
                else s_cur.suspended_at.replace(tzinfo=timezone.utc)
            )
            step_now = base_susp + timedelta(days=8)
        else:
            step_now = sim_now
        r3 = await run_catalog_refresh(
            session,
            triggered_by="dev_simulation",
            is_simulation=True,
            only_video_ids=[ids["erased"]],
            mock_videos={},
            now_override=step_now,
            notes="Dev sim step 3: +8 days (>=7d) -> ERASED",
        )
        s_after = await session.get(ShortCatalog, ids["erased"])
        seven_day_trace["status"] = s_after.status if s_after else "unknown"
        runs_out.append(r3.model_dump(mode="json"))

    await session.refresh(user)
    report = await get_pending_tape_report(session, user=user)
    latest_push = (
        await session.execute(
            select(PushNotification)
            .where(PushNotification.user_id == user.id)
            .order_by(PushNotification.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()

    return {
        "scenario": payload.scenario,
        "target_user_id": str(user.id),
        "target_username": user.username,
        "timezone": user.timezone,
        "seven_day_trace": seven_day_trace,
        "refresh_runs": runs_out,
        "latest_push": PushNotificationOut.model_validate(latest_push).model_dump(mode="json")
        if latest_push
        else None,
        "pending_tape_report": report.model_dump(mode="json"),
    }
