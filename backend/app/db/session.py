from __future__ import annotations

import ssl
from collections.abc import AsyncGenerator
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings


def normalize_asyncpg_url(raw_url: str) -> tuple[str, dict[str, Any]]:
    """Normalize any PostgreSQL URL (Neon, Supabase, Render, local) for SQLAlchemy + asyncpg.

    - Converts `postgres://`, `postgresql://`, `postgresql+psycopg://` -> `postgresql+asyncpg://`.
    - Translates `sslmode=require|verify-ca|verify-full|prefer` into `connect_args['ssl']`
      and strips libpq-only params (`sslmode`, `channel_binding`) unsupported by `asyncpg`.
    """
    url = (raw_url or "").strip()
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]
    elif url.startswith("postgresql+psycopg://"):
        url = "postgresql+asyncpg://" + url[len("postgresql+psycopg://") :]

    parts = urlsplit(url)
    query_pairs = parse_qsl(parts.query, keep_blank_values=True)
    kept_pairs: list[tuple[str, str]] = []
    connect_args: dict[str, Any] = {}

    for k, v in query_pairs:
        lk = k.lower()
        if lk == "sslmode":
            lv = v.strip().lower()
            if lv and lv != "disable":
                connect_args["ssl"] = ssl.create_default_context()
            continue
        if lk == "channel_binding":
            continue
        kept_pairs.append((k, v))

    clean_url = urlunsplit(
        (parts.scheme, parts.netloc, parts.path, urlencode(kept_pairs), parts.fragment)
    )
    return clean_url, connect_args


def build_engine(database_url: str | None = None) -> AsyncEngine:
    settings = get_settings()
    raw_url = database_url or settings.DATABASE_URL
    clean_url, connect_args = normalize_asyncpg_url(raw_url)
    return create_async_engine(
        clean_url,
        echo=False,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        connect_args=connect_args,
    )


engine: AsyncEngine = build_engine()
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session
