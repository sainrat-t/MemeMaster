"""
Shareable PNG Generator for Published Weekly Tape Reports (EPIC-09 E9-S6, SPEC_V1 §4.5).

Renders crisp cinema cards in:
  - 9:16 Story mobile-first (`story`: 1080x1920)
  - 16:9 Social/OpenGraph (`og`: 1200x630)

Strict airtightness:
  - Never renders unpublished runs or unpublished scores (returns HTTP 404).
"""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
from typing import Any, Literal

from fastapi import HTTPException, status
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.constants import GENRE_RAYON_META
from app.models.lineup import Lineup, LineupScore, WeeklyTapeReportRun
from app.models.user import User

RARITY_COLORS: dict[str, tuple[int, int, int]] = {
    "common": (138, 142, 150),
    "uncommon": (36, 180, 106),
    "rare": (61, 123, 255),
    "epic": (147, 82, 255),
    "legendary": (231, 194, 86),
    "mythic": (255, 46, 91),
    "iconic": (250, 248, 242),
}

DEFAULT_GENRE_RGB: tuple[int, int, int] = (61, 111, 216)
DEFAULT_GENRE_INK: tuple[int, int, int] = (255, 255, 255)


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for candidate in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    ):
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size=size)
    return ImageFont.load_default()


def _fmt_int_fr(val: int) -> str:
    return f"{int(val):,}".replace(",", " ")


def _fmt_multi_fr(val: float) -> str:
    return f"×{val:.2f}".replace(".", ",")


def _truncate(text: str, max_chars: int) -> str:
    clean = (text or "").strip()
    if len(clean) <= max_chars:
        return clean
    return clean[: max(1, max_chars - 1)].rstrip() + "…"


def _genre_style(genres: list[str] | None) -> tuple[str, tuple[int, int, int], tuple[int, int, int]]:
    if genres:
        code = str(genres[0]).strip().upper()
        meta = GENRE_RAYON_META.get(code)
        if meta:
            return code, meta["rgb"], meta["ink_rgb"]
        return code[:3] or "CIN", DEFAULT_GENRE_RGB, DEFAULT_GENRE_INK
    return "CIN", DEFAULT_GENRE_RGB, DEFAULT_GENRE_INK


def render_tape_report_png_bytes(
    *,
    username: str,
    week_key: str,
    slots: list[dict[str, Any]],
    combos: list[dict[str, Any]],
    total_chips: int,
    total_multi: float,
    final_score: int,
    percentile_rank: int | None = None,
    fmt: Literal["story", "og"] = "story",
) -> bytes:
    """Pure Pillow PNG renderer for a published Tape Report (9:16 Story or 16:9 OG)."""
    if fmt == "og":
        return _render_og_16_9(
            username=username,
            week_key=week_key,
            slots=slots,
            combos=combos,
            total_chips=total_chips,
            total_multi=total_multi,
            final_score=final_score,
            percentile_rank=percentile_rank,
        )
    return _render_story_9_16(
        username=username,
        week_key=week_key,
        slots=slots,
        combos=combos,
        total_chips=total_chips,
        total_multi=total_multi,
        final_score=final_score,
        percentile_rank=percentile_rank,
    )


def _render_story_9_16(
    *,
    username: str,
    week_key: str,
    slots: list[dict[str, Any]],
    combos: list[dict[str, Any]],
    total_chips: int,
    total_multi: float,
    final_score: int,
    percentile_rank: int | None,
) -> bytes:
    w, h = 1080, 1920
    img = Image.new("RGB", (w, h), color=(20, 21, 24))
    draw = ImageDraw.Draw(img)

    # Top cinema marquee header
    draw.rectangle([(0, 0), (w, 260)], fill=(31, 33, 38))
    draw.rectangle([(0, 252), (w, 260)], fill=(255, 212, 59))

    f_brand = _load_font(42)
    f_week = _load_font(30)
    f_handle = _load_font(56)
    f_sec = _load_font(26)
    f_title = _load_font(32)
    f_meta = _load_font(22)
    f_badge = _load_font(20)
    f_score_big = _load_font(96)
    f_score_sub = _load_font(34)

    draw.text((54, 42), "filmarena", fill=(255, 212, 59), font=f_brand)
    draw.text((w - 390, 48), f"TAPE REPORT · {week_key}", fill=(168, 240, 122), font=f_week)
    draw.text((54, 128), f"@{username}", fill=(232, 230, 225), font=f_handle)

    if percentile_rank is not None:
        pill_x0, pill_y0, pill_x1, pill_y1 = w - 270, 134, w - 54, 196
        draw.rounded_rectangle(
            [(pill_x0, pill_y0), (pill_x1, pill_y1)],
            radius=28,
            fill=(29, 42, 27),
            outline=(168, 240, 122),
            width=3,
        )
        draw.text((pill_x0 + 30, pill_y0 + 16), f"TOP {percentile_rank} %", fill=(168, 240, 122), font=f_week)

    # Section: MA PROGRAMMATION (5 rooms)
    y = 296
    draw.text((54, y), "MA PROGRAMMATION", fill=(255, 212, 59), font=f_sec)
    y += 48

    row_h = 162
    row_gap = 18
    for idx in range(5):
        sl = slots[idx] if idx < len(slots) else None
        y0 = y + idx * (row_h + row_gap)
        y1 = y0 + row_h
        x0, x1 = 54, w - 54

        rarity = str((sl or {}).get("current_rarity") or "common").lower()
        rar_rgb = RARITY_COLORS.get(rarity, (138, 142, 150))
        genres = (sl or {}).get("genres") or []
        g_code, g_rgb, g_ink = _genre_style(genres)

        draw.rounded_rectangle(
            [(x0, y0), (x1, y1)],
            radius=18,
            fill=(31, 33, 38),
            outline=(51, 54, 61),
            width=2,
        )
        # Left rarity accent bar
        draw.rounded_rectangle([(x0 + 10, y0 + 14), (x0 + 24, y1 - 14)], radius=6, fill=rar_rgb)

        # Mini poster / genre swatch tile
        px0, py0, px1, py1 = x0 + 40, y0 + 18, x0 + 128, y1 - 18
        draw.rounded_rectangle([(px0, py0), (px1, py1)], radius=10, fill=g_rgb)
        draw.text((px0 + 16, py0 + 22), f"S{idx + 1}", fill=g_ink, font=f_sec)
        draw.text((px0 + 16, py1 - 40), g_code, fill=g_ink, font=f_badge)

        if sl is None:
            draw.text((px1 + 24, y0 + 62), "Salle vide", fill=(162, 159, 151), font=f_title)
            continue

        title = _truncate(str(sl.get("title") or "Film"), 28)
        draw.text((px1 + 24, y0 + 22), title, fill=(232, 230, 225), font=f_title)

        case_name = str(sl.get("case_display_name") or "Standard")
        case_tier = int(sl.get("case_tier") or 0)
        stickers = sl.get("stickers") or []
        triggered_stickers = [st for st in stickers if isinstance(st, dict) and st.get("triggered")]

        meta_parts = [rarity.upper()]
        if case_tier > 0:
            meta_parts.append(f"Boîtier {case_name}")
        if triggered_stickers:
            meta_parts.append(f"{len(triggered_stickers)} sticker{'s' if len(triggered_stickers) > 1 else ''}")
        rank = sl.get("rank")
        if rank is not None and int(rank) <= 20:
            meta_parts.append(f"Top 20 #{rank}")
        draw.text((px1 + 24, y0 + 74), " · ".join(meta_parts), fill=(162, 159, 151), font=f_meta)

        if len(genres) > 1:
            g2_code, g2_rgb, g2_ink = _genre_style(genres[1:2])
            draw.rounded_rectangle([(px1 + 24, y0 + 112), (px1 + 98, y0 + 144)], radius=8, fill=g2_rgb)
            draw.text((px1 + 36, y0 + 117), g2_code, fill=g2_ink, font=f_badge)

        # Right ticket chips pill
        chips_val = int(sl.get("slot_total_chips") or 0)
        chip_box = (x1 - 210, y0 + 44, x1 - 22, y0 + 118)
        draw.rounded_rectangle(chip_box, radius=14, fill=(242, 238, 226))
        draw.text((chip_box[0] + 18, chip_box[1] + 20), f"+{_fmt_int_fr(chips_val)} j.", fill=(20, 21, 24), font=f_sec)

    # Section: COMBOS ALLUMÉS
    y = y + 5 * (row_h + row_gap) + 22
    draw.text((54, y), "COMBOS ALLUMÉS", fill=(255, 212, 59), font=f_sec)
    y += 44

    if combos:
        cx = 54
        cy = y
        for cb in combos[:4]:
            cname = str(cb.get("display_name") or cb.get("code") or "Combo")
            m_add = float(cb.get("multi_add") or 0.0)
            label = f"{cname}  +{m_add:.1f}".replace(".", ",")
            box_w = min(w - 108, max(240, len(label) * 15 + 44))
            if cx + box_w > w - 54:
                cx = 54
                cy += 64
            draw.rounded_rectangle(
                [(cx, cy), (cx + box_w, cy + 52)],
                radius=24,
                fill=(29, 42, 27),
                outline=(168, 240, 122),
                width=2,
            )
            draw.text((cx + 22, cy + 13), label, fill=(168, 240, 122), font=f_meta)
            cx += box_w + 16
        y = cy + 84
    else:
        draw.text((54, y + 6), "Aucun combo allumé cette semaine.", fill=(162, 159, 151), font=f_meta)
        y += 66

    # Bottom Marquee Score Card (Jetons x Multi = Score Final)
    box_y0 = max(y + 12, h - 410)
    box_y1 = h - 104
    draw.rounded_rectangle(
        [(54, box_y0), (w - 54, box_y1)],
        radius=26,
        fill=(14, 15, 17),
        outline=(255, 212, 59),
        width=4,
    )
    draw.text((92, box_y0 + 30), "SCORE FINAL", fill=(162, 159, 151), font=f_sec)
    draw.text(
        (92, box_y0 + 78),
        f"{_fmt_int_fr(total_chips)} jetons  ×  {_fmt_multi_fr(total_multi)}",
        fill=(168, 240, 122),
        font=f_score_sub,
    )
    draw.text(
        (92, box_y0 + 146),
        f"{_fmt_int_fr(final_score)} PTS",
        fill=(255, 212, 59),
        font=f_score_big,
    )

    draw.text((54, h - 62), "filmarena · Compose ta programmation chaque dimanche avant 20h00", fill=(162, 159, 151), font=f_meta)

    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _render_og_16_9(
    *,
    username: str,
    week_key: str,
    slots: list[dict[str, Any]],
    combos: list[dict[str, Any]],
    total_chips: int,
    total_multi: float,
    final_score: int,
    percentile_rank: int | None,
) -> bytes:
    w, h = 1200, 630
    img = Image.new("RGB", (w, h), color=(20, 21, 24))
    draw = ImageDraw.Draw(img)

    draw.rectangle([(0, 0), (w, 108)], fill=(31, 33, 38))
    draw.rectangle([(0, 104), (w, 108)], fill=(255, 212, 59))

    f_brand = _load_font(34)
    f_sub = _load_font(22)
    f_row = _load_font(20)
    f_small = _load_font(16)
    f_score = _load_font(62)

    draw.text((38, 28), f"@{username}", fill=(232, 230, 225), font=f_brand)
    draw.text((38, 70), f"TAPE REPORT · {week_key} · MA PROGRAMMATION", fill=(168, 240, 122), font=f_small)
    draw.text((w - 220, 32), "filmarena", fill=(255, 212, 59), font=f_brand)

    # Left column: 5 rooms
    left_x0, left_x1 = 38, 700
    top_y = 132
    row_h = 80
    gap = 12

    for idx in range(5):
        sl = slots[idx] if idx < len(slots) else None
        y0 = top_y + idx * (row_h + gap)
        y1 = y0 + row_h
        rarity = str((sl or {}).get("current_rarity") or "common").lower()
        rar_rgb = RARITY_COLORS.get(rarity, (138, 142, 150))
        genres = (sl or {}).get("genres") or []
        g_code, g_rgb, g_ink = _genre_style(genres)

        draw.rounded_rectangle([(left_x0, y0), (left_x1, y1)], radius=12, fill=(31, 33, 38), outline=(51, 54, 61), width=2)
        draw.rounded_rectangle([(left_x0 + 8, y0 + 10), (left_x0 + 16, y1 - 10)], radius=4, fill=rar_rgb)
        draw.rounded_rectangle([(left_x0 + 26, y0 + 14), (left_x0 + 82, y1 - 14)], radius=8, fill=g_rgb)
        draw.text((left_x0 + 36, y0 + 28), g_code, fill=g_ink, font=f_small)

        if sl:
            title = _truncate(str(sl.get("title") or "Film"), 28)
            draw.text((left_x0 + 98, y0 + 14), f"S{idx + 1} · {title}", fill=(232, 230, 225), font=f_row)
            case_name = str(sl.get("case_display_name") or "Standard")
            meta_txt = rarity.upper() + (f" · {case_name}" if int(sl.get("case_tier") or 0) > 0 else "")
            draw.text((left_x0 + 98, y0 + 46), meta_txt, fill=(162, 159, 151), font=f_small)
            chips_val = int(sl.get("slot_total_chips") or 0)
            draw.rounded_rectangle([(left_x1 - 122, y0 + 20), (left_x1 - 14, y1 - 20)], radius=10, fill=(242, 238, 226))
            draw.text((left_x1 - 110, y0 + 29), f"+{_fmt_int_fr(chips_val)} j.", fill=(20, 21, 24), font=f_small)
        else:
            draw.text((left_x0 + 98, y0 + 28), f"Salle {idx + 1} · Libre", fill=(162, 159, 151), font=f_row)

    # Right column: Score + Combos
    rx0, rx1 = 730, w - 38
    draw.rounded_rectangle(
        [(rx0, top_y), (rx1, 370)],
        radius=18,
        fill=(14, 15, 17),
        outline=(255, 212, 59),
        width=3,
    )
    draw.text((rx0 + 24, top_y + 20), "SCORE FINAL", fill=(162, 159, 151), font=f_small)
    draw.text(
        (rx0 + 24, top_y + 52),
        f"{_fmt_int_fr(total_chips)} j. × {_fmt_multi_fr(total_multi)}",
        fill=(168, 240, 122),
        font=f_sub,
    )
    draw.text((rx0 + 24, top_y + 104), f"{_fmt_int_fr(final_score)}", fill=(255, 212, 59), font=f_score)
    if percentile_rank is not None:
        draw.text((rx0 + 24, top_y + 190), f"BOX-OFFICE HEBDO · TOP {percentile_rank} %", fill=(168, 240, 122), font=f_small)

    draw.rounded_rectangle([(rx0, 390), (rx1, h - 42)], radius=16, fill=(31, 33, 38), outline=(51, 54, 61), width=2)
    draw.text((rx0 + 20, 406), "COMBOS ALLUMÉS", fill=(255, 212, 59), font=f_small)
    if combos:
        for i, cb in enumerate(combos[:4]):
            cname = str(cb.get("display_name") or cb.get("code") or "Combo")
            m_add = float(cb.get("multi_add") or 0.0)
            draw.text(
                (rx0 + 20, 438 + i * 32),
                f"• {_truncate(cname, 24)} (+{m_add:.1f})".replace(".", ","),
                fill=(168, 240, 122),
                font=f_small,
            )
    else:
        draw.text((rx0 + 20, 444), "Aucun combo cette semaine", fill=(162, 159, 151), font=f_small)

    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def build_published_tape_report_share_png(
    session: AsyncSession,
    *,
    user: User,
    week_key: str | None = None,
    fmt: Literal["story", "og"] = "story",
) -> tuple[bytes, str]:
    """Load a PUBLISHED Tape Report for `user` and render its PNG card (strictly 404 before publish)."""
    if week_key:
        target_wk = week_key.strip().upper()
        run = await session.get(WeeklyTapeReportRun, target_wk)
        if run is None or run.status != "published":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Le Tape Report de cette semaine n'est pas encore publié.",
            )
    else:
        run = (
            await session.execute(
                select(WeeklyTapeReportRun)
                .where(WeeklyTapeReportRun.status == "published")
                .order_by(WeeklyTapeReportRun.week_start_date.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if run is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Aucun Tape Report publié pour le moment.",
            )
        target_wk = run.week_key

    score = (
        await session.execute(
            select(LineupScore)
            .options(selectinload(LineupScore.lineup).selectinload(Lineup.slots))
            .where(
                LineupScore.user_id == user.id,
                LineupScore.week_key == target_wk,
                LineupScore.is_published.is_(True),
            )
        )
    ).scalar_one_or_none()
    if score is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aucun score publié pour ta programmation sur cette semaine.",
        )

    genres_by_room: dict[int, list[str]] = {}
    if score.lineup and score.lineup.slots:
        for sl in score.lineup.slots:
            snap = sl.snapshot_json or {}
            genres_by_room[int(sl.room_number)] = list(snap.get("genres") or [])

    raw_slots = list((score.breakdown_json or {}).get("slots") or [])
    enriched_slots: list[dict[str, Any]] = []
    for sl in sorted(raw_slots, key=lambda item: int(item.get("room_number") or 0)):
        rnum = int(sl.get("room_number") or 0)
        enriched_slots.append(
            {
                **sl,
                "genres": list(sl.get("genres") or genres_by_room.get(rnum) or []),
            }
        )

    handle = user.username or f"joueur_{str(user.id)[:6]}"
    png_bytes = render_tape_report_png_bytes(
        username=handle,
        week_key=target_wk,
        slots=enriched_slots,
        combos=list(score.combos_json or []),
        total_chips=int(score.total_chips),
        total_multi=float(score.total_multi),
        final_score=int(score.final_score),
        percentile_rank=score.percentile_rank,
        fmt=fmt,
    )
    return png_bytes, target_wk
