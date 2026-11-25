#!/usr/bin/env sh
set -eu

echo "[backend] Running Alembic migrations..."
alembic upgrade head

echo "[backend] Seeding default configuration (themes, probabilities, quests, achievements)..."
python -m app.db.seed

if [ "${SEED_DEMO_CATALOG:-false}" = "true" ]; then
    echo "[backend] Seeding local demo Shorts catalog..."
    python -m app.db.seed --demo
fi

exec "$@"
