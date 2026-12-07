from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.admin import router as admin_router
from app.api.routes.admin_pool import router as admin_pool_router
from app.api.routes.auth import router as auth_router
from app.api.routes.boosters import router as boosters_router
from app.api.routes.box_sets import router as box_sets_router
from app.api.routes.cine_club import router as cine_club_router
from app.api.routes.health import router as health_router
from app.api.routes.inventory import router as inventory_router
from app.api.routes.lineup import router as lineup_router
from app.api.routes.quests import router as quests_router
from app.api.routes.referrals import router as referrals_router
from app.api.routes.showcase import router as showcase_router
from app.api.routes.social_hub import router as social_hub_router
from app.api.routes.tape_report import router as tape_report_router
from app.api.routes.trades import router as trades_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="MemeMasters API",
    version="1.0.0",
    description=(
        "100% Self-Hosted Fantasy Box-Office Game Engine & REST API "
        "(API-First: HttpOnly Cookies for Web/PWA + Bearer JWT for Mobile)."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8080",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth_router)
app.include_router(boosters_router)
app.include_router(box_sets_router)
app.include_router(inventory_router)
app.include_router(lineup_router)
app.include_router(trades_router)
app.include_router(quests_router)
app.include_router(referrals_router)
app.include_router(showcase_router)
app.include_router(social_hub_router)
app.include_router(cine_club_router)
app.include_router(tape_report_router)
app.include_router(admin_router)
app.include_router(admin_pool_router)
