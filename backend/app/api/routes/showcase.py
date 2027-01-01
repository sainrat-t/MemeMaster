"""Public Trainer Showcase routes (/@username, /@username/export.png & /api/showcase)."""

from __future__ import annotations

import html
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import get_db
from app.schemas import ShowcaseOut
from app.services.showcase_service import (
    get_public_showcase,
    render_showcase_png,
)

router = APIRouter(tags=["showcase"])


def _inject_showcase_og_meta(index_html_text: str, showcase: ShowcaseOut) -> str:
    """Inject player-specific OpenGraph tags into the SPA index.html for link previews."""
    safe_user = html.escape(showcase.username, quote=True)
    safe_og_img = html.escape(showcase.og_export_url, quote=True)
    base_url = get_settings().APP_BASE_URL.rstrip("/")
    safe_url = html.escape(f"{base_url}/@{showcase.username}", quote=True)
    title = f"@{safe_user} sur FloydBook · FilmIsland"
    desc = f"La programmation, l’Album et les trophées de @{safe_user}."
    og_block = (
        f'\n    <meta property="og:title" content="{title}" />'
        f'\n    <meta property="og:description" content="{desc}" />'
        f'\n    <meta property="og:url" content="{safe_url}" />'
        f'\n    <meta property="og:image" content="{safe_og_img}" />'
        f'\n    <meta name="twitter:title" content="{title}" />'
        f'\n    <meta name="twitter:description" content="{desc}" />'
        f'\n    <meta name="twitter:image" content="{safe_og_img}" />\n  '
    )
    return index_html_text.replace("</head>", f"{og_block}</head>", 1)


@router.get("/api/showcase/{username}", response_model=ShowcaseOut)
async def public_showcase_api(
    username: str,
    db: AsyncSession = Depends(get_db),
) -> ShowcaseOut:
    return await get_public_showcase(db, username)


@router.get("/@{username}", response_model=None)
async def public_showcase_handle(
    username: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> ShowcaseOut | Response:
    accept = request.headers.get("accept", "").lower()
    settings = get_settings()
    dist_dir = Path(settings.FRONTEND_DIST_DIR) if settings.FRONTEND_DIST_DIR else None
    index_path = dist_dir / "index.html" if dist_dir is not None else None

    if "text/html" in accept and index_path is not None and index_path.is_file():
        raw_html = index_path.read_text(encoding="utf-8")
        try:
            showcase = await get_public_showcase(db, username)
            return HTMLResponse(content=_inject_showcase_og_meta(raw_html, showcase))
        except HTTPException:
            return HTMLResponse(content=raw_html)

    return await get_public_showcase(db, username)


@router.get("/@{username}/export.png")
@router.get("/api/showcase/{username}/export.png")
async def public_showcase_png(
    username: str,
    format: Literal["story", "og"] = Query(default="og"),
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    showcase = await get_public_showcase(db, username)
    png_path = render_showcase_png(showcase, fmt=format)
    return FileResponse(png_path, media_type="image/png")
