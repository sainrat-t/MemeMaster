"""
Public Cinema Showcase (/@pseudo) & Shareable PNG Image Export (SPEC_V1 §4.5, EPIC-09 E9-S5).
100% cinema model (`Film`, 18 rayon genre colors, exemplars with case finish & bonus stickers):
  - Exposes *Programmation en cours* strictly after Tuesday 17h01 (Europe/Paris) and with
    ZERO current-week stats/scores before Tape Report publication (same airtightness as Ciné-Club).
  - Exposes best published scores (`LineupScore.is_published == True`), favorite cassettes, and cinema badges.
  - Generates clean PNG cards in 9:16 Story (1080x1920) and 16:9 OG (1200x630).
"""

from __future__ import annotations

import uuid
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import HTTPException, status
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.constants import (
    DEFAULT_GAME_CONFIGS,
    DEFAULT_STICKER_EFFECT_PARAMS,
    GENRE_RAYON_META,
    OBSOLETE_SHORTS_ACHIEVEMENT_CODES,
    STICKER_METADATA_BY_CODE,
    ShardLedgerMotif,
)
from app.core.game_config import get_all_game_configs, get_game_config
from app.models.catalog import ShortCatalog, StickerDefinition
from app.models.film import Film
from app.models.game import ShowcaseSlot, UserAchievement, UserCard
from app.models.lineup import Lineup, LineupScore, WeeklyTapeReportRun
from app.models.social import WishlistEntry
from app.models.user import User
from app.schemas import (
    ShowcaseCurrentLineupOut,
    ShowcaseLineupRoomOut,
    ShowcaseOut,
    ShowcasePublishedScoreOut,
)
from app.services.card_presenter import serialize_short, serialize_user_card
from app.services.case_service import load_case_finishes, load_case_tiers
from app.services.cine_club_service import is_fog_lifted_for_week
from app.services.inventory_service import compute_collection_stats
from app.services.ledger_service import record_shard_movement
from app.services.lineup_service import compute_cinema_week_schedule
from app.services.tape_report_service import get_copies_left_map
from app.services.trade_locks import waiting_at_counter

RARITY_COLORS: dict[str, tuple[int, int, int]] = {
    "common": (138, 142, 150),
    "uncommon": (36, 180, 106),
    "rare": (61, 123, 255),
    "epic": (147, 82, 255),
    "legendary": (231, 194, 86),
    "mythic": (255, 46, 91),
    "iconic": (250, 248, 242),
}

DEFAULT_RAYON_RGB: tuple[int, int, int] = (61, 111, 216)  # DRA fallback


def _fmt_int_fr(val: int) -> str:
    return f"{int(val):,}".replace(",", " ")


def _genre_rgb_and_label(genres: list[str] | None) -> tuple[tuple[int, int, int], str]:
    if genres:
        code = str(genres[0]).strip().upper()
        meta = GENRE_RAYON_META.get(code)
        if meta:
            return meta["rgb"], str(meta["name"])
    return DEFAULT_RAYON_RGB, "Cinéma"


async def _load_sticker_params_map(session: AsyncSession) -> dict[str, dict]:
    rows = (await session.execute(select(StickerDefinition))).scalars().all()
    out = {k: dict(v) for k, v in DEFAULT_STICKER_EFFECT_PARAMS.items()}
    for row in rows:
        if isinstance(row.effect_params_json, dict) and row.effect_params_json:
            out[row.code] = dict(row.effect_params_json)
    return out


async def update_user_showcase(
    session: AsyncSession,
    user: User,
    card_ids: list[uuid.UUID],
) -> ShowcaseOut:
    if not user.username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choisis ton @pseudo public avant de configurer ta vitrine.",
        )
    if len(card_ids) > user.showcase_max_slots:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Tu disposes de {user.showcase_max_slots} emplacements de vitrine (extension possible jusqu'à 8).",
        )
    if len(set(card_ids)) != len(card_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ta vitrine ne peut pas contenir deux fois le même exemplaire.",
        )

    cards_res = await session.execute(
        select(UserCard).where(
            UserCard.id.in_(card_ids),
            UserCard.user_id == user.id,
            UserCard.is_recycled.is_(False),
            ~waiting_at_counter(),
        )
    )
    found = {c.id: c for c in cards_res.scalars().all()}
    if len(found) != len(card_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Toutes les cassettes de ta vitrine doivent t'appartenir et ne pas être recyclées.",
        )

    await session.execute(delete(ShowcaseSlot).where(ShowcaseSlot.user_id == user.id))
    for idx, cid in enumerate(card_ids, start=1):
        session.add(ShowcaseSlot(user_id=user.id, slot_index=idx, user_card_id=cid))

    await session.commit()
    return await get_public_showcase(session, user.username)


async def get_public_showcase(
    session: AsyncSession,
    username: str,
    *,
    now: datetime | None = None,
) -> ShowcaseOut:
    settings = get_settings()
    configs = await get_all_game_configs(session)
    eco = configs.get("economy") or DEFAULT_GAME_CONFIGS["economy"]
    sched_cfg = configs.get("schedule_and_rules") or DEFAULT_GAME_CONFIGS["schedule_and_rules"]
    wm_cfg = configs.get("weekly_metric") or DEFAULT_GAME_CONFIGS["weekly_metric"]
    metric_used = str(wm_cfg.get("metric") or "entrees").lower()

    user_res = await session.execute(
        select(User).where(func.lower(User.username) == username.strip().lower())
    )
    user = user_res.scalar_one_or_none()
    if user is None or not user.username:
        raise HTTPException(status_code=404, detail=f"Joueur '@{username}' introuvable.")

    slots_res = await session.execute(
        select(ShowcaseSlot)
        .where(ShowcaseSlot.user_id == user.id)
        .order_by(ShowcaseSlot.slot_index.asc())
    )
    slots = slots_res.scalars().unique().all()

    wl_rows = (
        await session.execute(
            select(ShortCatalog)
            .join(WishlistEntry, WishlistEntry.video_id == ShortCatalog.video_id)
            .where(WishlistEntry.user_id == user.id)
            .order_by(WishlistEntry.created_at.desc())
            .limit(20)
        )
    ).scalars().all()

    active_slot_cards = [
        slot.user_card for slot in slots if slot.user_card and not slot.user_card.is_recycled
    ]
    all_vids = [c.video_id for c in active_slot_cards] + [s.video_id for s in wl_rows]
    copies_map = await get_copies_left_map(session, all_vids)

    # Load canonical Film records for showcase cards & wishlist items
    film_ids = [c.film_id for c in active_slot_cards if c.film_id is not None]
    films_by_id: dict[uuid.UUID, Film] = {}
    films_by_vid: dict[str, Film] = {}
    film_conds = []
    if film_ids:
        film_conds.append(Film.id.in_(film_ids))
    if all_vids:
        film_conds.append(Film.video_id.in_(all_vids))
    if film_conds:
        f_rows = (
            await session.execute(select(Film).where(or_(*film_conds)))
        ).scalars().all()
        for f in f_rows:
            films_by_id[f.id] = f
            films_by_vid[f.video_id] = f

    case_tiers = await load_case_tiers(session)
    case_finishes = {f.code: f for f in await load_case_finishes(session)}
    sticker_params = await _load_sticker_params_map(session)

    cards = []
    for card in active_slot_cards:
        film_obj = (
            films_by_id.get(card.film_id) if card.film_id else None
        ) or films_by_vid.get(card.video_id)
        if film_obj is not None and card.film is None:
            card.film = film_obj
        cards.append(
            serialize_user_card(
                card,
                economy_cfg=eco,
                copies_left=copies_map.get(card.video_id, 1),
                case_tiers=case_tiers,
                case_finishes=case_finishes,
                sticker_effect_params=sticker_params,
                weekly_metric=metric_used,
            )
        )

    wishlist_out = []
    for s_row in wl_rows:
        film_obj = films_by_vid.get(s_row.video_id)
        wishlist_out.append(
            serialize_short(
                s_row,
                copies_left=copies_map.get(s_row.video_id, 0),
                film=film_obj,
            )
        )

    # --- Programmation en cours (strictly gated by Tuesday 17h01 Europe/Paris fog-lift, ZERO current-week scores) ---
    sched = compute_cinema_week_schedule(now=now, schedule_cfg=sched_cfg)
    target_wk = sched["in_theaters_week_key"]
    run = await session.get(WeeklyTapeReportRun, target_wk)
    fog_lifted, fog_at = is_fog_lifted_for_week(
        target_wk, run=run, schedule_cfg=sched_cfg, now=now
    )

    current_lineup_out: ShowcaseCurrentLineupOut
    if not fog_lifted:
        current_lineup_out = ShowcaseCurrentLineupOut(
            week_key=target_wk,
            fog_lifted=False,
            fog_lifted_at=fog_at.isoformat(),
            is_auto_renewed=False,
            rooms=[],
        )
    else:
        lineup = (
            await session.execute(
                select(Lineup)
                .options(selectinload(Lineup.slots))
                .where(
                    Lineup.user_id == user.id,
                    Lineup.week_key == target_wk,
                    Lineup.status.in_(["locked", "scored"]),
                )
            )
        ).scalar_one_or_none()
        rooms_out: list[ShowcaseLineupRoomOut] = []
        if lineup is not None:
            for slot in sorted(lineup.slots, key=lambda sl: sl.room_number):
                snap = slot.snapshot_json or {}
                raw_stickers = snap.get("stickers") or snap.get("bonus_stickers") or []
                sticker_names: list[str] = []
                for st in raw_stickers:
                    if isinstance(st, dict):
                        code = str(st.get("code") or "")
                        meta = STICKER_METADATA_BY_CODE.get(code, {})
                        sticker_names.append(str(meta.get("name") or code))
                rooms_out.append(
                    ShowcaseLineupRoomOut(
                        room_number=slot.room_number,
                        title=str(snap.get("title") or "Film"),
                        poster_path=snap.get("poster_path"),
                        rarity=str(snap.get("current_rarity") or "common"),
                        genres=list(snap.get("genres") or []),
                        case_display_name=str(snap.get("case_display_name") or "Standard"),
                        case_tier=int(snap.get("case_tier") or 0),
                        stickers_count=len(raw_stickers),
                        bonus_stickers=sticker_names,
                    )
                )
        current_lineup_out = ShowcaseCurrentLineupOut(
            week_key=target_wk,
            fog_lifted=True,
            fog_lifted_at=fog_at.isoformat(),
            is_auto_renewed=bool(lineup.is_auto_renewed) if lineup else False,
            rooms=rooms_out,
        )

    # --- Best PUBLISHED scores only (strict airtightness: NEVER leaks unpublished scores) ---
    published_scores = (
        await session.execute(
            select(LineupScore)
            .where(
                LineupScore.user_id == user.id,
                LineupScore.is_published.is_(True),
            )
            .order_by(LineupScore.final_score.desc())
            .limit(5)
        )
    ).scalars().all()
    best_scores_out = [
        ShowcasePublishedScoreOut(
            week_key=sc.week_key,
            final_score=int(sc.final_score),
            total_chips=int(sc.total_chips),
            total_multi=round(float(sc.total_multi), 2),
            percentile_rank=sc.percentile_rank,
            combos_count=len(sc.combos_json or []),
        )
        for sc in published_scores
    ]

    # --- Cinema badges (filter out obsolete Shorts / Archivist achievements) ---
    stats = await compute_collection_stats(session, user.id)
    ach_res = await session.execute(
        select(UserAchievement).where(UserAchievement.user_id == user.id)
    )
    badges: list[str] = []
    if user.profile_title:
        badges.append(user.profile_title)
    for ua in ach_res.scalars().unique().all():
        if (
            ua.achievement
            and ua.achievement_code not in OBSOLETE_SHORTS_ACHIEVEMENT_CODES
            and ua.achievement.title not in badges
        ):
            badges.append(ua.achievement.title)

    base = settings.APP_BASE_URL.rstrip("/")
    return ShowcaseOut(
        username=user.username,
        profile_title=user.profile_title,
        collection_score=stats.collection_score,
        unique_cards_owned=stats.unique_cards_owned,
        total_cards_owned=stats.total_cards_owned,
        max_slots=user.showcase_max_slots,
        badges=badges,
        cards=cards,
        wishlist=wishlist_out,
        current_lineup=current_lineup_out,
        best_scores=best_scores_out,
        equipped_avatar_cosmetic=user.equipped_avatar_cosmetic,
        avatar=user.avatar_json,
        story_export_url=f"{base}/@{user.username}/export.png?format=story",
        og_export_url=f"{base}/@{user.username}/export.png?format=og",
    )


async def buy_showcase_slot_atomic(session: AsyncSession, user_id: uuid.UUID) -> dict:
    """Unlock +1 showcase slot (6 base -> max 8) for 500 Bobines (traced in shard_ledger)."""
    eco = await get_game_config(session, "economy")
    max_allowed = int(eco.get("showcase_max_slots", 8))
    cost = int(eco.get("showcase_slot_cost_shards", 500))

    user = (
        await session.execute(select(User).where(User.id == user_id).with_for_update())
    ).scalar_one()
    if user.showcase_max_slots >= max_allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ta vitrine est déjà à capacité maximale ({max_allowed} emplacements).",
        )
    if user.shards_balance < cost:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Bobines insuffisantes ({user.shards_balance} < {cost}).",
        )
    user.shards_balance -= cost
    user.showcase_max_slots += 1
    if cost > 0:
        record_shard_movement(
            session,
            user_id=user.id,
            delta=-cost,
            balance_after=user.shards_balance,
            motif=ShardLedgerMotif.COSMETIQUE.value,
            ref_id=f"showcase_slot:{user.showcase_max_slots}",
        )
    await session.commit()
    return {
        "showcase_max_slots": user.showcase_max_slots,
        "shards_balance": user.shards_balance,
    }


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ):
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default()


def render_showcase_png(
    showcase: ShowcaseOut,
    fmt: Literal["story", "og"] = "og",
) -> Path:
    """Renders a cinema showcase PNG (1080x1920 Story or 1200x630 OG) and writes it to EXPORTS_DIR."""
    settings = get_settings()
    exports_dir = Path(settings.EXPORTS_DIR)
    exports_dir.mkdir(parents=True, exist_ok=True)

    width, height = (1080, 1920) if fmt == "story" else (1200, 630)
    img = Image.new("RGB", (width, height), color=(20, 21, 24))
    draw = ImageDraw.Draw(img)

    header_h = 160 if fmt == "og" else 280
    draw.rectangle([(0, 0), (width, header_h)], fill=(31, 33, 38))
    draw.rectangle([(0, header_h - 6), (width, header_h)], fill=(255, 212, 59))

    font_title = _load_font(42 if fmt == "og" else 64)
    font_sub = _load_font(22 if fmt == "og" else 32)
    font_card = _load_font(20 if fmt == "og" else 28)
    font_small = _load_font(16 if fmt == "og" else 22)

    draw.text(
        (48, 28 if fmt == "og" else 54),
        f"@{showcase.username}",
        fill=(232, 230, 225),
        font=font_title,
    )
    best_score_str = (
        f"Record : {_fmt_int_fr(showcase.best_scores[0].final_score)} pts"
        if showcase.best_scores
        else "Vitrine cinéma"
    )
    draw.text(
        (48, 94 if fmt == "og" else 148),
        f"{best_score_str}  |  Films uniques : {showcase.unique_cards_owned}  |  Cassettes : {showcase.total_cards_owned}",
        fill=(162, 159, 151),
        font=font_sub,
    )
    draw.text(
        (width - 230 if fmt == "og" else 48, 36 if fmt == "og" else 206),
        "filmarena",
        fill=(255, 212, 59),
        font=font_sub,
    )

    cols, rows = (2, 3) if fmt == "story" else (3, 2)
    margin_x = 48
    top_y = header_h + (28 if fmt == "og" else 44)
    gap = 24
    card_w = (width - margin_x * 2 - gap * (cols - 1)) // cols
    card_h = (height - top_y - 76 - gap * (rows - 1)) // rows

    for idx, card in enumerate(showcase.cards[:6]):
        r = idx // cols
        c = idx % cols
        x0 = margin_x + c * (card_w + gap)
        y0 = top_y + r * (card_h + gap)
        x1 = x0 + card_w
        y1 = y0 + card_h

        rarity_rgb = RARITY_COLORS.get(card.current_rarity, (138, 142, 150))
        genre_rgb, genre_label = _genre_rgb_and_label(card.short.genres)

        draw.rounded_rectangle(
            [(x0, y0), (x1, y1)],
            radius=16,
            fill=(31, 33, 38),
            outline=rarity_rgb,
            width=4,
        )
        # Rayon genre stripe
        draw.rounded_rectangle(
            [(x0 + 12, y0 + 12), (x1 - 12, y0 + 26)],
            radius=6,
            fill=genre_rgb,
        )

        raw_title = card.short.clean_title or "Film"
        title = raw_title[:26] + ("…" if len(raw_title) > 26 else "")
        draw.text((x0 + 16, y0 + 40), title, fill=(232, 230, 225), font=font_card)

        draw.text(
            (x0 + 16, y0 + 76),
            f"{card.current_rarity.upper()}  •  {genre_label.upper()}",
            fill=rarity_rgb,
            font=font_small,
        )

        tags: list[str] = []
        if card.case_impact and card.case_impact.tier > 0:
            tags.append(f"BOÎTIER {card.case_impact.display_name.upper()}")
        elif card.holo_variant and card.holo_variant != "none":
            tags.append(card.holo_variant.replace("holo_", "").upper())
        if card.sticker_impacts:
            tags.append(f"{len(card.sticker_impacts)} STICKER{'S' if len(card.sticker_impacts) > 1 else ''}")
        if card.short.film_status == "ARCHIVED":
            tags.append("ARCHIVED")
        if tags:
            draw.text((x0 + 16, y0 + 110), " · ".join(tags), fill=(255, 212, 59), font=font_small)

        footer_meta = card.short.director or "Cinéma en salle"
        if card.short.release_year:
            footer_meta = f"{footer_meta[:22]} · {card.short.release_year}"
        draw.text((x0 + 16, y1 - 36), footer_meta, fill=(162, 159, 151), font=font_small)

    badges_str = "Badges : " + (", ".join(showcase.badges[:4]) if showcase.badges else "Nouveau programmateur")
    draw.text((48, height - 48), badges_str, fill=(162, 159, 151), font=font_small)

    safe_user = "".join(ch for ch in showcase.username.lower() if ch.isalnum() or ch == "_")
    out_path = exports_dir / f"showcase_{safe_user}_{fmt}.png"
    img.save(out_path, format="PNG")
    return out_path
