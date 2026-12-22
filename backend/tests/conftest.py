"""Pytest fixtures backed by a real PostgreSQL 16 test database (zero external API keys)."""

from __future__ import annotations

import os
from collections.abc import AsyncGenerator

import asyncpg
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

# Ensure test environment before importing app modules
os.environ["APP_ENV"] = "test"
os.environ["YOUTUBE_API_KEY"] = ""
os.environ["GEMINI_API_KEY"] = ""

import app.models  # noqa: F401
from app.core.config import get_settings
from app.core.constants import DEFAULT_GAME_CONFIGS
from app.db.base import Base
from app.db.seed import seed_core_config, seed_demo_catalog
from app.db.session import get_db
from app.main import app as fastapi_app
from app.models.config import GameConfig


def _build_test_db_url() -> tuple[str, str, str]:
    base_url = os.environ.get(
        "DATABASE_URL",
        "postgresql+asyncpg://mememasters:mememasters_dev_password_change_me@postgres:5432/mememasters",
    )
    prefix, db_name = base_url.rsplit("/", 1)
    test_db_name = f"{db_name}_test" if not db_name.endswith("_test") else db_name
    test_url = f"{prefix}/{test_db_name}"
    admin_dsn = f"{prefix}/postgres".replace("postgresql+asyncpg://", "postgresql://")
    return test_url, admin_dsn, test_db_name


TEST_DATABASE_URL, ADMIN_DSN, TEST_DB_NAME = _build_test_db_url()


async def _ensure_test_database() -> None:
    conn = await asyncpg.connect(ADMIN_DSN)
    try:
        exists = await conn.fetchval(
            "SELECT 1 FROM pg_database WHERE datname = $1", TEST_DB_NAME
        )
        if not exists:
            await conn.execute(f'CREATE DATABASE "{TEST_DB_NAME}"')
    finally:
        await conn.close()


@pytest_asyncio.fixture
async def db_engine() -> AsyncGenerator[AsyncEngine, None]:
    await _ensure_test_database()
    engine = create_async_engine(TEST_DATABASE_URL, echo=False, pool_pre_ping=True)
    async with engine.begin() as conn:
        await conn.execute(text("DROP SCHEMA IF EXISTS public CASCADE"))
        await conn.execute(text("CREATE SCHEMA public"))
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def session_factory(db_engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    factory = async_sessionmaker(
        bind=db_engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
    )
    async with factory() as session:
        await seed_core_config(session)
        await seed_demo_catalog(session, per_theme_per_rarity=4)
    return factory


@pytest_asyncio.fixture
async def db_session(
    session_factory: async_sessionmaker[AsyncSession],
) -> AsyncGenerator[AsyncSession, None]:
    async with session_factory() as session:
        yield session


@pytest_asyncio.fixture
async def client(
    session_factory: async_sessionmaker[AsyncSession],
) -> AsyncGenerator[AsyncClient, None]:
    async def _override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    fastapi_app.dependency_overrides[get_db] = _override_get_db
    transport = ASGITransport(app=fastapi_app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac
    fastapi_app.dependency_overrides.clear()


@pytest.fixture
def admin_headers() -> dict[str, str]:
    return {"X-Admin-Token": get_settings().ADMIN_API_BOOTSTRAP_TOKEN}


@pytest_asyncio.fixture
async def duels_on(session_factory: async_sessionmaker[AsyncSession]) -> None:
    """Duels are dormant since 22/12 (M§11.3): the tests that cover them switch them back on."""
    async with session_factory() as session:
        row = await session.get(GameConfig, "cine_club")
        value = {**DEFAULT_GAME_CONFIGS["cine_club"], "duels_enabled": True}
        if row is None:
            session.add(GameConfig(key="cine_club", value_json=value))
        else:
            row.value_json = value
        await session.commit()
