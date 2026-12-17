from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.constants import DEFAULT_GAME_CONFIGS
from app.models.config import GameConfig


async def get_game_config(session: AsyncSession, key: str) -> dict:
    result = await session.execute(select(GameConfig).where(GameConfig.key == key))
    row = result.scalar_one_or_none()
    if row is not None:
        return row.value_json
    return DEFAULT_GAME_CONFIGS[key]


async def get_all_game_configs(session: AsyncSession) -> dict[str, dict]:
    result = await session.execute(select(GameConfig))
    configs = {
        k: dict(v) if isinstance(v, dict) else v for k, v in DEFAULT_GAME_CONFIGS.items()
    }
    for row in result.scalars().all():
        configs[row.key] = row.value_json
    return configs
