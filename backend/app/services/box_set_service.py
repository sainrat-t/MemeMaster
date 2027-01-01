"""Box Sets validation, seeding, pinning, pinned-slot candidate selection, progression & milestones."""

from __future__ import annotations

import json
import logging
import uuid
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    BOX_SET_ALL_POSITIONS,
    BOX_SET_MAIN_POSITIONS,
    BOX_SET_MAX_BOXES_PER_VIDEO,
    BOX_SET_MAX_NAME_LENGTH,
    BOX_SET_MAX_SHARED_TRACKS,
    BOX_SET_MAX_TRACKS_PER_CHANNEL,
    BOX_SET_POSITION_ORDER,
    BOX_SET_POSITION_RARITY,
    BoxSetStatus,
    ChannelStatus,
    DEFAULT_GAME_CONFIGS,
    HoloVariant,
    ShortStatus,
)
from app.core.game_config import get_game_config
from app.models.box_set import (
    BoxAnalyticsEvent,
    BoxSet,
    BoxSetTrack,
    UserBoxMilestoneReward,
    UserBoxPin,
    UserBoxProgress,
)
from app.models.catalog import CuratedChannel, ShortCatalog
from app.models.game import UserCard
from app.models.social import Notification
from app.models.user import User
from app.schemas import (
    BoxPinResponse,
    BoxRewardOut,
    BoxSetDetailOut,
    BoxSetSummaryOut,
    BoxSetTrackOut,
    BoxUnpinResponse,
    ShortBoxTrackOut,
    UserCardBoxTrackOut,
)
from app.services.card_presenter import serialize_short
from app.services.tape_report_service import EXTENDED_RARITY_RANK, HOLO_SORT_PRIORITY, get_copies_left_map
from app.services.trade_locks import waiting_at_counter

logger = logging.getLogger("mememasters.box_sets")

DEFAULT_SEED_JSON_CANDIDATES: tuple[Path, ...] = (
    Path(__file__).resolve().parent.parent / "db" / "seeds" / "box-set-01-kitchen-experiments.json",
    Path(__file__).resolve().parents[3] / "design" / "box-sets" / "box-set-01-kitchen-experiments.json",
)


class BoxSetValidationError(ValueError):
    def __init__(self, errors: list[str]) -> None:
        self.errors = errors
        super().__init__("; ".join(errors))


def _half_threshold(counted: int) -> int:
    if counted <= 0:
        return 0
    return max(1, counted // 2)


def _best_owned_card(cards: list[UserCard]) -> UserCard:
    return sorted(
        cards,
        key=lambda c: (
            -HOLO_SORT_PRIORITY.get(c.holo_variant or HoloVariant.NONE.value, 0),
            0 if EXTENDED_RARITY_RANK.get(c.short.current_rarity if c.short else c.rarity_at_pull, 0)
            > EXTENDED_RARITY_RANK.get(c.rarity_at_pull, 0) else 1,
            0 if c.serial_number is not None else 1,
            c.pulled_at,
        ),
    )[0]


async def record_box_analytics(
    session: AsyncSession,
    *,
    user_id: uuid.UUID | None,
    event_name: str,
    box_set_id: uuid.UUID | None = None,
    payload: dict | None = None,
    now: datetime | None = None,
) -> BoxAnalyticsEvent:
    ts = now or datetime.now(timezone.utc)
    clean_payload = dict(payload or {})
    ev = BoxAnalyticsEvent(
        user_id=user_id,
        box_set_id=box_set_id,
        event_name=event_name,
        payload_json=clean_payload,
        created_at=ts,
    )
    session.add(ev)
    logger.info(
        "[box-analytics] event=%s user_id=%s box_set_id=%s payload=%s",
        event_name,
        str(user_id) if user_id else None,
        str(box_set_id) if box_set_id else None,
        json.dumps(clean_payload, default=str),
    )
    return ev


# ---------------- Validation & Publication (§1.4) ----------------
async def validate_box_set_for_publish(
    session: AsyncSession,
    box_set_id: uuid.UUID,
) -> list[str]:
    """Validate all §1.4 publish constraints for a box set. Returns list of error messages (empty = valid)."""
    errors: list[str] = []
    box = await session.get(BoxSet, box_set_id)
    if box is None:
        return [f"Box set {box_set_id} does not exist."]

    # Rule 6: name length <= 24
    raw_name = (box.name or "").strip()
    if not raw_name:
        errors.append("name must not be empty.")
    elif len(box.name) > BOX_SET_MAX_NAME_LENGTH:
        errors.append(f"name '{box.name}' exceeds {BOX_SET_MAX_NAME_LENGTH} characters ({len(box.name)}).")

    tracks = list(
        (
            await session.execute(
                select(BoxSetTrack).where(BoxSetTrack.box_set_id == box.id)
            )
        ).scalars().all()
    )

    # Rule 1: exact 12 main positions A1..B6 + at most 1 BONUS
    pos_counts = Counter(t.position for t in tracks)
    for pos, cnt in pos_counts.items():
        if pos not in BOX_SET_ALL_POSITIONS:
            errors.append(f"Invalid track position '{pos}'.")
        if cnt > 1:
            errors.append(f"Duplicate track position '{pos}'.")

    main_positions_present = {t.position for t in tracks if not t.is_bonus}
    missing_positions = [p for p in BOX_SET_MAIN_POSITIONS if p not in main_positions_present]
    if missing_positions:
        errors.append(f"Missing required positions: {', '.join(missing_positions)}.")

    bonus_tracks = [t for t in tracks if t.is_bonus or t.position == "BONUS"]
    if len(bonus_tracks) > 1:
        errors.append(f"At most 1 BONUS track allowed (got {len(bonus_tracks)}).")
    for bt in bonus_tracks:
        if bt.position != "BONUS" or not bt.is_bonus:
            errors.append(f"Bonus flag mismatch on position '{bt.position}'.")

    video_ids = [t.video_id for t in tracks]
    if len(set(video_ids)) != len(video_ids):
        errors.append("Duplicate video_id found within the same box set.")

    if not video_ids:
        return errors

    # Load all referenced Shorts and Channels
    shorts_rows = (
        await session.execute(
            select(ShortCatalog).where(ShortCatalog.video_id.in_(video_ids))
        )
    ).scalars().all()
    shorts_by_id = {s.video_id: s for s in shorts_rows}

    channel_ids = list({s.channel_id for s in shorts_rows if s.channel_id})
    channels_by_id: dict[str, CuratedChannel] = {}
    if channel_ids:
        ch_rows = (
            await session.execute(
                select(CuratedChannel).where(CuratedChannel.channel_id.in_(channel_ids))
            )
        ).scalars().all()
        channels_by_id = {c.channel_id: c for c in ch_rows}

    # Rule 1 (rarity recipe), Rule 2 (active / no needs_curation_review / not reserved_collab), Rule 3 (max 2 per channel)
    channel_counts: Counter[str] = Counter()
    channel_labels: dict[str, str] = {}

    for t in sorted(tracks, key=lambda x: BOX_SET_POSITION_ORDER.get(x.position, 99)):
        short = shorts_by_id.get(t.video_id)
        if short is None:
            errors.append(f"{t.position}: video_id '{t.video_id}' not found in shorts_catalog.")
            continue

        allowed_rarities = BOX_SET_POSITION_RARITY.get(t.position, ())
        if allowed_rarities and short.current_rarity not in allowed_rarities:
            errors.append(
                f"{t.position} ({t.video_id}): rarity '{short.current_rarity}' does not match required "
                f"{'/'.join(allowed_rarities)}."
            )

        if short.status != ShortStatus.ACTIVE.value:
            errors.append(f"{t.position} ({t.video_id}): status is '{short.status}', expected 'active'.")
        if short.needs_curation_review:
            errors.append(f"{t.position} ({t.video_id}): flagged with needs_curation_review=true.")
        if short.is_dev_simulation:
            errors.append(f"{t.position} ({t.video_id}): dev simulation shorts cannot be in a box set.")

        if short.channel_id:
            ch = channels_by_id.get(short.channel_id)
            if ch is not None and ch.status == ChannelStatus.RESERVED_COLLAB.value:
                errors.append(
                    f"{t.position} ({t.video_id}): channel '{ch.title}' has status 'reserved_collab'."
                )
            ch_key = f"id:{short.channel_id}"
            channel_labels[ch_key] = ch.title if ch else short.channel_title
        else:
            ch_key = f"title:{(short.channel_title or '').strip().lower()}"
            channel_labels[ch_key] = short.channel_title or "unknown"
        channel_counts[ch_key] += 1

    for ch_key, cnt in channel_counts.items():
        if cnt > BOX_SET_MAX_TRACKS_PER_CHANNEL:
            errors.append(
                f"Channel '{channel_labels.get(ch_key, ch_key)}' has {cnt} tracks (max {BOX_SET_MAX_TRACKS_PER_CHANNEL}, bonus included)."
            )

    # Rules 4 & 5: cross-box constraints against other published boxes
    other_pub_rows = (
        await session.execute(
            select(BoxSet.id, BoxSet.slug, BoxSetTrack.video_id)
            .join(BoxSetTrack, BoxSetTrack.box_set_id == BoxSet.id)
            .where(
                BoxSet.status == BoxSetStatus.PUBLISHED.value,
                BoxSet.id != box.id,
            )
        )
    ).all()

    video_pub_boxes: dict[str, set[str]] = defaultdict(set)
    other_box_videos: dict[str, set[str]] = defaultdict(set)
    for _other_id, other_slug, other_vid in other_pub_rows:
        video_pub_boxes[other_vid].add(other_slug)
        other_box_videos[other_slug].add(other_vid)

    # Rule 4: a video can be in at most 3 published boxes total (so at most 2 other published boxes before publishing this one)
    for vid in set(video_ids):
        existing_boxes = video_pub_boxes.get(vid, set())
        if len(existing_boxes) >= BOX_SET_MAX_BOXES_PER_VIDEO:
            errors.append(
                f"video_id '{vid}' is already in {len(existing_boxes)} published boxes "
                f"(max {BOX_SET_MAX_BOXES_PER_VIDEO}): {', '.join(sorted(existing_boxes))}."
            )

    # Rule 5: two published boxes share at most 2 tracks
    this_vids = set(video_ids)
    for other_slug, other_vids in other_box_videos.items():
        shared = this_vids.intersection(other_vids)
        if len(shared) > BOX_SET_MAX_SHARED_TRACKS:
            errors.append(
                f"Shares {len(shared)} tracks with published box '{other_slug}' "
                f"(max {BOX_SET_MAX_SHARED_TRACKS}): {', '.join(sorted(shared))}."
            )

    return errors


async def publish_box_set(
    session: AsyncSession,
    box_set_id: uuid.UUID,
    *,
    now: datetime | None = None,
) -> BoxSet:
    """Validate and atomically publish a draft box set (freezes content via DB trigger)."""
    ts = now or datetime.now(timezone.utc)
    box = await session.get(BoxSet, box_set_id)
    if box is None:
        raise BoxSetValidationError([f"Box set {box_set_id} not found."])
    if box.status == BoxSetStatus.PUBLISHED.value:
        return box

    errors = await validate_box_set_for_publish(session, box.id)
    if errors:
        raise BoxSetValidationError(errors)

    tracks = list(
        (
            await session.execute(
                select(BoxSetTrack).where(BoxSetTrack.box_set_id == box.id)
            )
        ).scalars().all()
    )
    shorts_map = {
        s.video_id: s
        for s in (
            await session.execute(
                select(ShortCatalog).where(ShortCatalog.video_id.in_([t.video_id for t in tracks]))
            )
        ).scalars().all()
    }
    for t in tracks:
        short = shorts_map.get(t.video_id)
        if short is not None:
            t.rarity_at_publish = short.current_rarity

    await session.flush()
    box.status = BoxSetStatus.PUBLISHED.value
    box.published_at = ts
    await session.flush()
    return box


def resolve_seed_box_json_path(json_path: Path | str | None = None) -> Path | None:
    if json_path is not None:
        p = Path(json_path)
        return p if p.exists() else None
    for candidate in DEFAULT_SEED_JSON_CANDIDATES:
        if candidate.exists():
            return candidate
    return None


async def seed_box_set_from_json(
    session: AsyncSession,
    json_path: Path | str | None = None,
) -> BoxSet | None:
    """
    Idempotently load a box set from JSON and publish it STRICTLY through validate_box_set_for_publish (§1.4).
    If validation fails on the current environment (missing/inactive shorts, etc.), logs the errors and does NOT publish.
    """
    path = resolve_seed_box_json_path(json_path)
    if path is None:
        logger.warning("[box-sets seed] Seed JSON not found; skipping box set seed.")
        return None

    data = json.loads(path.read_text(encoding="utf-8"))
    slug = str(data["slug"]).strip()

    existing = (
        await session.execute(select(BoxSet).where(BoxSet.slug == slug))
    ).scalar_one_or_none()
    if existing is not None and existing.status == BoxSetStatus.PUBLISHED.value:
        return existing

    # Collect all video_ids to verify FK existence before creating tracks
    track_entries = list(data.get("tracks") or [])
    bonus_entry = data.get("bonus")
    all_entries = [*track_entries]
    if bonus_entry:
        all_entries.append({**bonus_entry, "is_bonus": True})

    requested_vids = [str(e["video_id"]) for e in all_entries]
    existing_vids = set(
        (
            await session.execute(
                select(ShortCatalog.video_id).where(ShortCatalog.video_id.in_(requested_vids))
            )
        ).scalars().all()
    )
    missing_vids = [vid for vid in requested_vids if vid not in existing_vids]
    if missing_vids:
        logger.warning(
            "[box-sets seed] Cannot publish '%s': %d video(s) missing from shorts_catalog (%s). Not publishing.",
            slug,
            len(missing_vids),
            ", ".join(missing_vids[:6]),
        )
        return None

    try:
        async with session.begin_nested():
            if existing is None:
                box = BoxSet(
                    slug=slug,
                    name=str(data["name"]),
                    subtitle=str(data.get("subtitle") or ""),
                    promise=data.get("promise"),
                    status=BoxSetStatus.DRAFT.value,
                )
                session.add(box)
                await session.flush()
            else:
                box = existing
                box.name = str(data["name"])
                box.subtitle = str(data.get("subtitle") or "")
                box.promise = data.get("promise")
                await session.execute(
                    delete(BoxSetTrack).where(BoxSetTrack.box_set_id == box.id)
                )
                await session.flush()

            for entry in track_entries:
                session.add(
                    BoxSetTrack(
                        box_set_id=box.id,
                        position=str(entry["position"]),
                        video_id=str(entry["video_id"]),
                        is_bonus=False,
                        is_keystone=bool(entry.get("keystone", False)),
                        rarity_at_publish=str(entry.get("rarity", "common")),
                    )
                )
            if bonus_entry:
                session.add(
                    BoxSetTrack(
                        box_set_id=box.id,
                        position=str(bonus_entry.get("position", "BONUS")),
                        video_id=str(bonus_entry["video_id"]),
                        is_bonus=True,
                        is_keystone=False,
                        rarity_at_publish=str(bonus_entry.get("rarity", "mythic")),
                    )
                )
            await session.flush()
            await publish_box_set(session, box.id)
        logger.info("[box-sets seed] Published box set '%s' (%s).", box.slug, box.name)
        return box
    except BoxSetValidationError as exc:
        logger.warning(
            "[box-sets seed] Validation failed for '%s': %s. Not publishing.",
            slug,
            "; ".join(exc.errors),
        )
        return None


# ---------------- Pinned Box Slot Selection (§1.3) ----------------
async def get_pinned_box_and_candidates(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    target_rarity: str,
    owned_video_ids: set[str],
    target_theme: str | None = None,
    excluded_video_ids: set[str] | None = None,
) -> tuple[BoxSet | None, list[ShortCatalog]]:
    """
    Return the user's pinned published BoxSet and eligible unowned active track Shorts (including BONUS)
    whose current_rarity matches target_rarity (and theme matches target_theme for thematic packs).
    """
    pin = await session.get(UserBoxPin, user_id)
    if pin is None:
        return None, []

    box = await session.get(BoxSet, pin.box_set_id)
    if box is None or box.status != BoxSetStatus.PUBLISHED.value:
        return None, []

    excluded = excluded_video_ids or set()
    stmt = (
        select(ShortCatalog)
        .join(BoxSetTrack, BoxSetTrack.video_id == ShortCatalog.video_id)
        .where(
            BoxSetTrack.box_set_id == box.id,
            ShortCatalog.status == ShortStatus.ACTIVE.value,
            ShortCatalog.is_dev_simulation.is_(False),
            ShortCatalog.current_rarity == target_rarity,
        )
    )
    if target_theme is not None:
        stmt = stmt.where(ShortCatalog.theme == target_theme)

    rows = (await session.execute(stmt)).scalars().all()
    candidates = [
        s
        for s in rows
        if s.video_id not in owned_video_ids and s.video_id not in excluded
    ]
    return box, candidates


async def increment_packs_since_pin(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
) -> tuple[uuid.UUID | None, int | None]:
    """Increment packs_opened_since_pin on the user's active pin (called inside open_booster_atomic)."""
    pin_res = await session.execute(
        select(UserBoxPin).where(UserBoxPin.user_id == user_id).with_for_update(of=UserBoxPin)
    )
    pin = pin_res.scalar_one_or_none()
    if pin is None:
        return None, None
    pin.packs_opened_since_pin += 1
    return pin.box_set_id, pin.packs_opened_since_pin


# ---------------- Live Progress Computation & Milestones (§1.2, §2.4) ----------------
async def _load_published_boxes_and_tracks(
    session: AsyncSession,
    *,
    box_set_ids: Iterable[uuid.UUID] | None = None,
    slug: str | None = None,
) -> tuple[list[BoxSet], dict[uuid.UUID, list[BoxSetTrack]]]:
    stmt = select(BoxSet).where(BoxSet.status == BoxSetStatus.PUBLISHED.value)
    if box_set_ids is not None:
        ids_list = list(box_set_ids)
        if not ids_list:
            return [], {}
        stmt = stmt.where(BoxSet.id.in_(ids_list))
    if slug is not None:
        stmt = stmt.where(BoxSet.slug == slug)
    stmt = stmt.order_by(BoxSet.published_at.desc(), BoxSet.created_at.asc())

    boxes = list((await session.execute(stmt)).scalars().all())
    if not boxes:
        return [], {}

    b_ids = [b.id for b in boxes]
    track_rows = (
        await session.execute(
            select(BoxSetTrack).where(BoxSetTrack.box_set_id.in_(b_ids))
        )
    ).scalars().unique().all()

    tracks_by_box: dict[uuid.UUID, list[BoxSetTrack]] = defaultdict(list)
    for t in track_rows:
        tracks_by_box[t.box_set_id].append(t)
    for b_id in tracks_by_box:
        tracks_by_box[b_id].sort(key=lambda t: BOX_SET_POSITION_ORDER.get(t.position, 99))

    return boxes, tracks_by_box


def _compute_box_counts(
    tracks: list[BoxSetTrack],
    owned_vids: set[str],
) -> tuple[int, int]:
    """
    §1.2:
    - Only the 12 non-bonus tracks count.
    - Counted = 12 minus Lost Media tracks that the player does NOT own.
    - Owned Lost Media counts. Suspended tracks still count.
    """
    owned = 0
    counted = 0
    for t in tracks:
        if t.is_bonus:
            continue
        is_owned = t.video_id in owned_vids
        is_lost = t.short is not None and t.short.status == ShortStatus.LOST_MEDIA.value
        if is_lost and not is_owned:
            continue
        counted += 1
        if is_owned:
            owned += 1
    return owned, counted


async def _get_user_owned_cards_for_videos(
    session: AsyncSession,
    user_id: uuid.UUID,
    video_ids: Iterable[str],
) -> dict[str, list[UserCard]]:
    vids = list(set(video_ids))
    if not vids:
        return {}
    rows = (
        await session.execute(
            select(UserCard).where(
                UserCard.user_id == user_id,
                UserCard.video_id.in_(vids),
                UserCard.is_recycled.is_(False),
                ~waiting_at_counter(),
            )
        )
    ).scalars().unique().all()
    grouped: dict[str, list[UserCard]] = defaultdict(list)
    for c in rows:
        grouped[c.video_id].append(c)
    return grouped


async def recompute_user_box_progress(
    session: AsyncSession,
    *,
    user: User,
    trigger_source: str,
    box_set_ids: Iterable[uuid.UUID] | None = None,
    allow_rewards: bool = True,
    now: datetime | None = None,
) -> tuple[dict[uuid.UUID, dict], list[BoxRewardOut]]:
    """
    Single progression service (§2.4): recomputes owned/counted for a user across published boxes,
    persists UserBoxProgress (never clearing completed_at), and atomically pays one-time milestones
    (50% = +50 Spools, 100% = +300 Spools + Notification) inside the caller's transaction.
    """
    ts = now or datetime.now(timezone.utc)
    box_cfg = await get_game_config(session, "box_sets")
    half_shards = int(box_cfg.get("half_milestone_shards", DEFAULT_GAME_CONFIGS["box_sets"]["half_milestone_shards"]))
    complete_shards = int(
        box_cfg.get("complete_milestone_shards", DEFAULT_GAME_CONFIGS["box_sets"]["complete_milestone_shards"])
    )

    boxes, tracks_by_box = await _load_published_boxes_and_tracks(session, box_set_ids=box_set_ids)
    if not boxes:
        return {}, []

    all_vids = [t.video_id for b in boxes for t in tracks_by_box.get(b.id, [])]
    owned_cards_map = await _get_user_owned_cards_for_videos(session, user.id, all_vids)
    owned_vids = set(owned_cards_map.keys())

    pin = await session.get(UserBoxPin, user.id)
    b_ids = [b.id for b in boxes]

    existing_prog_rows = (
        await session.execute(
            select(UserBoxProgress).where(
                UserBoxProgress.user_id == user.id,
                UserBoxProgress.box_set_id.in_(b_ids),
            )
        )
    ).scalars().all()
    existing_prog = {p.box_set_id: p for p in existing_prog_rows}

    rewards_awarded: list[BoxRewardOut] = []
    progress_by_box: dict[uuid.UUID, dict] = {}

    for box in boxes:
        tracks = tracks_by_box.get(box.id, [])
        owned, counted = _compute_box_counts(tracks, owned_vids)
        prev_prog = existing_prog.get(box.id)
        completed_at = prev_prog.completed_at if prev_prog else None
        is_pinned = pin is not None and pin.box_set_id == box.id
        packs_since_pin = pin.packs_opened_since_pin if is_pinned else None

        reached_half = counted > 0 and owned >= _half_threshold(counted)
        reached_complete = counted > 0 and owned >= counted

        if allow_rewards and reached_complete and completed_at is None:
            completed_at = ts

        # Atomic upsert of user_box_progress (never clears an already-set completed_at)
        prog_stmt = (
            pg_insert(UserBoxProgress)
            .values(
                user_id=user.id,
                box_set_id=box.id,
                owned_count=owned,
                counted_count=counted,
                completed_at=completed_at,
                updated_at=ts,
            )
            .on_conflict_do_update(
                index_elements=["user_id", "box_set_id"],
                set_={
                    "owned_count": owned,
                    "counted_count": counted,
                    "completed_at": func.coalesce(UserBoxProgress.completed_at, completed_at),
                    "updated_at": ts,
                },
            )
        )
        await session.execute(prog_stmt)

        if allow_rewards:
            # 50% milestone (+50 Spools, DB unique constraint guarantees once-only payout)
            if reached_half:
                half_ins = (
                    pg_insert(UserBoxMilestoneReward)
                    .values(
                        id=uuid.uuid4(),
                        user_id=user.id,
                        box_set_id=box.id,
                        milestone="half",
                        shards_awarded=half_shards,
                        trigger_source=trigger_source,
                        packs_since_pin=packs_since_pin,
                        awarded_at=ts,
                    )
                    .on_conflict_do_nothing(constraint="uq_user_box_milestone")
                    .returning(UserBoxMilestoneReward.id)
                )
                inserted_half = (await session.execute(half_ins)).scalar_one_or_none()
                if inserted_half is not None:
                    user.shards_balance += half_shards
                    rewards_awarded.append(
                        BoxRewardOut(
                            slug=box.slug,
                            name=box.name,
                            milestone="half",
                            shards=half_shards,
                            owned=owned,
                            counted=counted,
                        )
                    )
                    await record_box_analytics(
                        session,
                        user_id=user.id,
                        box_set_id=box.id,
                        event_name="box_milestone",
                        payload={
                            "slug": box.slug,
                            "milestone": "half",
                            "shards": half_shards,
                            "owned": owned,
                            "counted": counted,
                            "trigger_source": trigger_source,
                            "packs_since_pin": packs_since_pin,
                        },
                        now=ts,
                    )

            # 100% milestone (+300 Spools + Notification, DB unique constraint guarantees once-only payout)
            if reached_complete:
                comp_ins = (
                    pg_insert(UserBoxMilestoneReward)
                    .values(
                        id=uuid.uuid4(),
                        user_id=user.id,
                        box_set_id=box.id,
                        milestone="complete",
                        shards_awarded=complete_shards,
                        trigger_source=trigger_source,
                        packs_since_pin=packs_since_pin,
                        awarded_at=ts,
                    )
                    .on_conflict_do_nothing(constraint="uq_user_box_milestone")
                    .returning(UserBoxMilestoneReward.id)
                )
                inserted_complete = (await session.execute(comp_ins)).scalar_one_or_none()
                if inserted_complete is not None:
                    user.shards_balance += complete_shards
                    session.add(
                        Notification(
                            user_id=user.id,
                            kind="box_complete",
                            title="BOX SET COMPLETE",
                            body=f"{box.name} {owned}/{counted} · +{complete_shards} SPOOLS",
                            link_path=f"/box/{box.slug}",
                            created_at=ts,
                        )
                    )
                    rewards_awarded.append(
                        BoxRewardOut(
                            slug=box.slug,
                            name=box.name,
                            milestone="complete",
                            shards=complete_shards,
                            owned=owned,
                            counted=counted,
                        )
                    )
                    await record_box_analytics(
                        session,
                        user_id=user.id,
                        box_set_id=box.id,
                        event_name="box_milestone",
                        payload={
                            "slug": box.slug,
                            "milestone": "complete",
                            "shards": complete_shards,
                            "owned": owned,
                            "counted": counted,
                            "trigger_source": trigger_source,
                            "packs_since_pin": packs_since_pin,
                        },
                        now=ts,
                    )

        progress_by_box[box.id] = {
            "box": box,
            "tracks": tracks,
            "owned": owned,
            "counted": counted,
            "completed_at": completed_at,
            "pinned": is_pinned,
        }

    return progress_by_box, rewards_awarded


async def recompute_box_progress_for_erased_videos(
    session: AsyncSession,
    *,
    erased_video_ids: Iterable[str],
    now: datetime | None = None,
) -> tuple[int, int]:
    """
    Called during catalog refresh when Shorts become Lost Media (§1.2 & §2.4):
    Finds all published box sets containing any erased video and recomputes progress
    for every player who owns at least 1 track in those boxes (or pinned/tracked them).
    Returns (users_recomputed, notifications_created).
    """
    vids = list(set(erased_video_ids))
    if not vids:
        return 0, 0

    affected_box_ids = list(
        (
            await session.execute(
                select(func.distinct(BoxSet.id))
                .join(BoxSetTrack, BoxSetTrack.box_set_id == BoxSet.id)
                .where(
                    BoxSet.status == BoxSetStatus.PUBLISHED.value,
                    BoxSetTrack.video_id.in_(vids),
                )
            )
        ).scalars().all()
    )
    if not affected_box_ids:
        return 0, 0

    box_all_vids = list(
        (
            await session.execute(
                select(func.distinct(BoxSetTrack.video_id)).where(
                    BoxSetTrack.box_set_id.in_(affected_box_ids)
                )
            )
        ).scalars().all()
    )

    owner_uids = set(
        (
            await session.execute(
                select(func.distinct(UserCard.user_id)).where(
                    UserCard.video_id.in_(box_all_vids),
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalars().all()
    )
    prog_uids = set(
        (
            await session.execute(
                select(func.distinct(UserBoxProgress.user_id)).where(
                    UserBoxProgress.box_set_id.in_(affected_box_ids)
                )
            )
        ).scalars().all()
    )
    pin_uids = set(
        (
            await session.execute(
                select(func.distinct(UserBoxPin.user_id)).where(
                    UserBoxPin.box_set_id.in_(affected_box_ids)
                )
            )
        ).scalars().all()
    )
    candidate_uids = sorted(owner_uids | prog_uids | pin_uids, key=str)
    if not candidate_uids:
        return 0, 0

    notifs_created = 0
    for uid in candidate_uids:
        user = (
            await session.execute(select(User).where(User.id == uid).with_for_update())
        ).scalar_one_or_none()
        if user is None:
            continue
        _, rewards = await recompute_user_box_progress(
            session,
            user=user,
            trigger_source="catalog_refresh",
            box_set_ids=affected_box_ids,
            allow_rewards=True,
            now=now,
        )
        notifs_created += sum(1 for r in rewards if r.milestone == "complete")

    return len(candidate_uids), notifs_created


# ---------------- Read & Pin APIs (§2.5) ----------------
async def _load_user_box_metadata(
    session: AsyncSession,
    *,
    user_id: uuid.UUID | None,
    boxes: list[BoxSet],
    tracks_by_box: dict[uuid.UUID, list[BoxSetTrack]],
) -> tuple[
    uuid.UUID | None,
    dict[uuid.UUID, UserBoxProgress],
    dict[uuid.UUID, list[str]],
    dict[str, list[UserCard]],
]:
    if user_id is None or not boxes:
        return None, {}, {}, {}

    b_ids = [b.id for b in boxes]
    pin = await session.get(UserBoxPin, user_id)
    pinned_box_id = pin.box_set_id if pin else None

    prog_rows = (
        await session.execute(
            select(UserBoxProgress).where(
                UserBoxProgress.user_id == user_id,
                UserBoxProgress.box_set_id.in_(b_ids),
            )
        )
    ).scalars().all()
    prog_by_box = {p.box_set_id: p for p in prog_rows}

    milestone_rows = (
        await session.execute(
            select(UserBoxMilestoneReward.box_set_id, UserBoxMilestoneReward.milestone).where(
                UserBoxMilestoneReward.user_id == user_id,
                UserBoxMilestoneReward.box_set_id.in_(b_ids),
            )
        )
    ).all()
    milestones_by_box: dict[uuid.UUID, list[str]] = defaultdict(list)
    for b_id, m in milestone_rows:
        milestones_by_box[b_id].append(m)

    all_vids = [t.video_id for b in boxes for t in tracks_by_box.get(b.id, [])]
    owned_cards_map = await _get_user_owned_cards_for_videos(session, user_id, all_vids)
    return pinned_box_id, prog_by_box, milestones_by_box, owned_cards_map


def _build_box_summary(
    box: BoxSet,
    tracks: list[BoxSetTrack],
    *,
    owned_vids: set[str],
    pinned_box_id: uuid.UUID | None,
    prog: UserBoxProgress | None,
    milestones: list[str],
    half_shards: int,
    complete_shards: int,
) -> BoxSetSummaryOut:
    owned, counted = _compute_box_counts(tracks, owned_vids)
    ordered_milestones = [m for m in ("half", "complete") if m in milestones]
    return BoxSetSummaryOut(
        id=box.id,
        slug=box.slug,
        name=box.name,
        subtitle=box.subtitle,
        promise=box.promise,
        published_at=box.published_at,
        owned=owned,
        counted=counted,
        completed_at=prog.completed_at if prog else None,
        pinned=(pinned_box_id == box.id),
        milestones_paid=ordered_milestones,  # type: ignore[arg-type]
        half_threshold=_half_threshold(counted),
        half_reward_shards=half_shards,
        complete_reward_shards=complete_shards,
    )


async def list_published_box_sets(
    session: AsyncSession,
    *,
    user_id: uuid.UUID | None = None,
) -> list[BoxSetSummaryOut]:
    box_cfg = await get_game_config(session, "box_sets")
    half_shards = int(box_cfg.get("half_milestone_shards", 50))
    complete_shards = int(box_cfg.get("complete_milestone_shards", 300))

    boxes, tracks_by_box = await _load_published_boxes_and_tracks(session)
    if not boxes:
        return []

    pinned_box_id, prog_by_box, milestones_by_box, owned_cards_map = await _load_user_box_metadata(
        session, user_id=user_id, boxes=boxes, tracks_by_box=tracks_by_box
    )
    owned_vids = set(owned_cards_map.keys())

    return [
        _build_box_summary(
            box,
            tracks_by_box.get(box.id, []),
            owned_vids=owned_vids,
            pinned_box_id=pinned_box_id,
            prog=prog_by_box.get(box.id),
            milestones=milestones_by_box.get(box.id, []),
            half_shards=half_shards,
            complete_shards=complete_shards,
        )
        for box in boxes
    ]


async def get_box_set_detail(
    session: AsyncSession,
    *,
    slug: str,
    user_id: uuid.UUID | None = None,
) -> BoxSetDetailOut:
    box_cfg = await get_game_config(session, "box_sets")
    half_shards = int(box_cfg.get("half_milestone_shards", 50))
    complete_shards = int(box_cfg.get("complete_milestone_shards", 300))

    boxes, tracks_by_box = await _load_published_boxes_and_tracks(session, slug=slug)
    if not boxes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Box set not found.")
    box = boxes[0]
    tracks = tracks_by_box.get(box.id, [])

    pinned_box_id, prog_by_box, milestones_by_box, owned_cards_map = await _load_user_box_metadata(
        session, user_id=user_id, boxes=boxes, tracks_by_box=tracks_by_box
    )
    owned_vids = set(owned_cards_map.keys())

    summary = _build_box_summary(
        box,
        tracks,
        owned_vids=owned_vids,
        pinned_box_id=pinned_box_id,
        prog=prog_by_box.get(box.id),
        milestones=milestones_by_box.get(box.id, []),
        half_shards=half_shards,
        complete_shards=complete_shards,
    )

    copies_map = await get_copies_left_map(session, (t.video_id for t in tracks))
    discoverer_ids = list(
        {
            t.short.discovered_by_user_id
            for t in tracks
            if t.short and t.short.discovered_by_user_id
        }
    )
    discoverer_map: dict[uuid.UUID, str | None] = {}
    if discoverer_ids:
        u_rows = (
            await session.execute(select(User).where(User.id.in_(discoverer_ids)))
        ).scalars().all()
        discoverer_map = {u.id: u.username for u in u_rows}

    tracks_out: list[BoxSetTrackOut] = []
    for t in tracks:
        short = t.short
        if short is None:
            continue
        is_erased = short.status == ShortStatus.LOST_MEDIA.value
        is_suspended = short.status == ShortStatus.SUSPENDED.value
        cards = owned_cards_map.get(t.video_id, [])
        is_owned = len(cards) > 0

        # §3.2: Lost Media not owned by player is removed from the list and the count
        if is_erased and not is_owned:
            continue

        best_card = _best_owned_card(cards) if is_owned else None
        proposed_by = (
            discoverer_map.get(short.discovered_by_user_id)
            if short.discovered_by_user_id
            else None
        )
        short_out = serialize_short(
            short,
            proposed_by_username=proposed_by,
            copies_left=copies_map.get(t.video_id, 0),
        )
        tracks_out.append(
            BoxSetTrackOut(
                position=t.position,
                is_bonus=t.is_bonus,
                is_keystone=t.is_keystone,
                rarity_at_publish=t.rarity_at_publish,
                current_rarity=short.current_rarity,
                owned=is_owned,
                card_id=best_card.id if best_card else None,
                holo_variant=best_card.holo_variant if best_card else None,
                serial_number=best_card.serial_number if best_card else None,
                is_new=bool(best_card and best_card.watched_at is None and not is_erased),
                erased=is_erased,
                suspended=is_suspended,
                short=short_out,
            )
        )

    return BoxSetDetailOut(
        **summary.model_dump(),
        tracks=tracks_out,
    )


async def pin_box_set(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    slug: str,
) -> BoxPinResponse:
    now = datetime.now(timezone.utc)
    box = (
        await session.execute(
            select(BoxSet).where(
                BoxSet.slug == slug,
                BoxSet.status == BoxSetStatus.PUBLISHED.value,
            )
        )
    ).scalar_one_or_none()
    if box is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Box set not found.")

    existing_pin = (
        await session.execute(
            select(UserBoxPin).where(UserBoxPin.user_id == user_id).with_for_update(of=UserBoxPin)
        )
    ).scalar_one_or_none()

    replaced_slug: str | None = None
    if existing_pin is None:
        session.add(
            UserBoxPin(
                user_id=user_id,
                box_set_id=box.id,
                pinned_at=now,
                packs_opened_since_pin=0,
            )
        )
        await record_box_analytics(
            session,
            user_id=user_id,
            box_set_id=box.id,
            event_name="box_pin",
            payload={"slug": box.slug, "replaced_slug": None},
            now=now,
        )
    elif existing_pin.box_set_id != box.id:
        old_box = await session.get(BoxSet, existing_pin.box_set_id)
        replaced_slug = old_box.slug if old_box else None
        old_packs = existing_pin.packs_opened_since_pin
        existing_pin.box_set_id = box.id
        existing_pin.pinned_at = now
        existing_pin.packs_opened_since_pin = 0
        await record_box_analytics(
            session,
            user_id=user_id,
            box_set_id=old_box.id if old_box else None,
            event_name="box_unpin",
            payload={"slug": replaced_slug, "reason": "replaced", "packs_since_pin": old_packs},
            now=now,
        )
        await record_box_analytics(
            session,
            user_id=user_id,
            box_set_id=box.id,
            event_name="box_pin",
            payload={"slug": box.slug, "replaced_slug": replaced_slug},
            now=now,
        )

    await session.commit()

    boxes_summary = await list_published_box_sets(session, user_id=user_id)
    summary = next(b for b in boxes_summary if b.slug == box.slug)
    return BoxPinResponse(pinned_slug=box.slug, replaced_slug=replaced_slug, box=summary)


async def unpin_box_set(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
) -> BoxUnpinResponse:
    now = datetime.now(timezone.utc)
    existing_pin = (
        await session.execute(
            select(UserBoxPin).where(UserBoxPin.user_id == user_id).with_for_update(of=UserBoxPin)
        )
    ).scalar_one_or_none()
    if existing_pin is None:
        return BoxUnpinResponse(unpinned_slug=None)

    old_box = await session.get(BoxSet, existing_pin.box_set_id)
    old_slug = old_box.slug if old_box else None
    old_packs = existing_pin.packs_opened_since_pin
    await session.delete(existing_pin)
    await record_box_analytics(
        session,
        user_id=user_id,
        box_set_id=old_box.id if old_box else None,
        event_name="box_unpin",
        payload={"slug": old_slug, "reason": "manual", "packs_since_pin": old_packs},
        now=now,
    )
    await session.commit()
    return BoxUnpinResponse(unpinned_slug=old_slug)


# ---------------- Enrichment Helpers for UserCardOut & Library (§2.5, §3.5, §3.6) ----------------
async def get_user_card_box_tracks_map(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    video_ids: Iterable[str],
) -> dict[str, list[UserCardBoxTrackOut]]:
    """Batch-load UserCardOut.box_tracks for a set of video_ids owned by user_id."""
    vids = set(video_ids)
    if not vids:
        return {}

    boxes, tracks_by_box = await _load_published_boxes_and_tracks(session)
    if not boxes:
        return {}

    relevant_boxes = [
        b for b in boxes if any(t.video_id in vids for t in tracks_by_box.get(b.id, []))
    ]
    if not relevant_boxes:
        return {}

    pinned_box_id, prog_by_box, _, owned_cards_map = await _load_user_box_metadata(
        session, user_id=user_id, boxes=relevant_boxes, tracks_by_box=tracks_by_box
    )
    owned_vids = set(owned_cards_map.keys())

    result: dict[str, list[UserCardBoxTrackOut]] = defaultdict(list)
    for box in relevant_boxes:
        tracks = tracks_by_box.get(box.id, [])
        owned, counted = _compute_box_counts(tracks, owned_vids)
        prog = prog_by_box.get(box.id)
        is_completed = bool(prog and prog.completed_at is not None)
        is_pinned = pinned_box_id == box.id

        for t in tracks:
            if t.video_id in vids:
                result[t.video_id].append(
                    UserCardBoxTrackOut(
                        slug=box.slug,
                        name=box.name,
                        position=t.position,
                        owned=owned,
                        counted=counted,
                        completed=is_completed,
                        pinned=is_pinned,
                    )
                )
    return dict(result)


async def get_short_box_tracks_for_library(
    session: AsyncSession,
    *,
    video_id: str,
    user_id: uuid.UUID | None = None,
) -> list[ShortBoxTrackOut]:
    """Return published box memberships for a catalog Short on /library/:videoId (§3.6)."""
    rows = (
        await session.execute(
            select(BoxSet, BoxSetTrack)
            .join(BoxSetTrack, BoxSetTrack.box_set_id == BoxSet.id)
            .where(
                BoxSet.status == BoxSetStatus.PUBLISHED.value,
                BoxSetTrack.video_id == video_id,
            )
            .order_by(BoxSet.published_at.desc(), BoxSet.created_at.asc())
        )
    ).all()
    if not rows:
        return []

    pinned_box_id: uuid.UUID | None = None
    is_owned = False
    if user_id is not None:
        pin = await session.get(UserBoxPin, user_id)
        pinned_box_id = pin.box_set_id if pin else None
        owned_count = int(
            (
                await session.execute(
                    select(func.count(UserCard.id)).where(
                        UserCard.user_id == user_id,
                        UserCard.video_id == video_id,
                        UserCard.is_recycled.is_(False),
                        ~waiting_at_counter(),
                    )
                )
            ).scalar()
            or 0
        )
        is_owned = owned_count > 0

    return [
        ShortBoxTrackOut(
            slug=box.slug,
            name=box.name,
            position=track.position,
            pinned=(pinned_box_id == box.id),
            owned=is_owned,
        )
        for box, track in rows
    ]
