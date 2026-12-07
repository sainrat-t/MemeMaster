"""Inventory, Collection Score, Theme/Creator completion & Atomic Card Recycling service."""

from __future__ import annotations

import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    HoloVariant,
    QuestActionType,
    RARITY_RANK,
    ShardLedgerMotif,
    ShortStatus,
)
from app.core.game_config import get_all_game_configs, get_game_config
from app.models.catalog import ShortCatalog
from app.models.config import ThemeDefinition
from app.models.game import ShowcaseSlot, UserCard
from app.models.social import CardTradeHistory
from app.models.user import User
from app.schemas import (
    CardTradeHistoryOut,
    CollectionStatsOut,
    CreatorCompletionOut,
    RecycleCardResponse,
    ShortMetaOut,
    ThemeCompletionOut,
    UserCardOut,
)
from app.services.box_set_service import (
    get_short_box_tracks_for_library,
    get_user_card_box_tracks_map,
    recompute_user_box_progress,
)
from app.services.card_presenter import compute_recycle_shards, serialize_short, serialize_user_card
from app.services.case_service import load_case_finishes, load_case_tiers
from app.services.ledger_service import record_shard_movement
from app.services.quest_service import record_quest_progress, unlock_achievement
from app.services.tape_report_service import get_copies_left_map


async def list_user_inventory(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    theme: str | None = None,
    rarity: str | None = None,
    holo_variant: str | None = None,
    early_pull_only: bool = False,
    lost_media_only: bool = False,
    duplicates_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> list[UserCardOut]:
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    weekly_metric = str(configs.get("weekly_metric", {}).get("metric", "entrees"))
    walkout_cfg = configs.get("walkout_thresholds")
    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    stmt = (
        select(UserCard)
        .join(ShortCatalog, ShortCatalog.video_id == UserCard.video_id)
        .where(UserCard.user_id == user_id, UserCard.is_recycled.is_(False))
        .order_by(UserCard.pulled_at.desc())
    )
    if theme:
        stmt = stmt.where(ShortCatalog.theme == theme)
    if rarity:
        stmt = stmt.where(ShortCatalog.current_rarity == rarity)
    if holo_variant:
        stmt = stmt.where(UserCard.holo_variant == holo_variant)
    if lost_media_only:
        stmt = stmt.where(ShortCatalog.status == ShortStatus.LOST_MEDIA.value)

    rows = (await session.execute(stmt)).scalars().unique().all()
    copies_left_map = await get_copies_left_map(session, (c.video_id for c in rows))
    box_tracks_map = await get_user_card_box_tracks_map(
        session, user_id=user_id, video_ids=(c.video_id for c in rows)
    )

    discoverer_ids = list(
        {
            c.short.discovered_by_user_id
            for c in rows
            if c.short and c.short.discovered_by_user_id
        }
    )
    discoverer_map: dict[uuid.UUID, str | None] = {}
    if discoverer_ids:
        u_rows = (
            await session.execute(select(User).where(User.id.in_(discoverer_ids)))
        ).scalars().all()
        discoverer_map = {u.id: u.username for u in u_rows}

    video_counts = Counter(c.video_id for c in rows)
    serialized: list[UserCardOut] = []
    for card in rows:
        proposed_by = (
            discoverer_map.get(card.short.discovered_by_user_id)
            if card.short and card.short.discovered_by_user_id
            else None
        )
        item = serialize_user_card(
            card,
            economy_cfg=eco,
            proposed_by_username=proposed_by,
            copies_left=copies_left_map.get(card.video_id, 1),
            box_tracks=box_tracks_map.get(card.video_id, []),
            weekly_metric=weekly_metric,
            case_tiers=case_tiers,
            case_finishes=case_finishes,
            walkout_cfg=walkout_cfg,
        )
        if early_pull_only and not item.is_early_pull:
            continue
        if duplicates_only and video_counts[card.video_id] < 2:
            continue
        serialized.append(item)

    return serialized[offset : offset + limit]


async def compute_collection_stats(
    session: AsyncSession,
    user_id: uuid.UUID,
) -> CollectionStatsOut:
    eco = await get_game_config(session, "economy")
    weights = eco.get("collection_score_weights", {})

    cards_res = await session.execute(
        select(UserCard)
        .join(ShortCatalog, ShortCatalog.video_id == UserCard.video_id)
        .where(
            UserCard.user_id == user_id,
            UserCard.is_recycled.is_(False),
            ShortCatalog.is_dev_simulation.is_(False),
        )
    )
    cards = cards_res.scalars().unique().all()

    # Best card per unique video_id for Collection Score (SPEC §3.4: weighted sum of unique cards + bonuses)
    best_by_video: dict[str, int] = {}
    owned_active_by_theme: dict[str, set[str]] = {}
    owned_non_active_by_theme: dict[str, set[str]] = {}
    owned_by_creator: dict[tuple[str | None, str], set[str]] = {}
    owned_lost_media_vids: set[str] = set()
    holo_count = 0
    early_pull_count = 0
    lost_media_count = 0

    for card in cards:
        s = card.short
        is_early = RARITY_RANK.get(s.current_rarity, 0) > RARITY_RANK.get(
            card.rarity_at_pull, 0
        )
        is_lost = s.status == ShortStatus.LOST_MEDIA.value

        if card.holo_variant != HoloVariant.NONE.value:
            holo_count += 1
        if is_early:
            early_pull_count += 1
        if is_lost:
            lost_media_count += 1
            owned_lost_media_vids.add(s.video_id)

        if s.status == ShortStatus.ACTIVE.value:
            owned_active_by_theme.setdefault(s.theme, set()).add(s.video_id)
        else:
            # Manifeste §19.3: Lost Media (and suspended) stay counted ONLY for players who own them
            owned_non_active_by_theme.setdefault(s.theme, set()).add(s.video_id)

        # Lost Media cards no longer expose creator metadata (§19.3)
        if not is_lost:
            owned_by_creator.setdefault((s.channel_id, s.channel_title), set()).add(s.video_id)

        score = int(weights.get(s.current_rarity, 10))
        if card.holo_variant == HoloVariant.HOLO_FOIL.value:
            score += int(weights.get("holo_foil_bonus", 50))
        elif card.holo_variant == HoloVariant.HOLO_PRISMATIC.value:
            score += int(weights.get("holo_prismatic_bonus", 150))
        elif card.holo_variant == HoloVariant.HOLO_GOLD.value:
            score += int(weights.get("holo_gold_bonus", 400))
        elif card.holo_variant == HoloVariant.HOLO_GLITCH.value:
            score += int(weights.get("holo_glitch_bonus", 1000))
        if is_early:
            score += int(weights.get("early_pull_bonus", 100))
        if is_lost:
            score += int(weights.get("lost_media_bonus", 200))

        if score > best_by_video.get(s.video_id, 0):
            best_by_video[s.video_id] = score

    # Lazily unlock Early Pull & Archivist achievements if applicable
    dirty = False
    if early_pull_count > 0:
        user = await session.get(User, user_id)
        if user is not None:
            if await unlock_achievement(session, user, "first_early_pull"):
                dirty = True
    if dirty:
        await session.commit()

    # Catalog totals per theme (active Shorts only; Lost Media excluded for non-owners, included for owners)
    themes_defs = (await session.execute(select(ThemeDefinition))).scalars().all()
    theme_totals_res = await session.execute(
        select(ShortCatalog.theme, func.count(ShortCatalog.video_id))
        .where(
            ShortCatalog.status == ShortStatus.ACTIVE.value,
            ShortCatalog.is_dev_simulation.is_(False),
        )
        .group_by(ShortCatalog.theme)
    )
    theme_totals = {row[0]: int(row[1]) for row in theme_totals_res.all()}
    total_active_catalog = sum(theme_totals.values())

    theme_completion: list[ThemeCompletionOut] = []
    for td in themes_defs:
        active_owned = owned_active_by_theme.get(td.code, set())
        non_active_owned = owned_non_active_by_theme.get(td.code, set())
        owned_t = len(active_owned | non_active_owned)
        total_t = theme_totals.get(td.code, 0) + len(non_active_owned)
        pct = round((owned_t / total_t) * 100.0, 2) if total_t > 0 else 0.0
        theme_completion.append(
            ThemeCompletionOut(
                theme=td.code,
                display_name=td.display_name,
                owned_unique=owned_t,
                total_active=total_t,
                completion_pct=pct,
            )
        )

    # Creator completion for creators where user owns at least 1 non-erased card
    creator_totals_res = await session.execute(
        select(
            ShortCatalog.channel_id,
            ShortCatalog.channel_title,
            func.count(ShortCatalog.video_id),
        )
        .where(
            ShortCatalog.status == ShortStatus.ACTIVE.value,
            ShortCatalog.is_dev_simulation.is_(False),
        )
        .group_by(ShortCatalog.channel_id, ShortCatalog.channel_title)
    )
    creator_totals = {(r[0], r[1]): int(r[2]) for r in creator_totals_res.all()}

    creators_out: list[CreatorCompletionOut] = []
    for key, owned_set in owned_by_creator.items():
        total_c = max(len(owned_set), creator_totals.get(key, len(owned_set)))
        creators_out.append(
            CreatorCompletionOut(
                channel_id=key[0],
                channel_title=key[1],
                owned_unique=len(owned_set),
                total_active=total_c,
                completion_pct=round((len(owned_set) / total_c) * 100.0, 2) if total_c else 0.0,
            )
        )
    creators_out.sort(key=lambda c: (-c.owned_unique, -c.completion_pct))

    return CollectionStatsOut(
        total_cards_owned=len(cards),
        unique_cards_owned=len(best_by_video),
        total_active_catalog=total_active_catalog,
        collection_score=sum(best_by_video.values()),
        holo_cards_count=holo_count,
        early_pull_count=early_pull_count,
        lost_media_count=lost_media_count,
        themes=theme_completion,
        top_creators=creators_out[:20],
    )


async def recycle_card_atomic(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    card_id: uuid.UUID,
) -> RecycleCardResponse:
    """
    Atomic PostgreSQL transaction (`SELECT ... FOR UPDATE` on UserCard and User).
    Prevents double-recycling under concurrent requests, rejects cards locked by active trades,
    and decrements global `{N} COPIES LEFT`.
    """
    now = datetime.now(timezone.utc)
    eco = await get_game_config(session, "economy")

    card_res = await session.execute(
        select(UserCard).where(UserCard.id == card_id).with_for_update(of=UserCard)
    )
    card = card_res.scalar_one_or_none()
    if card is None or card.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Card not found in your inventory.",
        )
    if card.is_recycled:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Card has already been recycled.",
        )
    if card.locked_by_trade_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Card is currently locked in an active trade.",
        )
    if card.locked_in_top5_week is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette cassette est verrouillée dans ta programmation en cours jusqu'au Tape Report.",
        )

    short = await session.get(ShortCatalog, card.video_id)
    assert short is not None

    user_res = await session.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = user_res.scalar_one()

    is_lost_media = short.status == ShortStatus.LOST_MEDIA.value
    shards_awarded = compute_recycle_shards(
        current_rarity=short.current_rarity,
        holo_variant=card.holo_variant,
        is_lost_media=is_lost_media,
        economy_cfg=eco,
    )

    card.is_recycled = True
    card.recycled_at = now
    user.shards_balance += shards_awarded
    record_shard_movement(
        session,
        user_id=user.id,
        delta=shards_awarded,
        balance_after=user.shards_balance,
        motif=ShardLedgerMotif.RECYCLAGE.value,
        ref_id=str(card.id),
    )

    await session.execute(
        delete(ShowcaseSlot).where(ShowcaseSlot.user_card_id == card.id)
    )

    await record_quest_progress(
        session, user.id, QuestActionType.RECYCLE_CARD.value, amount=1, now=now
    )

    await session.flush()
    await recompute_user_box_progress(
        session,
        user=user,
        trigger_source="recycle",
        allow_rewards=False,
        now=now,
    )
    copies_left_after = int(
        (
            await session.execute(
                select(func.count(UserCard.id)).where(
                    UserCard.video_id == card.video_id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalar()
        or 0
    )

    await session.commit()

    return RecycleCardResponse(
        card_id=card.id,
        shards_awarded=shards_awarded,
        was_lost_media=is_lost_media,
        holo_variant=card.holo_variant,
        new_shards_balance=user.shards_balance,
        copies_left_after=copies_left_after,
    )


async def get_user_card_detail(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    card_id: uuid.UUID,
) -> UserCardOut:
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    weekly_metric = str(configs.get("weekly_metric", {}).get("metric", "entrees"))
    walkout_cfg = configs.get("walkout_thresholds")
    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    res = await session.execute(
        select(UserCard).where(UserCard.id == card_id, UserCard.user_id == user_id)
    )
    card = res.scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found.")

    proposed_by = None
    if card.short and card.short.discovered_by_user_id:
        scout = await session.get(User, card.short.discovered_by_user_id)
        if scout and scout.username:
            proposed_by = scout.username

    copies_left_map = await get_copies_left_map(session, [card.video_id])
    box_tracks_map = await get_user_card_box_tracks_map(
        session, user_id=user_id, video_ids=[card.video_id]
    )

    hist_rows = (
        await session.execute(
            select(CardTradeHistory)
            .where(CardTradeHistory.user_card_id == card.id)
            .order_by(CardTradeHistory.traded_at.desc())
            .limit(20)
        )
    ).scalars().all()
    history = [
        CardTradeHistoryOut(
            from_username=h.from_username,
            to_username=h.to_username,
            traded_at=h.traded_at,
        )
        for h in hist_rows
    ]
    return serialize_user_card(
        card,
        economy_cfg=eco,
        proposed_by_username=proposed_by,
        trade_history=history,
        copies_left=copies_left_map.get(card.video_id, 0 if card.is_recycled else 1),
        box_tracks=box_tracks_map.get(card.video_id, []),
        weekly_metric=weekly_metric,
        case_tiers=case_tiers,
        case_finishes=case_finishes,
        walkout_cfg=walkout_cfg,
    )


async def mark_card_watched_atomic(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    card_id: uuid.UUID,
) -> dict:
    """
    Marks a tape as watched and optionally awards +5 Shards (cap 20/day) on first watch
    when `feature_flags.first_watch_reward_enabled` is True (Manifeste §10.2).
    Lost Media / suspended tapes have no playable Short and never grant watch Shards.
    """
    now = datetime.now(timezone.utc)
    today = now.date()
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    flags = configs.get("feature_flags", {})
    reward_enabled = bool(flags.get("first_watch_reward_enabled", True))

    card_res = await session.execute(
        select(UserCard)
        .where(UserCard.id == card_id, UserCard.user_id == user_id)
        .with_for_update(of=UserCard)
    )
    card = card_res.scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found.")

    short = await session.get(ShortCatalog, card.video_id)
    is_playable = short is not None and short.status == ShortStatus.ACTIVE.value

    user_res = await session.execute(select(User).where(User.id == user_id).with_for_update())
    user = user_res.scalar_one()

    first_watch = card.watched_at is None
    shards_awarded = 0

    if first_watch and is_playable:
        card.watched_at = now
        if reward_enabled:
            if user.daily_watch_date != today:
                user.daily_watch_date = today
                user.daily_watch_shards = 0
            per_watch = int(eco.get("first_watch_shards", 5))
            daily_cap = int(eco.get("first_watch_daily_cap_shards", 20))
            remaining = max(0, daily_cap - user.daily_watch_shards)
            shards_awarded = min(per_watch, remaining)
            if shards_awarded > 0:
                user.daily_watch_shards += shards_awarded
                user.shards_balance += shards_awarded
        await record_quest_progress(
            session, user.id, QuestActionType.WATCH_TAPE.value, amount=1, now=now
        )

    await session.commit()
    return {
        "first_watch": first_watch and is_playable,
        "shards_awarded": shards_awarded,
        "shards_balance": user.shards_balance,
    }


async def search_active_catalog(
    session: AsyncSession,
    *,
    q: str | None = None,
    theme: str | None = None,
    rarity: str | None = None,
    include_lost_media: bool = False,
    limit: int = 40,
    offset: int = 0,
) -> list[ShortMetaOut]:
    stmt = select(ShortCatalog).where(ShortCatalog.is_dev_simulation.is_(False))
    if q and q.strip():
        # Lost Media tapes have no title or creator, so title search only matches active Shorts
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            ShortCatalog.status == ShortStatus.ACTIVE.value,
            ShortCatalog.clean_title.ilike(pattern) | ShortCatalog.channel_title.ilike(pattern),
        )
    elif include_lost_media:
        stmt = stmt.where(
            ShortCatalog.status.in_(
                [ShortStatus.ACTIVE.value, ShortStatus.LOST_MEDIA.value]
            )
        )
    else:
        stmt = stmt.where(ShortCatalog.status == ShortStatus.ACTIVE.value)

    if theme:
        stmt = stmt.where(ShortCatalog.theme == theme)
    if rarity:
        stmt = stmt.where(ShortCatalog.current_rarity == rarity)

    stmt = stmt.order_by(ShortCatalog.view_count.desc()).offset(offset).limit(limit)
    rows = (await session.execute(stmt)).scalars().all()
    copies_left_map = await get_copies_left_map(session, (s.video_id for s in rows))
    return [
        serialize_short(s, copies_left=copies_left_map.get(s.video_id, 0))
        for s in rows
    ]


async def get_catalog_short_detail(
    session: AsyncSession,
    *,
    video_id: str,
    user_id: uuid.UUID | None = None,
) -> ShortMetaOut:
    """Public library / share fiche endpoint (§18.1 & §19.3: supports active and ERASED fiches)."""
    short = await session.get(ShortCatalog, video_id)
    if short is None or short.status not in (
        ShortStatus.ACTIVE.value,
        ShortStatus.LOST_MEDIA.value,
        ShortStatus.SUSPENDED.value,
    ):
        raise HTTPException(status_code=404, detail="Short not found in catalog.")

    proposed_by = None
    if short.discovered_by_user_id:
        scout = await session.get(User, short.discovered_by_user_id)
        if scout and scout.username:
            proposed_by = scout.username

    copies_left_map = await get_copies_left_map(session, [short.video_id])
    box_tracks = await get_short_box_tracks_for_library(
        session, video_id=short.video_id, user_id=user_id
    )
    return serialize_short(
        short,
        proposed_by_username=proposed_by,
        copies_left=copies_left_map.get(short.video_id, 0),
        box_tracks=box_tracks,
    )
