"""Inventory, Collection Score, Theme/Creator completion & Atomic Card Recycling service."""

from __future__ import annotations

import uuid
from collections import Counter
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import (
    DEFAULT_STICKER_EFFECT_PARAMS,
    FilmStatus,
    HoloVariant,
    QuestActionType,
    RARITY_RANK,
    ShardLedgerMotif,
    ShortStatus,
)
from app.core.game_config import get_all_game_configs, get_game_config
from app.models.cabin import CabinPlayer
from app.models.catalog import ShortCatalog, StickerDefinition
from app.models.config import ThemeDefinition
from app.models.film import Film
from app.models.game import ShowcaseSlot, UserCard
from app.models.lineup import Lineup, LineupSlot
from app.models.social import CardTradeHistory
from app.models.user import User
from app.schemas import (
    BulkRecycleCardsResponse,
    CardTradeHistoryOut,
    CollectionStatsOut,
    CraftCardResponse,
    CraftStatusOut,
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
from app.services.card_presenter import (
    _resolve_case_finish_and_tier,
    compute_recycle_shards,
    serialize_short,
    serialize_user_card,
)
from app.services.case_service import load_case_finishes, load_case_tiers
from app.services.ledger_service import record_shard_movement
from app.services.quest_service import record_quest_progress, unlock_achievement
from app.services.tape_report_service import get_copies_left_map
from app.services.trade_locks import ALBUM_RECYCLE_ERROR, ensure_not_in_album, waiting_at_counter
from app.services.wishlist_service import fulfil_wishes


async def _load_sticker_params_map(session: AsyncSession) -> dict[str, dict]:
    rows = (await session.execute(select(StickerDefinition))).scalars().all()
    out = {k: dict(v) for k, v in DEFAULT_STICKER_EFFECT_PARAMS.items()}
    for row in rows:
        if isinstance(row.effect_params_json, dict) and row.effect_params_json:
            out[row.code] = dict(row.effect_params_json)
    return out


async def _is_card_frozen_in_locked_lineup(session: AsyncSession, card: UserCard) -> bool:
    if getattr(card, "locked_in_top5_week", None) is not None:
        return True
    exists = (
        await session.execute(
            select(LineupSlot.id)
            .join(Lineup, Lineup.id == LineupSlot.lineup_id)
            .where(LineupSlot.user_card_id == card.id, Lineup.status == "locked")
            .limit(1)
        )
    ).scalar_one_or_none()
    return exists is not None


async def list_user_inventory(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    video_id: str | None = None,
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
    sticker_params = await _load_sticker_params_map(session)
    stmt = (
        select(UserCard)
        .join(ShortCatalog, ShortCatalog.video_id == UserCard.video_id)
        .where(UserCard.user_id == user_id, UserCard.is_recycled.is_(False), ~waiting_at_counter())
        .order_by(UserCard.pulled_at.desc(), UserCard.id.desc())
    )
    if video_id:
        stmt = stmt.where(UserCard.video_id == video_id)
    if theme:
        stmt = stmt.where(ShortCatalog.theme == theme)
    if rarity:
        stmt = stmt.where(ShortCatalog.current_rarity == rarity)
    if holo_variant:
        stmt = stmt.where(UserCard.holo_variant == holo_variant)
    if lost_media_only:
        stmt = stmt.where(ShortCatalog.status == ShortStatus.LOST_MEDIA.value)

    needs_python_filter = early_pull_only or duplicates_only
    if not needs_python_filter:
        stmt = stmt.offset(offset).limit(limit)

    rows = (await session.execute(stmt)).scalars().unique().all()
    if not rows:
        return []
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

    video_counts = Counter(c.video_id for c in rows) if duplicates_only else None
    in_album = await album_card_ids(session, user_id)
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
            sticker_effect_params=sticker_params,
            walkout_cfg=walkout_cfg,
        )
        item.in_album = card.id in in_album
        if early_pull_only and not item.is_early_pull:
            continue
        if duplicates_only and video_counts is not None and video_counts[card.video_id] < 2:
            continue
        serialized.append(item)

    if needs_python_filter:
        return serialized[offset : offset + limit]
    return serialized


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
            ~waiting_at_counter(),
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
    if await _is_card_frozen_in_locked_lineup(session, card):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette cassette est gelée dans une programmation verrouillée jusqu'à la publication du Tape Report.",
        )
    await ensure_not_in_album(session, [card.id], ALBUM_RECYCLE_ERROR)

    short = await session.get(ShortCatalog, card.video_id)
    assert short is not None

    # Resolve linked Film to detect ARCHIVED status cleanly (M§14: no x2.5 bonus on ARCHIVED films)
    film_obj = None
    if getattr(card, "film_id", None) is not None:
        film_obj = await session.get(Film, card.film_id)
    if film_obj is None:
        film_obj = (
            await session.execute(select(Film).where(Film.video_id == card.video_id))
        ).scalar_one_or_none()

    verdict_film = (
        short.ai_verdict_json.get("film")
        if isinstance(getattr(short, "ai_verdict_json", None), dict)
        and isinstance(short.ai_verdict_json.get("film"), dict)
        else None
    )
    is_archived_film = bool(
        (film_obj is not None and film_obj.status == FilmStatus.ARCHIVED.value)
        or (verdict_film is not None and str(verdict_film.get("film_status") or "").upper() == FilmStatus.ARCHIVED.value)
    )
    is_lost_media = (short.status == ShortStatus.LOST_MEDIA.value) and not is_archived_film

    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    _finish_spec, tier_spec = _resolve_case_finish_and_tier(card, case_tiers, case_finishes)

    user_res = await session.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = user_res.scalar_one()

    current_rarity = film_obj.current_rarity if film_obj is not None else short.current_rarity
    shards_awarded = compute_recycle_shards(
        current_rarity=current_rarity,
        holo_variant=card.holo_variant,
        is_lost_media=is_lost_media,
        is_archived_film=is_archived_film,
        economy_cfg=eco,
        case_tier_recycle_mult=tier_spec.recycle_multiplier,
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


async def recycle_cards_bulk_atomic(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    card_ids: list[uuid.UUID],
) -> BulkRecycleCardsResponse:
    """
    Atomic PostgreSQL transaction (`SELECT ... FOR UPDATE` on all target UserCards in deterministic
    ID order and on User). Prevents double-recycling, rejects any card locked by active trades or
    frozen in a locked lineup, awards exact per-exemplar Bobines, records shard_ledger entries,
    updates quests/box progress, and returns updated global copies_left per video_id.
    """
    unique_ids = list(dict.fromkeys(card_ids))
    if not unique_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Sélectionne au moins une cassette à recycler.",
        )

    now = datetime.now(timezone.utc)
    eco = await get_game_config(session, "economy")

    cards_res = await session.execute(
        select(UserCard)
        .where(UserCard.id.in_(unique_ids))
        .order_by(UserCard.id.asc())
        .with_for_update(of=UserCard)
    )
    cards = cards_res.scalars().unique().all()
    cards_by_id = {c.id: c for c in cards}

    if len(cards_by_id) != len(unique_ids) or any(c.user_id != user_id for c in cards):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Une ou plusieurs cassettes sont introuvables dans ton inventaire.",
        )

    ordered_cards = [cards_by_id[cid] for cid in unique_ids]

    for card in ordered_cards:
        if card.is_recycled:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Une ou plusieurs cassettes ont déjà été recyclées.",
            )
        if card.locked_by_trade_id is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Une ou plusieurs cassettes sont verrouillées dans un échange en cours.",
            )
        if getattr(card, "locked_in_top5_week", None) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Une ou plusieurs cassettes sont gelées dans une programmation verrouillée jusqu'à la publication du Tape Report.",
            )

    await ensure_not_in_album(session, unique_ids, ALBUM_RECYCLE_ERROR)
    frozen_in_lineup = (
        await session.execute(
            select(LineupSlot.user_card_id)
            .join(Lineup, Lineup.id == LineupSlot.lineup_id)
            .where(
                LineupSlot.user_card_id.in_(unique_ids),
                Lineup.status == "locked",
            )
            .limit(1)
        )
    ).scalar_one_or_none()
    if frozen_in_lineup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Une ou plusieurs cassettes sont gelées dans une programmation verrouillée jusqu'à la publication du Tape Report.",
        )

    video_ids = list({c.video_id for c in ordered_cards})
    shorts_rows = (
        await session.execute(
            select(ShortCatalog).where(ShortCatalog.video_id.in_(video_ids))
        )
    ).scalars().all()
    shorts_by_vid = {s.video_id: s for s in shorts_rows}

    film_ids = list({c.film_id for c in ordered_cards if getattr(c, "film_id", None) is not None})
    films_by_id: dict[uuid.UUID, Film] = {}
    if film_ids:
        for f in (await session.execute(select(Film).where(Film.id.in_(film_ids)))).scalars().all():
            films_by_id[f.id] = f

    films_by_vid: dict[str, Film] = {}
    for f in (await session.execute(select(Film).where(Film.video_id.in_(video_ids)))).scalars().all():
        films_by_vid[f.video_id] = f

    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}

    user_res = await session.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = user_res.scalar_one()

    total_shards = 0
    was_lost_media_count = 0

    for card in ordered_cards:
        short = shorts_by_vid.get(card.video_id)
        assert short is not None

        film_obj = (
            films_by_id.get(card.film_id) if getattr(card, "film_id", None) is not None else None
        ) or films_by_vid.get(card.video_id)

        verdict_film = (
            short.ai_verdict_json.get("film")
            if isinstance(getattr(short, "ai_verdict_json", None), dict)
            and isinstance(short.ai_verdict_json.get("film"), dict)
            else None
        )
        is_archived_film = bool(
            (film_obj is not None and film_obj.status == FilmStatus.ARCHIVED.value)
            or (
                verdict_film is not None
                and str(verdict_film.get("film_status") or "").upper() == FilmStatus.ARCHIVED.value
            )
        )
        is_lost_media = (short.status == ShortStatus.LOST_MEDIA.value) and not is_archived_film
        if is_lost_media:
            was_lost_media_count += 1

        _finish_spec, tier_spec = _resolve_case_finish_and_tier(card, case_tiers, case_finishes)
        current_rarity = film_obj.current_rarity if film_obj is not None else short.current_rarity
        shards_awarded = compute_recycle_shards(
            current_rarity=current_rarity,
            holo_variant=card.holo_variant,
            is_lost_media=is_lost_media,
            is_archived_film=is_archived_film,
            economy_cfg=eco,
            case_tier_recycle_mult=tier_spec.recycle_multiplier,
        )

        card.is_recycled = True
        card.recycled_at = now
        user.shards_balance += shards_awarded
        total_shards += shards_awarded

        record_shard_movement(
            session,
            user_id=user.id,
            delta=shards_awarded,
            balance_after=user.shards_balance,
            motif=ShardLedgerMotif.RECYCLAGE.value,
            ref_id=str(card.id),
        )

    await session.execute(
        delete(ShowcaseSlot).where(ShowcaseSlot.user_card_id.in_(unique_ids))
    )

    await record_quest_progress(
        session, user.id, QuestActionType.RECYCLE_CARD.value, amount=len(ordered_cards), now=now
    )

    await session.flush()
    await recompute_user_box_progress(
        session,
        user=user,
        trigger_source="recycle",
        allow_rewards=False,
        now=now,
    )

    copies_rows = (
        await session.execute(
            select(UserCard.video_id, func.count(UserCard.id))
            .where(
                UserCard.video_id.in_(video_ids),
                UserCard.is_recycled.is_(False),
            )
            .group_by(UserCard.video_id)
        )
    ).all()
    copies_left_by_video = {vid: 0 for vid in video_ids}
    for vid, cnt in copies_rows:
        copies_left_by_video[vid] = int(cnt or 0)

    await session.commit()

    return BulkRecycleCardsResponse(
        recycled_card_ids=[c.id for c in ordered_cards],
        recycled_count=len(ordered_cards),
        total_shards_awarded=total_shards,
        new_shards_balance=user.shards_balance,
        copies_left_by_video=copies_left_by_video,
        was_lost_media_count=was_lost_media_count,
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
    sticker_params = await _load_sticker_params_map(session)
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
    out = serialize_user_card(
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
    out.in_album = card.id in await album_card_ids(session, user_id)
    return out


async def album_card_ids(session: AsyncSession, user_id: uuid.UUID) -> set[uuid.UUID]:
    rows = await session.execute(select(ShowcaseSlot.user_card_id).where(ShowcaseSlot.user_id == user_id))
    return set(rows.scalars().all())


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


SUB_BADGER_DECORATIVE_STICKER: dict[str, str] = {
    "code": "sub_badger",
    "label": "Sticker promo SubBadger™",
}


def _resolve_workshop_settings(configs: dict) -> tuple[list[str], list[str], dict[str, int]]:
    ws = configs.get("workshop") or {}
    eco = configs.get("economy") or {}
    allowed_rarities = [
        str(r).lower()
        for r in (
            ws.get("allowed_rarities")
            or ["common", "uncommon", "rare", "epic", "legendary", "mythic", "iconic"]
        )
    ]
    allowed_statuses = [
        str(st).upper()
        for st in (
            ws.get("allowed_film_statuses")
            or [FilmStatus.IN_THEATERS.value, FilmStatus.UPCOMING.value]
        )
    ]
    raw_costs = ws.get("costs_by_rarity") or {}
    recycle_map = eco.get("recycle_shards") or {}
    costs_by_rarity: dict[str, int] = {}
    for r in allowed_rarities:
        if r in raw_costs:
            costs_by_rarity[r] = int(raw_costs[r])
        else:
            costs_by_rarity[r] = int(round(float(recycle_map.get(r, 25)) * 20))
    return allowed_rarities, allowed_statuses, costs_by_rarity


async def _has_met_emile(session: AsyncSession, user_id: uuid.UUID) -> bool:
    row = await session.get(CabinPlayer, user_id)
    return row is not None and row.headphones_at is not None


async def get_craft_status(
    session: AsyncSession,
    *,
    user: User,
    now: datetime | None = None,
) -> CraftStatusOut:
    """Return Émile's workshop status, costs by rarity, and droppable films (M§13.4)."""
    configs = await get_all_game_configs(session)
    allowed_rarities, allowed_statuses, costs_by_rarity = _resolve_workshop_settings(configs)
    has_met_emile = await _has_met_emile(session, user.id)

    films = (
        await session.execute(
            select(Film)
            .where(
                Film.status.in_(allowed_statuses),
                Film.current_rarity.in_(allowed_rarities),
            )
            .order_by(Film.title.asc())
        )
    ).scalars().all()

    owned_vids = set(
        (
            await session.execute(
                select(UserCard.video_id).where(
                    UserCard.user_id == user.id,
                    UserCard.is_recycled.is_(False),
                )
            )
        ).scalars().all()
    )

    films_out = [
        {
            "film_id": str(f.id),
            "video_id": f.video_id,
            "title": f.title,
            "poster_path": f.poster_path,
            "current_rarity": f.current_rarity,
            "status": f.status,
            "cost_shards": costs_by_rarity.get(f.current_rarity, 400),
            "origin_country": f.origin_country,
            "genres": list(f.genres_json or []),
            "week_number": f.week_number,
            "owned": f.video_id in owned_vids,
        }
        for f in films
    ]

    return CraftStatusOut(
        can_craft_today=has_met_emile,
        has_met_emile=has_met_emile,
        daily_limit=None,
        cost_multiplier=0,
        allowed_rarities=allowed_rarities,
        costs_by_rarity=costs_by_rarity,
        shards_balance=int(user.shards_balance),
        films=films_out,
    )


async def craft_card_atomic(
    session: AsyncSession,
    *,
    user_id: uuid.UUID,
    film_id: uuid.UUID | None = None,
    video_id: str | None = None,
    now: datetime | None = None,
) -> CraftCardResponse:
    """Atomic cassette crafting at Émile's workshop (M§13.4).

    Rules enforced:
      - Requires having met Émile in his cabin (`CabinPlayer.headphones_at is not None`).
      - Films currently in packs (`IN_THEATERS` or `UPCOMING` — rejects `POSTPONED`, `ARCHIVED`).
      - All 7 rarities allowed (`common` -> `iconic`), fixed Bobines schedule strictly > recycle value.
      - No daily cap (regulated by Bobines cost).
      - Boîtier Standard (`none`), 0 bonus stickers, NO Early Pull / orange pre-release tag,
        carries Émile's promotional decorative sticker `sub_badger` (cosmetic, travels with trades).
      - Never modifies personal pity counters.
      - Movement recorded in `shard_ledger` with motif `craft`.
    """
    if film_id is None and not (video_id and video_id.strip()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Indique le film à fabriquer (film_id ou video_id).",
        )

    ref_now = now or datetime.now(timezone.utc)
    configs = await get_all_game_configs(session)
    eco = configs["economy"]
    weekly_metric = str(configs.get("weekly_metric", {}).get("metric", "entrees"))
    walkout_cfg = configs.get("walkout_thresholds")
    allowed_rarities, allowed_statuses, costs_by_rarity = _resolve_workshop_settings(configs)

    if not await _has_met_emile(session, user_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Parle d'abord à Émile dans sa cabine.",
        )

    # Resolve target Film
    film: Film | None = None
    if film_id is not None:
        film = await session.get(Film, film_id)
    elif video_id:
        film = (
            await session.execute(select(Film).where(Film.video_id == video_id.strip()))
        ).scalar_one_or_none()

    if film is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Film introuvable dans le catalogue cinéma.",
        )

    film_status_upper = str(film.status or "").upper()
    if film_status_upper not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Seuls les films présents dans les packs peuvent être fabriqués "
                f"(statut actuel : {film_status_upper})."
            ),
        )

    rarity = str(film.current_rarity or "").lower()
    if rarity not in allowed_rarities:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Rareté '{rarity}' non éligible à l'atelier "
                f"(autorisées : {', '.join(allowed_rarities)})."
            ),
        )

    cost_shards = int(costs_by_rarity[rarity])

    # Lock User row to prevent concurrent overdraft (no daily craft cap, M§13.4)
    user = (
        await session.execute(select(User).where(User.id == user_id).with_for_update())
    ).scalar_one()

    if user.shards_balance < cost_shards:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Solde de Bobines insuffisant ({user.shards_balance} < {cost_shards}).",
        )

    # Ensure ShortCatalog mirror exists
    short = await session.get(ShortCatalog, film.video_id)
    if short is None:
        from app.services.film_pool_service import sync_film_to_short_catalog

        short = await sync_film_to_short_catalog(session, film)

    # Deduct Bobines, create Standard exemplar with Émile's SubBadger™ decorative promo sticker (0 bonus stickers, untouched pity)
    user.shards_balance -= cost_shards

    card = UserCard(
        user_id=user.id,
        video_id=film.video_id,
        film_id=film.id,
        rarity_at_pull=rarity,
        holo_variant=HoloVariant.NONE.value,
        case_finish_code=HoloVariant.NONE.value,
        stickers_json=[],
        sticker_params_json={},
        decorative_stickers_json=[dict(SUB_BADGER_DECORATIVE_STICKER)],
        pulled_before_release=False,
        acquisition_source="craft",
        pulled_at=ref_now,
    )
    session.add(card)
    await session.flush()

    record_shard_movement(
        session,
        user_id=user.id,
        delta=-cost_shards,
        balance_after=user.shards_balance,
        motif=ShardLedgerMotif.CRAFT.value,
        ref_id=str(card.id),
    )

    await fulfil_wishes(session, user.id, [card.video_id])
    await session.commit()
    await session.refresh(card)

    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    sticker_params = await _load_sticker_params_map(session)
    copies_map = await get_copies_left_map(session, [card.video_id])

    card_out = serialize_user_card(
        card,
        short=short,
        economy_cfg=eco,
        copies_left=copies_map.get(card.video_id, 1),
        weekly_metric=weekly_metric,
        case_tiers=case_tiers,
        case_finishes=case_finishes,
        sticker_effect_params=sticker_params,
        walkout_cfg=walkout_cfg,
    )

    return CraftCardResponse(
        card=card_out,
        cost_shards=cost_shards,
        new_shards_balance=int(user.shards_balance),
    )
