from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Environment
    APP_ENV: str = "development"
    LOG_LEVEL: str = "INFO"
    APP_BASE_URL: str = "http://localhost:8080"
    FRONTEND_URL: str = "http://localhost:8080"
    EXPORTS_DIR: str = "/app/exports"
    FRONTEND_DIST_DIR: str = ""

    # Database
    DATABASE_URL: str = (
        "postgresql+asyncpg://mememasters:mememasters_dev_password_change_me@postgres:5432/mememasters"
    )
    DATABASE_URL_SYNC: str = (
        "postgresql+psycopg://mememasters:mememasters_dev_password_change_me@postgres:5432/mememasters"
    )

    # Auth & JWT
    JWT_SECRET_KEY: str = "dev_super_secret_jwt_key_change_in_production_min_32_chars"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: str = ""

    # Admin bootstrap
    ADMIN_API_BOOTSTRAP_TOKEN: str = "dev_admin_bootstrap_token_change_me"

    # OAuth2
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8080/api/auth/oauth/google/callback"

    DISCORD_CLIENT_ID: str = ""
    DISCORD_CLIENT_SECRET: str = ""
    DISCORD_REDIRECT_URI: str = "http://localhost:8080/api/auth/oauth/discord/callback"

    # Cinema APIs (FilmIsland)
    TMDB_API_KEY: str = ""
    TMDB_READ_ACCESS_TOKEN: str = ""
    MDBLIST_API_KEY: str = ""
    API_CINEMA_KEY: str = ""

    # Optional / Phase 2 & legacy external APIs (not required for tests/demo)
    YOUTUBE_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash-lite"

    # Strict legal guard (Developer Policies III.E.4): never purge YouTube metadata in DB
    # until explicitly validated by legal & Thibaut.
    YOUTUBE_DATA_PURGE_ENABLED: bool = False

    # Mobile Native Apps (Capacitor iOS & Android — Phases 3 & 4)
    MOBILE_IOS_BUNDLE_ID: str = "fr.studiolamarck.filmarena"
    MOBILE_APPLE_TEAM_ID: str = "TEAMIDTBD0"
    MOBILE_ANDROID_PACKAGE_NAME: str = "fr.studiolamarck.filmarena"
    MOBILE_ANDROID_SHA256_FINGERPRINTS: str = ""

    # Native Push (Firebase Cloud Messaging HTTP v1 JSON service account) & Web Push VAPID
    FCM_PROJECT_ID: str = ""
    FCM_SERVICE_ACCOUNT_JSON: str = ""
    VAPID_PUBLIC_KEY: str = ""
    VAPID_PRIVATE_KEY: str = ""
    VAPID_SUBJECT: str = "mailto:contact@studiolamarck.fr"


@lru_cache
def get_settings() -> Settings:
    return Settings()
