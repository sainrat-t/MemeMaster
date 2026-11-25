from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class PipelineSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    DATABASE_URL: str = (
        "postgresql+asyncpg://mememasters:mememasters_dev_password_change_me@postgres:5432/mememasters"
    )
    DATABASE_URL_SYNC: str = (
        "postgresql+psycopg://mememasters:mememasters_dev_password_change_me@postgres:5432/mememasters"
    )

    YOUTUBE_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash-lite"
    GEMINI_AI_AUTO_APPROVE_SCORE: float = 8.0

    PIPELINE_MIN_AGE_DAYS: int = 14
    PIPELINE_RISING_QUOTA_RATIO: float = 0.10
    PIPELINE_MIN_ENGAGEMENT_RATE: float = 0.03
    PIPELINE_MIN_COMMENTS: int = 10
    PIPELINE_MAINTENANCE_CRON_HOURS: int = 168
    PIPELINE_AUTO_MAINTENANCE_ENABLED: bool = False
    PIPELINE_AUTO_HARVEST_ENABLED: bool = False
    OUTPUT_DIR: str = "/app/output"


@lru_cache
def get_pipeline_settings() -> PipelineSettings:
    return PipelineSettings()
