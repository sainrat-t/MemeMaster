from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes.admin import router as admin_router
from app.api.routes.admin_pool import router as admin_pool_router
from app.api.routes.auth import router as auth_router
from app.api.routes.avatar import router as avatar_router
from app.api.routes.boosters import router as boosters_router
from app.api.routes.box_sets import router as box_sets_router
from app.api.routes.cine_club import router as cine_club_router
from app.api.routes.club_board import router as club_board_router
from app.api.routes.events import router as events_router
from app.api.routes.health import router as health_router
from app.api.routes.inventory import router as inventory_router
from app.api.routes.islands import router as islands_router
from app.api.routes.lineup import router as lineup_router
from app.api.routes.mobile import router as mobile_router
from app.api.routes.quests import router as quests_router
from app.api.routes.referrals import router as referrals_router
from app.api.routes.fishing import router as fishing_router
from app.api.routes.cabin import router as cabin_router
from app.api.routes.postal import router as postal_router
from app.api.routes.floydbook import router as floydbook_router
from app.api.routes.showcase import router as showcase_router
from app.api.routes.social_hub import router as social_hub_router
from app.api.routes.tape_report import router as tape_report_router
from app.api.routes.trades import router as trades_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="FilmIsland API",
    version="1.0.0",
    description=(
        "100% Self-Hosted Fantasy Box-Office Game Engine & REST API "
        "(API-First: HttpOnly Cookies for Web/PWA + Bearer JWT for Mobile)."
    ),
)

allowed_origins = [
    o
    for o in {
        settings.FRONTEND_URL.rstrip("/"),
        settings.APP_BASE_URL.rstrip("/"),
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5186",
        "http://localhost:8080",
        "capacitor://localhost",
        "https://localhost",
        "http://localhost",
    }
    if o
]

_dev_lan_origin_regex = (
    r"^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+)(:\d+)?$"
    if settings.APP_ENV == "development"
    else None
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=_dev_lan_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(mobile_router)
app.include_router(auth_router)
app.include_router(avatar_router)
app.include_router(boosters_router)
app.include_router(box_sets_router)
app.include_router(inventory_router)
app.include_router(islands_router)
app.include_router(lineup_router)
app.include_router(trades_router)
app.include_router(quests_router)
app.include_router(referrals_router)
app.include_router(floydbook_router)
app.include_router(fishing_router)
app.include_router(postal_router)
app.include_router(cabin_router)
app.include_router(showcase_router)
app.include_router(social_hub_router)
app.include_router(cine_club_router)
app.include_router(club_board_router)
app.include_router(events_router)
app.include_router(tape_report_router)
app.include_router(admin_router)
app.include_router(admin_pool_router)


# Same-origin proxy for TMDB posters drawn onto Three.js WebGL textures (avoids CORS taint on Render/no-Caddy hosts)
@app.get("/tmdb-img/{image_path:path}", include_in_schema=False)
async def proxy_tmdb_image(image_path: str) -> Response:
    clean = image_path.lstrip("/")
    if not clean.startswith("t/p/") or ".." in clean or "\\" in clean:
        raise HTTPException(status_code=400, detail="Chemin image TMDB invalide.")
    url = f"https://image.tmdb.org/{clean}"
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            upstream = await client.get(url)
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Erreur proxy TMDB: {exc}") from exc
    if upstream.status_code != 200:
        raise HTTPException(status_code=upstream.status_code, detail="Affiche TMDB introuvable.")
    return Response(
        content=upstream.content,
        media_type=upstream.headers.get("content-type", "image/jpeg"),
        headers={
            "Cache-Control": "public, max-age=86400",
            "Access-Control-Allow-Origin": "*",
        },
    )


# Serve generated PNG showcase/tape-report exports when running without Caddy (e.g. Render)
_exports_dir = Path(settings.EXPORTS_DIR)
if _exports_dir.is_dir():
    app.mount("/exports", StaticFiles(directory=str(_exports_dir)), name="exports")


# Single-service SPA serving (Render / Docker all-in-one) — inactive unless FRONTEND_DIST_DIR contains index.html
_frontend_dist = Path(settings.FRONTEND_DIST_DIR) if settings.FRONTEND_DIST_DIR else None
if _frontend_dist is not None and (_frontend_dist / "index.html").is_file():
    _assets_dir = _frontend_dist / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="spa-assets")

    _dist_root = _frontend_dist.resolve()
    _index_html = _dist_root / "index.html"

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str) -> FileResponse:
        if full_path.startswith(
            ("api/", "docs", "redoc", "openapi.json", "tmdb-img/", "exports/", "embed/", ".well-known/")
        ):
            raise HTTPException(status_code=404, detail="Not found")
        if full_path:
            candidate = (_dist_root / full_path).resolve()
            if str(candidate).startswith(str(_dist_root)) and candidate.is_file():
                return FileResponse(candidate)
        return FileResponse(_index_html)
