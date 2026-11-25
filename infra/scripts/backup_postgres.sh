#!/usr/bin/env sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILENAME="mememasters_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[backup] Dumping PostgreSQL database '${POSTGRES_DB:-mememasters}'..."
pg_dump -U "${POSTGRES_USER:-mememasters}" -d "${POSTGRES_DB:-mememasters}" | gzip > "${BACKUP_DIR}/${FILENAME}"

# Retain last 14 backups
ls -tp "${BACKUP_DIR}"/mememasters_*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm --

echo "[backup] Completed: ${BACKUP_DIR}/${FILENAME}"
