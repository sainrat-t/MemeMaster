"""
Tape Report, Lost Media lifecycle helpers, Push Quiet Hours (22h-9h local -> 9h),
Open Trade Cancellation & Archivist Badge service (MANIFESTE_GAME_DESIGN.md §19).
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Iterable
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.constants import (
    CardChangeType,
    HoloVariant,
    RARITY_RANK,
    ShortStatus,
    TradeStatus,
)
from app.core.game_config import get_all_game_configs
from app.models.catalog import CardChangeLog, ShortCatalog
from app.models.game import Trade, UserCard
from app.models.lineup import LineupScore, WeeklyTapeReportRun
from app.models.social import (
    CardTradeHistory,
    HallOfFameEntry,
    MysteryTradeEntry,
    Notification,
    PushNotification,
    PushSubscription,
)
from app.models.user import User
from app.schemas import (
    PushNotificationOut,
    PushSubscriptionIn,
    TapeReportItemOut,
    TapeReportOut,
)
from app.services.card_presenter import serialize_user_card

DEFAULT_PLAYER_TIMEZONE = "Europe/Paris"

EXTENDED_RARITY_RANK: dict[str, int] = {
    **RARITY_RANK,
    "super_rare": RARITY_RANK["epic"],
    "ultra_rare": RARITY_RANK["legendary"],
}

RARITY_DISPLAY_NAMES: dict[str, str] = {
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

HOLO_SORT_PRIORITY: dict[str, int] = {
    HoloVariant.NONE.value: 0,
    HoloVariant.HOLO_FOIL.value: 1,
    HoloVariant.HOLO_PRISMATIC.value: 2,
    HoloVariant.HOLO_GOLD.value: 3,
    HoloVariant.HOLO_GLITCH.value: 4,
}


def rarity_title_case(rarity: str) -> str:
    return RARITY_DISPLAY_NAMES.get((rarity or "").strip().lower(), rarity.title())


def rarity_upper(rarity: str) -> str:
    return rarity_title_case(rarity).upper()


def resolve_user_zoneinfo(tz_name: str | None) -> ZoneInfo:
    candidate = (tz_name or "").strip() or DEFAULT_PLAYER_TIMEZONE
    try:
        return ZoneInfo(candidate)
    except (ZoneInfoNotFoundError, KeyError, ValueError):
        return ZoneInfo(DEFAULT_PLAYER_TIMEZONE)


def compute_push_scheduled_for(now: datetime, user_timezone: str | None) -> datetime:
    """
    Manifeste §19.4:
    Sent at the end of the refresh, never at night: between 22:00 and 09:00 (player local time),
    it leaves at 09:00 local time.
    """
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    tz = resolve_user_zoneinfo(user_timezone)
    local_now = now.astimezone(tz)

    if 9 <= local_now.hour < 22:
        return now.astimezone(timezone.utc)

    if local_now.hour >= 22:
        target_day = (local_now + timedelta(days=1)).date()
    else:
        target_day = local_now.date()

    local_morning = datetime(
        target_day.year,
        target_day.month,
        target_day.day,
        9,
        0,
        0,
        tzinfo=tz,
    )
    return local_morning.astimezone(timezone.utc)


def build_tape_report_push_body(
    upgrades: list[dict],
    erasures: list[dict],
) -> str:
    """
    Exact verbatim push strings from MANIFESTE_GAME_DESIGN.md §19.4 & tape-report.html.
    An erasure push NEVER cites the title.
    """
    n = len(upgrades)
    m = len(erasures)
    if n == 1 and m == 0:
        u = upgrades[0]
        return (
            f"{u['title']} went {rarity_title_case(u['new_rarity'])}. "
            f"You pulled it as {rarity_title_case(u['lowest_pull_rarity'])}."
        )
    if n > 1 and m == 0:
        return f"{n} of your tapes leveled up."
    if n == 0 and m == 1:
        e = erasures[0]
        return f"One of your tapes was erased. {int(e['copies_left'])} copies left."
    if n == 0 and m > 1:
        return f"{m} of your tapes were erased."
    return f"Tape report: {n} up, {m} erased."


def build_upgrade_notification_body(
    title: str,
    new_rarity: str,
    lowest_pull_rarity: str,
) -> str:
    """Exact verbatim Notification line (§19.4): `{title} → {RARITY} · pulled as {RARITY}`."""
    return f"{title} → {rarity_upper(new_rarity)} · pulled as {rarity_upper(lowest_pull_rarity)}"


def build_erased_notification_body(copies_left: int) -> str:
    """Exact verbatim Notification line (§19.4): `Tape erased · {N} copies left` (never cites title)."""
    return f"Tape erased · {int(copies_left)} copies left"


async def get_copies_left_map(
    session: AsyncSession,
    video_ids: Iterable[str],
) -> dict[str, int]:
    unique_ids = list({v for v in video_ids if v})
    if not unique_ids:
        return {}
    rows = (
        await session.execute(
            select(UserCard.video_id, func.count(UserCard.id))
            .where(
                UserCard.video_id.in_(unique_ids),
                UserCard.is_recycled.is_(False),
            )
            .group_by(UserCard.video_id)
        )
    ).all()
    out = {vid: 0 for vid in unique_ids}
    for vid, cnt in rows:
        out[vid] = int(cnt)
    return out


async def cancel_open_trades_for_video(
    session: AsyncSession,
    *,
    video_id: str,
    change_type: str,
    now: datetime | None = None,
) -> tuple[int, int]:
    """
    Manifeste §19.2 & §19.3:
    Cancels all open / pending_confirm direct 1v1 trades and unmatched Mystery Swap entries
    involving `video_id`, unlocks locked cards, and notifies affected participants.
    Never cites the card's title on erasure.
    Returns `(cancelled_trades_count, notifications_created_count)`.
    """
    ref_now = now or datetime.now(timezone.utc)
    cancelled_count = 0
    notif_count = 0

    # Find user_card IDs for this video_id that might be locked in trades
    card_ids_subq = select(UserCard.id).where(UserCard.video_id == video_id)

    trades = (
        await session.execute(
            select(Trade)
            .where(
                Trade.status.in_([TradeStatus.OPEN.value, TradeStatus.PENDING_CONFIRM.value]),
                or_(
                    Trade.initiator_card_id.in_(card_ids_subq),
                    Trade.recipient_card_id.in_(card_ids_subq),
                    Trade.desired_video_id == video_id,
                ),
            )
            .with_for_update()
        )
    ).scalars().all()

    reason_suffix = (
        "une cassette a disparu du jeu"
        if change_type == CardChangeType.ERASED.value
        else "une cassette a changé de rareté"
    )

    for trade in trades:
        locked_ids = [
            cid for cid in (trade.initiator_card_id, trade.recipient_card_id) if cid is not None
        ]
        if locked_ids:
            locked_cards = (
                await session.execute(
                    select(UserCard)
                    .where(UserCard.id.in_(sorted(locked_ids, key=str)))
                    .order_by(UserCard.id)
                    .with_for_update(of=UserCard)
                )
            ).scalars().all()
            for c in locked_cards:
                if c.locked_by_trade_id == trade.id:
                    c.locked_by_trade_id = None

        trade.status = TradeStatus.CANCELLED.value
        cancelled_count += 1

        participants = [trade.initiator_user_id]
        if trade.recipient_user_id and trade.recipient_user_id != trade.initiator_user_id:
            participants.append(trade.recipient_user_id)

        for uid in participants:
            session.add(
                Notification(
                    user_id=uid,
                    kind="trade_offer",
                    title="Échange annulé",
                    body=f"Échange {trade.share_code} annulé : {reason_suffix}.",
                    link_path="/swap",
                    video_id=video_id,
                    created_at=ref_now,
                )
            )
            notif_count += 1

    # Also cancel unmatched Mystery Swap entries queued for this video_id
    mystery_rows = (
        await session.execute(
            select(MysteryTradeEntry)
            .where(
                MysteryTradeEntry.matched_at.is_(None),
                MysteryTradeEntry.user_card_id.in_(card_ids_subq),
            )
            .with_for_update()
        )
    ).scalars().all()

    for entry in mystery_rows:
        m_card = (
            await session.execute(
                select(UserCard).where(UserCard.id == entry.user_card_id).with_for_update(of=UserCard)
            )
        ).scalar_one_or_none()
        if m_card and m_card.locked_by_trade_id == entry.id:
            m_card.locked_by_trade_id = None
        session.add(
            Notification(
                user_id=entry.user_id,
                kind="trade_offer",
                title="Échange à l'aveugle annulé",
                body=f"Ta cassette est revenue dans ta Vidéothèque : {reason_suffix}.",
                link_path="/swap",
                video_id=video_id,
                created_at=ref_now,
            )
        )
        await session.delete(entry)
        cancelled_count += 1
        notif_count += 1

    return cancelled_count, notif_count


async def prepare_youtube_data_purge_for_lost_media(
    session: AsyncSession,
    *,
    video_id: str,
    copies_left: int = 0,
    force_execute: bool = False,
    scrub_channel_id: bool = False,
) -> bool:
    """
    Prepared YouTube API data erasure for Lost Media (Developer Policies III.E.4).
    STRICT GUARD: Disabled by default (`YOUTUBE_DATA_PURGE_ENABLED=False` and
    `feature_flags.youtube_lost_media_db_purge_enabled=False`) until Thibaut & legal confirm
    exact retention rules and ID handling.
    While disabled, API serializers mask all YouTube fields for `status == 'lost_media'` without
    destroying database rows prematurely.
    """
    settings = get_settings()
    configs = await get_all_game_configs(session)
    flag_enabled = bool(
        configs.get("feature_flags", {}).get("youtube_lost_media_db_purge_enabled", False)
    )
    if not (force_execute or settings.YOUTUBE_DATA_PURGE_ENABLED or flag_enabled):
        return False

    short = await session.get(ShortCatalog, video_id)
    if short is None:
        return False

    short.raw_title = ""
    short.clean_title = ""
    short.channel_title = ""
    if scrub_channel_id:
        short.channel_id = None
    short.view_count = 0
    short.like_count = 0
    short.comment_count = 0
    short.engagement_rate = 0.0
    short.duration_sec = 0
    if isinstance(short.ai_verdict_json, dict):
        sanitized_verdict = {
            k: v
            for k, v in short.ai_verdict_json.items()
            if k not in ("clean_title", "title", "channel_title", "description", "top_comments")
        }
        short.ai_verdict_json = sanitized_verdict

    await session.execute(
        update(HallOfFameEntry)
        .where(HallOfFameEntry.video_id == video_id)
        .values(card_title="")
    )
    await session.execute(
        update(Notification)
        .where(
            Notification.video_id == video_id,
            Notification.kind.in_(["early_pull", "submission_votes"]),
        )
        .values(
            title="LOST MEDIA",
            body=build_erased_notification_body(copies_left),
        )
    )
    return True


async def dispatch_due_push_notifications(
    session: AsyncSession,
    *,
    now: datetime | None = None,
) -> int:
    """
    Marks queued push notifications whose `scheduled_for <= now` as sent (and ready for VAPID
    delivery hook). Deferred night-time pushes (22:00-09:00 local) remain `queued` until 09:00.
    """
    ref_now = now or datetime.now(timezone.utc)
    due_rows = (
        await session.execute(
            select(PushNotification)
            .where(
                PushNotification.status == "queued",
                PushNotification.scheduled_for <= ref_now,
            )
            .with_for_update(skip_locked=True)
        )
    ).scalars().all()

    for p in due_rows:
        p.status = "sent"
        p.sent_at = ref_now

    return len(due_rows)


async def upsert_push_subscription(
    session: AsyncSession,
    *,
    user: User,
    payload: PushSubscriptionIn,
) -> dict:
    if payload.timezone:
        # Validate and persist player's IANA timezone
        tz = resolve_user_zoneinfo(payload.timezone)
        user.timezone = tz.key

    existing = (
        await session.execute(
            select(PushSubscription).where(PushSubscription.endpoint == payload.endpoint)
        )
    ).scalar_one_or_none()

    if existing is None:
        sub = PushSubscription(
            user_id=user.id,
            endpoint=payload.endpoint,
            p256dh=payload.p256dh,
            auth=payload.auth,
            user_agent=payload.user_agent,
        )
        session.add(sub)
    else:
        existing.user_id = user.id
        existing.p256dh = payload.p256dh
        existing.auth = payload.auth
        existing.user_agent = payload.user_agent

    prefs = dict(user.preferences_json or {})
    prefs["notifications_enabled"] = True
    user.preferences_json = prefs

    await session.commit()
    return {"subscribed": True, "timezone": user.timezone or DEFAULT_PLAYER_TIMEZONE}


async def delete_push_subscription(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    endpoint: str | None = None,
) -> int:
    stmt = delete(PushSubscription).where(PushSubscription.user_id == user_id)
    if endpoint:
        stmt = stmt.where(PushSubscription.endpoint == endpoint)
    res = await session.execute(stmt)
    await session.commit()
    return int(res.rowcount or 0)


async def list_user_push_outbox(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    limit: int = 20,
) -> list[PushNotificationOut]:
    rows = (
        await session.execute(
            select(PushNotification)
            .where(PushNotification.user_id == user_id)
            .order_by(PushNotification.created_at.desc())
            .limit(limit)
        )
    ).scalars().all()
    return [PushNotificationOut.model_validate(r) for r in rows]


async def _find_pending_cinema_week_for_user(
    session: AsyncSession,
    *,
    user: User,
    cards: list[UserCard],
) -> tuple[str | None, datetime | None, int, int]:
    """Check whether the latest published Cinema WeeklyTapeReportRun is unseen and relevant to `user`."""
    seen_cutoff = user.last_tape_report_seen_at
    run_stmt = (
        select(WeeklyTapeReportRun)
        .where(
            WeeklyTapeReportRun.status == "published",
            WeeklyTapeReportRun.published_at.is_not(None),
        )
        .order_by(WeeklyTapeReportRun.published_at.desc())
        .limit(1)
    )
    latest_run = (await session.execute(run_stmt)).scalar_one_or_none()
    if latest_run is None or latest_run.published_at is None:
        return None, None, 0, 0

    pub_at = latest_run.published_at
    if pub_at.tzinfo is None:
        pub_at = pub_at.replace(tzinfo=timezone.utc)
    if seen_cutoff is not None:
        cutoff_utc = (
            seen_cutoff if seen_cutoff.tzinfo is not None else seen_cutoff.replace(tzinfo=timezone.utc)
        )
        if pub_at <= cutoff_utc:
            return None, None, 0, 0

    has_score = (
        await session.execute(
            select(LineupScore.id).where(
                LineupScore.user_id == user.id,
                LineupScore.week_key == latest_run.week_key,
                LineupScore.is_published.is_(True),
            )
        )
    ).scalar_one_or_none() is not None

    pre_pub_film_ids: set[str] = set()
    pre_pub_video_ids: set[str] = set()
    for c in cards:
        pulled_utc = (
            c.pulled_at if c.pulled_at.tzinfo is not None else c.pulled_at.replace(tzinfo=timezone.utc)
        )
        if pulled_utc <= pub_at:
            if c.film_id is not None:
                pre_pub_film_ids.add(str(c.film_id))
            pre_pub_video_ids.add(c.video_id)

    my_up_cnt = sum(
        1
        for up in (latest_run.upgrades_json or [])
        if isinstance(up, dict)
        and (
            str(up.get("film_id")) in pre_pub_film_ids
            or str(up.get("video_id")) in pre_pub_video_ids
        )
    )
    my_arch_cnt = sum(
        1
        for ar in (latest_run.archives_json or [])
        if isinstance(ar, dict)
        and (
            str(ar.get("film_id")) in pre_pub_film_ids
            or str(ar.get("video_id")) in pre_pub_video_ids
        )
    )

    if not has_score and my_up_cnt == 0 and my_arch_cnt == 0:
        return None, None, 0, 0

    return latest_run.week_key, pub_at, my_up_cnt, my_arch_cnt


async def get_pending_tape_report(
    session: AsyncSession,
    *,
    user: User,
) -> TapeReportOut:
    """
    Computes the player's cumulative pending Tape Report since `user.last_tape_report_seen_at`
    (Manifeste §19.5 & Brief §1.6-1.8):
    - 1 entry per card (not per copy), with `owned_copies`
    - Only changes occurring AFTER the player acquired the card AND after `last_tape_report_seen_at`
    - Aggregated across multiple missed refreshes
    - Sorted: `erased` first, then `upgrade` ascending by `(new_rarity_rank, levels_gained)`
    """
    configs = await get_all_game_configs(session)
    eco = configs["economy"]

    cards = (
        await session.execute(
            select(UserCard)
            .join(ShortCatalog, ShortCatalog.video_id == UserCard.video_id)
            .where(
                UserCard.user_id == user.id,
                UserCard.is_recycled.is_(False),
            )
        )
    ).scalars().unique().all()

    if not cards:
        pending_wk, pending_pub_at, up_cnt, arch_cnt = await _find_pending_cinema_week_for_user(
            session, user=user, cards=[]
        )
        if pending_wk is not None:
            return TapeReportOut(
                has_pending=True,
                pending_week_key=pending_wk,
                latest_refresh_at=pending_pub_at,
                upgrades_count=up_cnt,
                erased_count=arch_cnt,
            )
        return TapeReportOut(has_pending=False)

    pending_wk, pending_pub_at, up_cnt, arch_cnt = await _find_pending_cinema_week_for_user(
        session, user=user, cards=list(cards)
    )

    # Determine when each UserCard was acquired by `user` (handling traded cards so a buyer of
    # an already-upgraded or already-erased tape does not replay pre-trade changes).
    traded_card_ids = [c.id for c in cards if c.traded_from_username]
    trade_acquired_at_map: dict[uuid.UUID, datetime] = {}
    if traded_card_ids and user.username:
        hist_rows = (
            await session.execute(
                select(CardTradeHistory.user_card_id, func.max(CardTradeHistory.traded_at))
                .where(
                    CardTradeHistory.user_card_id.in_(traded_card_ids),
                    CardTradeHistory.to_username == user.username,
                )
                .group_by(CardTradeHistory.user_card_id)
            )
        ).all()
        trade_acquired_at_map = {row[0]: row[1] for row in hist_rows if row[1] is not None}

    by_video: dict[str, list[UserCard]] = defaultdict(list)
    for c in cards:
        by_video[c.video_id].append(c)

    owned_video_ids = list(by_video.keys())
    seen_cutoff = user.last_tape_report_seen_at

    log_stmt = (
        select(CardChangeLog)
        .where(CardChangeLog.video_id.in_(owned_video_ids))
        .order_by(CardChangeLog.changed_at.asc())
    )
    if seen_cutoff is not None:
        log_stmt = log_stmt.where(CardChangeLog.changed_at > seen_cutoff)

    logs = (await session.execute(log_stmt)).scalars().all()
    if not logs:
        if pending_wk is not None:
            return TapeReportOut(
                has_pending=True,
                pending_week_key=pending_wk,
                latest_refresh_at=pending_pub_at,
                upgrades_count=up_cnt,
                erased_count=arch_cnt,
            )
        return TapeReportOut(has_pending=False)

    logs_by_video: dict[str, list[CardChangeLog]] = defaultdict(list)
    for log_row in logs:
        logs_by_video[log_row.video_id].append(log_row)

    copies_left_map = await get_copies_left_map(session, logs_by_video.keys())

    discoverer_ids = list(
        {
            by_video[vid][0].short.discovered_by_user_id
            for vid in logs_by_video
            if by_video[vid][0].short and by_video[vid][0].short.discovered_by_user_id
        }
    )
    discoverer_map: dict[uuid.UUID, str | None] = {}
    if discoverer_ids:
        u_rows = (
            await session.execute(select(User).where(User.id.in_(discoverer_ids)))
        ).scalars().all()
        discoverer_map = {u.id: u.username for u in u_rows}

    items: list[TapeReportItemOut] = []
    for vid, vid_logs in logs_by_video.items():
        vid_cards = by_video[vid]
        earliest_acquired = min(
            max(c.pulled_at, trade_acquired_at_map[c.id])
            if c.id in trade_acquired_at_map
            else c.pulled_at
            for c in vid_cards
        )

        applicable_logs = [lg for lg in vid_logs if lg.changed_at > earliest_acquired]
        if not applicable_logs:
            continue

        short = vid_cards[0].short
        assert short is not None

        lowest_pull_rarity = min(
            (c.rarity_at_pull for c in vid_cards),
            key=lambda r: EXTENDED_RARITY_RANK.get(r, 0),
        )
        # Representative card for 3D playback & `/tape/:cardId` navigation:
        # prefer lowest pull rarity (shows `was X` stamp), then highest finish, then oldest pull
        primary_card = sorted(
            vid_cards,
            key=lambda c: (
                EXTENDED_RARITY_RANK.get(c.rarity_at_pull, 0),
                -HOLO_SORT_PRIORITY.get(c.holo_variant, 0),
                c.pulled_at,
            ),
        )[0]

        erased_logs = [
            lg for lg in applicable_logs if lg.change_type == CardChangeType.ERASED.value
        ]
        copies_left = copies_left_map.get(vid, len(vid_cards))
        proposed_by = (
            discoverer_map.get(short.discovered_by_user_id)
            if short.discovered_by_user_id
            else None
        )
        serialized_card = serialize_user_card(
            primary_card,
            short=short,
            economy_cfg=eco,
            proposed_by_username=proposed_by,
            copies_left=copies_left,
        )

        if erased_logs or short.status == ShortStatus.LOST_MEDIA.value:
            latest_change = (erased_logs[-1] if erased_logs else applicable_logs[-1]).changed_at
            items.append(
                TapeReportItemOut(
                    video_id=vid,
                    change_type="erased",
                    old_rarity=short.current_rarity,
                    new_rarity=short.current_rarity,
                    levels_gained=0,
                    lowest_pull_rarity=lowest_pull_rarity,
                    qualifies_for_upgraded_stamp=False,
                    owned_copies=len(vid_cards),
                    copies_left=copies_left,
                    erased_at=short.erased_at or latest_change,
                    changed_at=latest_change,
                    primary_user_card_id=primary_card.id,
                    card=serialized_card,
                )
            )
        else:
            old_rar = applicable_logs[0].old_rarity
            new_rar = applicable_logs[-1].new_rarity
            old_rank = EXTENDED_RARITY_RANK.get(old_rar, 0)
            new_rank = EXTENDED_RARITY_RANK.get(new_rar, 0)
            if new_rank <= old_rank:
                continue
            levels_gained = new_rank - old_rank
            qualifies_stamp = new_rank > EXTENDED_RARITY_RANK.get(lowest_pull_rarity, 0)
            items.append(
                TapeReportItemOut(
                    video_id=vid,
                    change_type="upgrade",
                    old_rarity=old_rar,
                    new_rarity=new_rar,
                    levels_gained=levels_gained,
                    lowest_pull_rarity=lowest_pull_rarity,
                    qualifies_for_upgraded_stamp=qualifies_stamp,
                    owned_copies=len(vid_cards),
                    copies_left=copies_left,
                    erased_at=None,
                    changed_at=applicable_logs[-1].changed_at,
                    primary_user_card_id=primary_card.id,
                    card=serialized_card,
                )
            )

    if not items:
        if pending_wk is not None:
            return TapeReportOut(
                has_pending=True,
                pending_week_key=pending_wk,
                latest_refresh_at=pending_pub_at,
                upgrades_count=up_cnt,
                erased_count=arch_cnt,
            )
        return TapeReportOut(has_pending=False)

    # Order (§1.8 & §19.5): erasures first, then upgrades from smallest to biggest
    # (new_rarity ascending, then levels_gained ascending)
    items.sort(
        key=lambda it: (
            0 if it.change_type == "erased" else 1,
            EXTENDED_RARITY_RANK.get(it.new_rarity, 0),
            it.levels_gained,
            it.changed_at,
        )
    )

    latest_at = max(it.changed_at for it in items)
    if pending_pub_at is not None and pending_pub_at > latest_at:
        latest_at = pending_pub_at
    erased_count = sum(1 for it in items if it.change_type == "erased")
    upgrades_count = len(items) - erased_count

    return TapeReportOut(
        has_pending=True,
        pending_week_key=pending_wk,
        latest_refresh_at=latest_at,
        total_items=len(items),
        upgrades_count=upgrades_count,
        erased_count=erased_count,
        items=items,
    )


async def mark_tape_report_seen(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    up_to: datetime | None = None,
) -> datetime:
    now = datetime.now(timezone.utc)
    locked_user = (
        await session.execute(select(User).where(User.id == user_id).with_for_update())
    ).scalar_one()

    if up_to is not None:
        target_ts = up_to if up_to.tzinfo is not None else up_to.replace(tzinfo=timezone.utc)
    else:
        max_log_ts = (
            await session.execute(
                select(func.max(CardChangeLog.changed_at))
                .join(UserCard, UserCard.video_id == CardChangeLog.video_id)
                .where(UserCard.user_id == user_id, UserCard.is_recycled.is_(False))
            )
        ).scalar()
        max_run_ts = (
            await session.execute(
                select(func.max(WeeklyTapeReportRun.published_at)).where(
                    WeeklyTapeReportRun.status == "published"
                )
            )
        ).scalar()
        candidates = [ts for ts in (now, max_log_ts, max_run_ts) if ts is not None]
        target_ts = max(candidates)

    if (
        locked_user.last_tape_report_seen_at is None
        or target_ts > locked_user.last_tape_report_seen_at
    ):
        locked_user.last_tape_report_seen_at = target_ts

    await session.commit()
    return locked_user.last_tape_report_seen_at or target_ts
