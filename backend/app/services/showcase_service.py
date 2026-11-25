"""
Public Trainer Showcase (/@username) & Shareable PNG Image Export (SPEC_V1 §4.1).
Generates clean trainer cards in:
- 9:16 Story (1080x1920)
- 16:9 OpenGraph / X / Discord (1200x630)
"""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Literal

from fastapi import HTTPException, status
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.game_config import get_game_config
from app.models.catalog import ShortCatalog
from app.models.game import ShowcaseSlot, UserAchievement, UserCard
from app.models.social import WishlistEntry
from app.models.user import User
from app.schemas import ShowcaseOut
from app.services.card_presenter import serialize_short, serialize_user_card
from app.services.inventory_service import compute_collection_stats
from app.services.tape_report_service import get_copies_left_map

RARITY_COLORS: dict[str, tuple[int, int, int]] = {
    "common": (148, 163, 184),
    "uncommon": (36, 180, 106),
    "rare": (47, 111, 255),
    "epic": (147, 82, 255),
    "legendary": (231, 194, 86),
    "mythic": (255, 46, 91),
    "iconic": (250, 248, 242),
}

THEME_COLORS: dict[str, tuple[int, int, int]] = {
    "humor": (201, 143, 0),
    "gaming": (122, 79, 224),
    "sports": (214, 60, 60),
    "science": (28, 143, 168),
    "animals": (47, 168, 90),
    "music": (201, 61, 140),
    "irl": (208, 106, 18),
    "culture": (79, 91, 213),
    "cooking": (60, 199, 165),
}


async def update_user_showcase(
    session: AsyncSession,
    user: User,
    card_ids: list[uuid.UUID],
) -> ShowcaseOut:
    if not user.username:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Set your public @username before configuring your showcase.",
        )
    if len(card_ids) > user.showcase_max_slots:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You have {user.showcase_max_slots} showcase slots unlocked (buy extra slots up to 8).",
        )
    if len(set(card_ids)) != len(card_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Showcase slots cannot contain duplicate card IDs.",
        )

    cards_res = await session.execute(
        select(UserCard).where(
            UserCard.id.in_(card_ids),
            UserCard.user_id == user.id,
            UserCard.is_recycled.is_(False),
        )
    )
    found = {c.id: c for c in cards_res.scalars().all()}
    if len(found) != len(card_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="All showcase cards must belong to you and not be recycled.",
        )

    await session.execute(delete(ShowcaseSlot).where(ShowcaseSlot.user_id == user.id))
    for idx, cid in enumerate(card_ids, start=1):
        session.add(ShowcaseSlot(user_id=user.id, slot_index=idx, user_card_id=cid))

    await session.commit()
    return await get_public_showcase(session, user.username)


async def get_public_showcase(session: AsyncSession, username: str) -> ShowcaseOut:
    settings = get_settings()
    eco = await get_game_config(session, "economy")

    user_res = await session.execute(
        select(User).where(func.lower(User.username) == username.strip().lower())
    )
    user = user_res.scalar_one_or_none()
    if user is None or not user.username:
        raise HTTPException(status_code=404, detail=f"Trainer '@{username}' not found.")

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

    all_vids = [
        slot.user_card.video_id
        for slot in slots
        if slot.user_card and not slot.user_card.is_recycled
    ] + [s.video_id for s in wl_rows]
    copies_map = await get_copies_left_map(session, all_vids)

    cards = [
        serialize_user_card(
            slot.user_card,
            economy_cfg=eco,
            copies_left=copies_map.get(slot.user_card.video_id, 1),
        )
        for slot in slots
        if slot.user_card and not slot.user_card.is_recycled
    ]

    stats = await compute_collection_stats(session, user.id)
    ach_res = await session.execute(
        select(UserAchievement).where(UserAchievement.user_id == user.id)
    )
    badges = [ua.achievement.title for ua in ach_res.scalars().unique().all() if ua.achievement]

    base = settings.APP_BASE_URL.rstrip("/")
    return ShowcaseOut(
        username=user.username,
        collection_score=stats.collection_score,
        unique_cards_owned=stats.unique_cards_owned,
        total_cards_owned=stats.total_cards_owned,
        max_slots=user.showcase_max_slots,
        badges=badges,
        cards=cards,
        wishlist=[
            serialize_short(s, copies_left=copies_map.get(s.video_id, 0))
            for s in wl_rows
        ],
        equipped_avatar_cosmetic=user.equipped_avatar_cosmetic,
        story_export_url=f"{base}/@{user.username}/export.png?format=story",
        og_export_url=f"{base}/@{user.username}/export.png?format=og",
    )


async def buy_showcase_slot_atomic(session: AsyncSession, user_id: uuid.UUID) -> dict:
    """Unlock +1 showcase slot (6 base -> max 8) for 500 Shards (Manifeste §10.3)."""
    eco = await get_game_config(session, "economy")
    max_allowed = int(eco.get("showcase_max_slots", 8))
    cost = int(eco.get("showcase_slot_cost_shards", 500))

    user = (
        await session.execute(select(User).where(User.id == user_id).with_for_update())
    ).scalar_one()
    if user.showcase_max_slots >= max_allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Showcase already at maximum capacity ({max_allowed} slots).",
        )
    if user.shards_balance < cost:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient Shards ({user.shards_balance} < {cost}).",
        )
    user.shards_balance -= cost
    user.showcase_max_slots += 1
    await session.commit()
    return {
        "showcase_max_slots": user.showcase_max_slots,
        "shards_balance": user.shards_balance,
    }


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default()


def render_showcase_png(
    showcase: ShowcaseOut,
    fmt: Literal["story", "og"] = "og",
) -> Path:
    """Renders a clean trainer card PNG (1080x1920 Story or 1200x630 OG) and writes it to EXPORTS_DIR."""
    settings = get_settings()
    exports_dir = Path(settings.EXPORTS_DIR)
    exports_dir.mkdir(parents=True, exist_ok=True)

    width, height = (1080, 1920) if fmt == "story" else (1200, 630)
    img = Image.new("RGB", (width, height), color=(13, 15, 26))
    draw = ImageDraw.Draw(img)

    # Subtle header band
    draw.rectangle([(0, 0), (width, 160 if fmt == "og" else 280)], fill=(23, 27, 46))
    draw.rectangle([(0, 156 if fmt == "og" else 274), (width, 160 if fmt == "og" else 280)], fill=(108, 92, 231))

    font_title = _load_font(44 if fmt == "og" else 64)
    font_sub = _load_font(24 if fmt == "og" else 34)
    font_card = _load_font(20 if fmt == "og" else 28)
    font_small = _load_font(16 if fmt == "og" else 22)

    draw.text((48, 32 if fmt == "og" else 56), f"@{showcase.username}", fill=(255, 255, 255), font=font_title)
    draw.text(
        (48, 96 if fmt == "og" else 148),
        f"Score: {showcase.collection_score:,}  |  Unique Cards: {showcase.unique_cards_owned}  |  Total: {showcase.total_cards_owned}",
        fill=(180, 190, 220),
        font=font_sub,
    )
    draw.text(
        (width - 280 if fmt == "og" else 48, 42 if fmt == "og" else 206),
        "MEMEMASTERS TCG",
        fill=(250, 204, 21),
        font=font_sub,
    )

    # Render showcase cards grid (2x3 in story, 3x2 in og)
    cols, rows = (2, 3) if fmt == "story" else (3, 2)
    margin_x = 48
    top_y = 190 if fmt == "og" else 320
    gap = 24
    card_w = (width - margin_x * 2 - gap * (cols - 1)) // cols
    card_h = (height - top_y - 70 - gap * (rows - 1)) // rows

    for idx, card in enumerate(showcase.cards[:6]):
        r = idx // cols
        c = idx % cols
        x0 = margin_x + c * (card_w + gap)
        y0 = top_y + r * (card_h + gap)
        x1 = x0 + card_w
        y1 = y0 + card_h

        rarity_rgb = RARITY_COLORS.get(card.current_rarity, (148, 163, 184))
        theme_rgb = THEME_COLORS.get(card.short.theme, (108, 92, 231))

        draw.rounded_rectangle(
            [(x0, y0), (x1, y1)],
            radius=18,
            fill=(26, 31, 52),
            outline=rarity_rgb,
            width=4,
        )
        # Theme color stripe
        draw.rounded_rectangle([(x0 + 12, y0 + 12), (x1 - 12, y0 + 26)], radius=6, fill=theme_rgb)

        if card.is_lost_media:
            draw.text((x0 + 16, y0 + 40), "ERASED", fill=(214, 40, 40), font=font_card)
        else:
            title = card.short.clean_title[:28] + ("..." if len(card.short.clean_title) > 28 else "")
            draw.text((x0 + 16, y0 + 40), title, fill=(255, 255, 255), font=font_card)
        draw.text(
            (x0 + 16, y0 + 76),
            f"{card.current_rarity.upper()}  •  {card.short.theme.upper()}",
            fill=rarity_rgb,
            font=font_small,
        )

        tags: list[str] = []
        if card.holo_variant != "none":
            tags.append(card.holo_variant.replace("holo_", "HOLO ").upper())
        if card.is_early_pull:
            tags.append("EARLY PULL")
        if card.is_lost_media:
            tags.append("ERASED")
        if card.serial_number is not None and card.edition_max_supply:
            tags.append(f"#{card.serial_number}/{card.edition_max_supply}")

        if tags:
            draw.text((x0 + 16, y0 + 110), " | ".join(tags), fill=(250, 204, 21), font=font_small)

        if card.is_lost_media:
            draw.text(
                (x0 + 16, y1 - 36),
                f"MM-DV #{card.short.mm_dv_number}  •  {card.copies_left} COPIES LEFT",
                fill=(168, 240, 122),
                font=font_small,
            )
        else:
            draw.text(
                (x0 + 16, y1 - 36),
                f"@{card.short.channel_title[:24]}  •  {card.short.view_count:,} views",
                fill=(148, 163, 184),
                font=font_small,
            )

    # Footer badges
    badges_str = "Badges: " + (", ".join(showcase.badges[:4]) if showcase.badges else "New Collector")
    draw.text((48, height - 48), badges_str, fill=(148, 163, 184), font=font_small)

    safe_user = "".join(ch for ch in showcase.username.lower() if ch.isalnum() or ch == "_")
    out_path = exports_dir / f"showcase_{safe_user}_{fmt}.png"
    img.save(out_path, format="PNG")
    return out_path
