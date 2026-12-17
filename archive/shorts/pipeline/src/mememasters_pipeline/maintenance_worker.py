"""
Catalog Refresh / Maintenance Worker (MANIFESTE_GAME_DESIGN.md §19):
- Triggered manually at launch (no automatic cron unless PIPELINE_AUTO_MAINTENANCE_ENABLED=true)
- Reads both `active` and `suspended` Shorts (`lost_media` is permanent and never re-entered)
- 1st missing / non-public failure -> `suspended` (`suspended_at` recorded; excluded from draws)
- Subsequent failure >= 7 days after `suspended_at` -> `lost_media` (`erased_at` recorded)
- Video back online while `suspended` -> returns to `active` pool
- Disabled embed or regional restriction -> `suspended` + `needs_curation_review = true` (NOT Lost Media)
- Upward-only rarity promotion (`compute_rarity`), change journal, open trade cancellation,
  Archivist badge tracking, and 1 push per refresh per player (22:00-09:00 local -> 09:00).
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from mememasters_pipeline.filters import CORE_GLOBAL_MARKETS
from mememasters_pipeline.harvester import (
    compute_rarity,
    load_rarity_thresholds,
)
from mememasters_pipeline.youtube_client import (
    MockYouTubeClient,
    YouTubeClient,
    YouTubeVideoMetadata,
)

MANIFESTE_7_RARITIES = (
    "common",
    "uncommon",
    "rare",
    "epic",
    "legendary",
    "mythic",
    "iconic",
)

RARITY_RANK: dict[str, int] = {
    "common": 0,
    "uncommon": 1,
    "rare": 2,
    "super_rare": 3,
    "epic": 3,
    "ultra_rare": 4,
    "legendary": 4,
    "mythic": 5,
    "iconic": 6,
}

RARITY_DISPLAY: dict[str, str] = {
    "common": "Common",
    "uncommon": "Uncommon",
    "rare": "Rare",
    "epic": "Epic",
    "legendary": "Legendary",
    "mythic": "Mythic",
    "iconic": "Iconic",
    "super_rare": "Epic",
    "ultra_rare": "Legendary",
}

GRACE_PERIOD_DAYS = 7


@dataclass
class MaintenanceStats:
    checked_shorts: int = 0
    stats_updated: int = 0
    rarity_promotions: int = 0
    early_pull_cards_created: int = 0
    newly_suspended: int = 0
    recovered_shorts: int = 0
    curation_flagged: int = 0
    lost_media_marked: int = 0
    cancelled_trades: int = 0
    pushes_queued: int = 0
    youtube_quota_units: int = 0


def _is_geo_restricted(meta: YouTubeVideoMetadata) -> bool:
    blocked_set = set(meta.blocked_regions or [])
    if CORE_GLOBAL_MARKETS.intersection(blocked_set) or len(blocked_set) >= 40:
        return True
    if meta.allowed_regions is not None:
        allowed_set = set(meta.allowed_regions)
        if not CORE_GLOBAL_MARKETS.issubset(allowed_set):
            return True
    return False


def _candidate_rarity_for_views(view_count: int, thresholds: dict[str, int]) -> str:
    if "epic" in thresholds and "super_rare" not in thresholds:
        for r in reversed(MANIFESTE_7_RARITIES):
            if view_count >= int(thresholds.get(r, 0)):
                return r
        return "common"
    return compute_rarity(view_count, thresholds)


def _compute_push_scheduled_for(now: datetime, tz_name: str | None) -> datetime:
    try:
        tz = ZoneInfo((tz_name or "").strip() or "Europe/Paris")
    except (ZoneInfoNotFoundError, KeyError, ValueError):
        tz = ZoneInfo("Europe/Paris")
    local_now = now.astimezone(tz)
    if 9 <= local_now.hour < 22:
        return now.astimezone(timezone.utc)
    target_day = (
        (local_now + timedelta(days=1)).date() if local_now.hour >= 22 else local_now.date()
    )
    return datetime(
        target_day.year, target_day.month, target_day.day, 9, 0, 0, tzinfo=tz
    ).astimezone(timezone.utc)


def _build_push_body(upgrades: list[dict], erasures: list[dict]) -> str:
    n = len(upgrades)
    m = len(erasures)
    if n == 1 and m == 0:
        u = upgrades[0]
        r_new = RARITY_DISPLAY.get(u["new_rarity"], u["new_rarity"].title())
        r_pull = RARITY_DISPLAY.get(u["lowest_pull"], u["lowest_pull"].title())
        return f"{u['title']} went {r_new}. You pulled it as {r_pull}."
    if n > 1 and m == 0:
        return f"{n} of your tapes leveled up."
    if n == 0 and m == 1:
        return f"One of your tapes was erased. {int(erasures[0]['copies_left'])} copies left."
    if n == 0 and m > 1:
        return f"{m} of your tapes were erased."
    return f"Tape report: {n} up, {m} erased."


async def _has_column(session: AsyncSession, table_name: str, col_name: str) -> bool:
    res = await session.execute(
        text(
            """
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = :t AND column_name = :c
            """
        ),
        {"t": table_name, "c": col_name},
    )
    return res.first() is not None


async def _has_table(session: AsyncSession, table_name: str) -> bool:
    res = await session.execute(
        text("SELECT to_regclass(:reg)"),
        {"reg": f"public.{table_name}"},
    )
    return bool(res.scalar())


async def _cancel_open_trades_sql(
    session: AsyncSession,
    *,
    video_id: str,
    change_type: str,
    now: datetime,
) -> tuple[int, int]:
    suffix = "tape erased" if change_type == "erased" else "rarity leveled up"
    trade_rows = (
        await session.execute(
            text(
                """
                SELECT id, share_code, initiator_user_id, initiator_card_id,
                       recipient_user_id, recipient_card_id
                FROM trades
                WHERE status IN ('open', 'pending_confirm')
                  AND (
                    desired_video_id = :vid
                    OR initiator_card_id IN (SELECT id FROM user_cards WHERE video_id = :vid)
                    OR recipient_card_id IN (SELECT id FROM user_cards WHERE video_id = :vid)
                  )
                FOR UPDATE
                """
            ),
            {"vid": video_id},
        )
    ).fetchall()

    cancelled = 0
    notifs = 0
    for tid, share_code, init_uid, init_cid, recip_uid, recip_cid in trade_rows:
        await session.execute(
            text("UPDATE trades SET status = 'cancelled' WHERE id = :tid"),
            {"tid": tid},
        )
        card_ids = [cid for cid in (init_cid, recip_cid) if cid is not None]
        if card_ids:
            await session.execute(
                text(
                    """
                    UPDATE user_cards
                    SET locked_by_trade_id = NULL
                    WHERE id = ANY(:cids) AND locked_by_trade_id = :tid
                    """
                ),
                {"cids": card_ids, "tid": tid},
            )
        cancelled += 1
        participants = [init_uid]
        if recip_uid and recip_uid != init_uid:
            participants.append(recip_uid)
        for uid in participants:
            await session.execute(
                text(
                    """
                    INSERT INTO notifications (
                        id, user_id, kind, title, body, link_path, video_id, is_read, created_at
                    ) VALUES (
                        :id, :uid, 'trade_offer', 'Swap cancelled', :body, '/swap', :vid, false, :now
                    )
                    """
                ),
                {
                    "id": uuid.uuid4(),
                    "uid": uid,
                    "body": f"Swap {share_code} cancelled · {suffix}",
                    "vid": video_id,
                    "now": now,
                },
            )
            notifs += 1
    return cancelled, notifs


async def run_weekly_maintenance(
    session: AsyncSession,
    youtube_client: YouTubeClient | MockYouTubeClient,
    batch_size: int = 50,
    *,
    now_override: datetime | None = None,
    only_video_ids: list[str] | None = None,
) -> MaintenanceStats:
    stats = MaintenanceStats()
    thresholds = await load_rarity_thresholds(session)
    now = now_override or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)

    has_suspended_cols = await _has_column(session, "shorts_catalog", "suspended_at")
    has_refresh_tables = await _has_table(session, "catalog_refresh_runs")
    run_id = uuid.uuid4()

    if has_refresh_tables:
        await session.execute(
            text(
                """
                INSERT INTO catalog_refresh_runs (
                    id, triggered_by, is_simulation, started_at,
                    checked_shorts, stats_updated, rarity_promotions,
                    newly_suspended, recovered_shorts, curation_flagged,
                    lost_media_marked, cancelled_trades, notifications_created,
                    pushes_queued, youtube_quota_units
                ) VALUES (
                    :id, 'cli', false, :now,
                    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0
                )
                """
            ),
            {"id": run_id, "now": now},
        )

    if has_suspended_cols:
        where_extra = (
            "AND is_dev_simulation = false"
            if only_video_ids is None
            else "AND video_id = ANY(:vids)"
        )
        params: dict = {}
        if only_video_ids is not None:
            params["vids"] = only_video_ids
        rows = await session.execute(
            text(
                f"""
                SELECT video_id, current_rarity, status, suspended_at, suspension_reason,
                       needs_curation_review, clean_title
                FROM shorts_catalog
                WHERE status IN ('active', 'suspended') {where_extra}
                ORDER BY stats_updated_at ASC
                """
            ),
            params,
        )
    else:
        rows = await session.execute(
            text(
                """
                SELECT video_id, current_rarity, status, NULL AS suspended_at,
                       NULL AS suspension_reason, false AS needs_curation_review, clean_title
                FROM shorts_catalog
                WHERE status IN ('active', 'suspended')
                ORDER BY stats_updated_at ASC
                """
            )
        )

    candidates = rows.fetchall()
    if not candidates:
        if has_refresh_tables:
            await session.execute(
                text("UPDATE catalog_refresh_runs SET completed_at = :now WHERE id = :id"),
                {"now": now, "id": run_id},
            )
            await session.commit()
        return stats

    erased_events: list[tuple[str, str]] = []
    upgraded_events: list[tuple[str, str, str, str]] = []

    for idx in range(0, len(candidates), batch_size):
        chunk = candidates[idx : idx + batch_size]
        ids = [r[0] for r in chunk]
        row_map = {r[0]: r for r in chunk}

        meta_map = await youtube_client.get_videos_batch(ids, fetch_comments=False)

        for vid in ids:
            stats.checked_shorts += 1
            _, old_rarity, cur_status, susp_at, susp_reason, needs_rev, clean_title = row_map[vid]
            meta = meta_map.get(vid)

            # 1. Missing or non-public -> Suspension on 1st fail, Lost Media only >= 7 days later
            if meta is None or meta.privacy_status != "public":
                reason = "missing" if meta is None else "privacy"
                was_curation_only = susp_reason in ("embed_disabled", "geo_restricted")

                if cur_status == "active" or was_curation_only or not has_suspended_cols:
                    if has_suspended_cols:
                        await session.execute(
                            text(
                                """
                                UPDATE shorts_catalog
                                SET status = 'suspended',
                                    suspended_at = :now,
                                    suspension_reason = :reason,
                                    needs_curation_review = false,
                                    stats_updated_at = :now
                                WHERE video_id = :vid
                                """
                            ),
                            {"vid": vid, "now": now, "reason": reason},
                        )
                    else:
                        await session.execute(
                            text(
                                """
                                UPDATE shorts_catalog
                                SET status = 'suspended', stats_updated_at = :now
                                WHERE video_id = :vid
                                """
                            ),
                            {"vid": vid, "now": now},
                        )
                    stats.newly_suspended += 1
                    continue

                if susp_at is None:
                    await session.execute(
                        text(
                            """
                            UPDATE shorts_catalog
                            SET suspended_at = :now, suspension_reason = :reason, stats_updated_at = :now
                            WHERE video_id = :vid
                            """
                        ),
                        {"vid": vid, "now": now, "reason": reason},
                    )
                    continue

                susp_dt = (
                    susp_at
                    if susp_at.tzinfo is not None
                    else susp_at.replace(tzinfo=timezone.utc)
                )
                if now - susp_dt < timedelta(days=GRACE_PERIOD_DAYS):
                    await session.execute(
                        text(
                            """
                            UPDATE shorts_catalog
                            SET suspension_reason = :reason, stats_updated_at = :now
                            WHERE video_id = :vid
                            """
                        ),
                        {"vid": vid, "now": now, "reason": reason},
                    )
                    continue

                await session.execute(
                    text(
                        """
                        UPDATE shorts_catalog
                        SET status = 'lost_media',
                            erased_at = :now,
                            needs_curation_review = false,
                            stats_updated_at = :now
                        WHERE video_id = :vid
                        """
                    ),
                    {"vid": vid, "now": now},
                )
                stats.lost_media_marked += 1
                erased_events.append((vid, old_rarity))
                continue

            # 2. Embed disabled or geo-restricted -> Curation review (NEVER Lost Media)
            if not meta.embeddable or _is_geo_restricted(meta):
                c_reason = "embed_disabled" if not meta.embeddable else "geo_restricted"
                if cur_status == "active":
                    stats.newly_suspended += 1
                if not (cur_status == "suspended" and needs_rev and susp_reason == c_reason):
                    stats.curation_flagged += 1
                if has_suspended_cols:
                    await session.execute(
                        text(
                            """
                            UPDATE shorts_catalog
                            SET status = 'suspended',
                                suspended_at = COALESCE(suspended_at, :now),
                                suspension_reason = :reason,
                                needs_curation_review = true,
                                stats_updated_at = :now
                            WHERE video_id = :vid
                            """
                        ),
                        {"vid": vid, "now": now, "reason": c_reason},
                    )
                else:
                    await session.execute(
                        text(
                            """
                            UPDATE shorts_catalog
                            SET status = 'suspended', stats_updated_at = :now
                            WHERE video_id = :vid
                            """
                        ),
                        {"vid": vid, "now": now},
                    )
                continue

            # 3. Healthy video -> recover if previously suspended, then update stats & rarity
            if cur_status == "suspended":
                stats.recovered_shorts += 1

            candidate_rarity = _candidate_rarity_for_views(meta.view_count, thresholds)
            if RARITY_RANK.get(candidate_rarity, 0) > RARITY_RANK.get(old_rarity, 0):
                new_rarity = candidate_rarity
                stats.rarity_promotions += 1

                ep_res = await session.execute(
                    text(
                        """
                        SELECT COUNT(*)
                        FROM user_cards
                        WHERE video_id = :vid AND is_recycled = false AND rarity_at_pull != :new_rarity
                        """
                    ),
                    {"vid": vid, "new_rarity": new_rarity},
                )
                stats.early_pull_cards_created += int(ep_res.scalar() or 0)
                upgraded_events.append((vid, old_rarity, new_rarity, clean_title or vid))
            else:
                new_rarity = old_rarity

            if has_suspended_cols:
                await session.execute(
                    text(
                        """
                        UPDATE shorts_catalog
                        SET status = 'active',
                            suspended_at = NULL,
                            suspension_reason = NULL,
                            needs_curation_review = false,
                            view_count = :views,
                            like_count = :likes,
                            comment_count = :comments,
                            engagement_rate = :eng,
                            current_rarity = :rarity,
                            stats_updated_at = :now
                        WHERE video_id = :vid
                        """
                    ),
                    {
                        "vid": vid,
                        "views": meta.view_count,
                        "likes": meta.like_count,
                        "comments": meta.comment_count,
                        "eng": round(meta.engagement_rate, 6),
                        "rarity": new_rarity,
                        "now": now,
                    },
                )
            else:
                await session.execute(
                    text(
                        """
                        UPDATE shorts_catalog
                        SET status = 'active',
                            view_count = :views,
                            like_count = :likes,
                            comment_count = :comments,
                            engagement_rate = :eng,
                            current_rarity = :rarity,
                            stats_updated_at = :now
                        WHERE video_id = :vid
                        """
                    ),
                    {
                        "vid": vid,
                        "views": meta.view_count,
                        "likes": meta.like_count,
                        "comments": meta.comment_count,
                        "eng": round(meta.engagement_rate, 6),
                        "rarity": new_rarity,
                        "now": now,
                    },
                )
            stats.stats_updated += 1

    notif_created = 0
    if has_refresh_tables and (erased_events or upgraded_events):
        user_upgrades: dict[uuid.UUID, list[dict]] = defaultdict(list)
        user_erasures: dict[uuid.UUID, list[dict]] = defaultdict(list)

        for vid, rar in erased_events:
            cnt_res = await session.execute(
                text(
                    "SELECT COUNT(*) FROM user_cards WHERE video_id = :vid AND is_recycled = false"
                ),
                {"vid": vid},
            )
            copies_left = int(cnt_res.scalar() or 0)
            await session.execute(
                text(
                    """
                    INSERT INTO card_change_log (
                        id, refresh_run_id, video_id, change_type, old_rarity, new_rarity,
                        copies_at_change, changed_at
                    ) VALUES (
                        :id, :run_id, :vid, 'erased', :rar, :rar, :copies, :now
                    )
                    """
                ),
                {
                    "id": uuid.uuid4(),
                    "run_id": run_id,
                    "vid": vid,
                    "rar": rar,
                    "copies": copies_left,
                    "now": now,
                },
            )
            c_tr, c_nt = await _cancel_open_trades_sql(
                session, video_id=vid, change_type="erased", now=now
            )
            stats.cancelled_trades += c_tr
            notif_created += c_nt

            owners = (
                await session.execute(
                    text(
                        """
                        SELECT id, user_id FROM user_cards
                        WHERE video_id = :vid AND is_recycled = false
                        ORDER BY pulled_at ASC
                        """
                    ),
                    {"vid": vid},
                )
            ).fetchall()
            seen_u: set[uuid.UUID] = set()
            for card_id, uid in owners:
                if uid in seen_u:
                    continue
                seen_u.add(uid)
                await session.execute(
                    text(
                        """
                        INSERT INTO user_lost_media_archive (user_id, video_id, first_owned_at)
                        VALUES (:uid, :vid, :now)
                        ON CONFLICT (user_id, video_id) DO NOTHING
                        """
                    ),
                    {"uid": uid, "vid": vid, "now": now},
                )
                await session.execute(
                    text(
                        """
                        INSERT INTO notifications (
                            id, user_id, kind, title, body, link_path, video_id, is_read, created_at
                        ) VALUES (
                            :id, :uid, 'lost_media', 'LOST MEDIA', :body, :link, :vid, false, :now
                        )
                        """
                    ),
                    {
                        "id": uuid.uuid4(),
                        "uid": uid,
                        "body": f"Tape erased · {copies_left} copies left",
                        "link": f"/tape/{card_id}",
                        "vid": vid,
                        "now": now,
                    },
                )
                notif_created += 1
                user_erasures[uid].append({"video_id": vid, "copies_left": copies_left})

        for vid, old_r, new_r, title in upgraded_events:
            cnt_res = await session.execute(
                text(
                    "SELECT COUNT(*) FROM user_cards WHERE video_id = :vid AND is_recycled = false"
                ),
                {"vid": vid},
            )
            copies_left = int(cnt_res.scalar() or 0)
            await session.execute(
                text(
                    """
                    INSERT INTO card_change_log (
                        id, refresh_run_id, video_id, change_type, old_rarity, new_rarity,
                        copies_at_change, changed_at
                    ) VALUES (
                        :id, :run_id, :vid, 'upgrade', :old_r, :new_r, :copies, :now
                    )
                    """
                ),
                {
                    "id": uuid.uuid4(),
                    "run_id": run_id,
                    "vid": vid,
                    "old_r": old_r,
                    "new_r": new_r,
                    "copies": copies_left,
                    "now": now,
                },
            )
            c_tr, c_nt = await _cancel_open_trades_sql(
                session, video_id=vid, change_type="upgrade", now=now
            )
            stats.cancelled_trades += c_tr
            notif_created += c_nt

            owners = (
                await session.execute(
                    text(
                        """
                        SELECT id, user_id, rarity_at_pull FROM user_cards
                        WHERE video_id = :vid AND is_recycled = false
                        ORDER BY pulled_at ASC
                        """
                    ),
                    {"vid": vid},
                )
            ).fetchall()
            cards_by_u: dict[uuid.UUID, list[tuple[uuid.UUID, str]]] = defaultdict(list)
            for cid, uid, r_pull in owners:
                cards_by_u[uid].append((cid, r_pull))
            for uid, c_list in cards_by_u.items():
                lowest_pull = min((r for _, r in c_list), key=lambda r: RARITY_RANK.get(r, 0))
                primary_cid = c_list[0][0]
                r_new_up = RARITY_DISPLAY.get(new_r, new_r.title()).upper()
                r_pull_up = RARITY_DISPLAY.get(lowest_pull, lowest_pull.title()).upper()
                await session.execute(
                    text(
                        """
                        INSERT INTO notifications (
                            id, user_id, kind, title, body, link_path, video_id, is_read, created_at
                        ) VALUES (
                            :id, :uid, 'early_pull', 'EARLY PULL', :body, :link, :vid, false, :now
                        )
                        """
                    ),
                    {
                        "id": uuid.uuid4(),
                        "uid": uid,
                        "body": f"{title} → {r_new_up} · pulled as {r_pull_up}",
                        "link": f"/tape/{primary_cid}",
                        "vid": vid,
                        "now": now,
                    },
                )
                notif_created += 1
                user_upgrades[uid].append(
                    {
                        "video_id": vid,
                        "title": title,
                        "new_rarity": new_r,
                        "lowest_pull": lowest_pull,
                    }
                )

        all_uids = list(set(user_upgrades.keys()) | set(user_erasures.keys()))
        if all_uids:
            u_rows = (
                await session.execute(
                    text("SELECT id, timezone FROM users WHERE id = ANY(:uids)"),
                    {"uids": all_uids},
                )
            ).fetchall()
            tz_map = {r[0]: r[1] for r in u_rows}
            for uid in all_uids:
                sched = _compute_push_scheduled_for(now, tz_map.get(uid))
                is_imm = sched <= now
                body = _build_push_body(user_upgrades.get(uid, []), user_erasures.get(uid, []))
                await session.execute(
                    text(
                        """
                        INSERT INTO push_notifications (
                            id, user_id, refresh_run_id, kind, title, body,
                            target_url, status, scheduled_for, sent_at, created_at
                        ) VALUES (
                            :id, :uid, :run_id, 'tape_report', 'MemeMasters', :body,
                            '/?source=tape_report_push', :status, :sched, :sent_at, :now
                        )
                        """
                    ),
                    {
                        "id": uuid.uuid4(),
                        "uid": uid,
                        "run_id": run_id,
                        "body": body,
                        "status": "sent" if is_imm else "queued",
                        "sched": sched,
                        "sent_at": now if is_imm else None,
                        "now": now,
                    },
                )
                stats.pushes_queued += 1

    stats.youtube_quota_units = youtube_client.quota.units_used

    if has_refresh_tables:
        await session.execute(
            text(
                """
                UPDATE catalog_refresh_runs
                SET completed_at = :now,
                    checked_shorts = :checked,
                    stats_updated = :updated,
                    rarity_promotions = :promos,
                    newly_suspended = :susp,
                    recovered_shorts = :recov,
                    curation_flagged = :cur,
                    lost_media_marked = :lost,
                    cancelled_trades = :canc,
                    notifications_created = :notifs,
                    pushes_queued = :pushes,
                    youtube_quota_units = :quota
                WHERE id = :id
                """
            ),
            {
                "id": run_id,
                "now": now,
                "checked": stats.checked_shorts,
                "updated": stats.stats_updated,
                "promos": stats.rarity_promotions,
                "susp": stats.newly_suspended,
                "recov": stats.recovered_shorts,
                "cur": stats.curation_flagged,
                "lost": stats.lost_media_marked,
                "canc": stats.cancelled_trades,
                "notifs": notif_created,
                "pushes": stats.pushes_queued,
                "quota": stats.youtube_quota_units,
            },
        )

    await session.commit()
    return stats
