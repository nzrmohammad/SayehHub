#!/usr/bin/env bash
# Daily PostgreSQL backup script for SayehHub (sayeh_hub).
# Schedule via cron: 0 3 * * * /path/to/SayehHub/scripts/backup-db.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%d_%H%M%S)"
FILE="${BACKUP_DIR}/sayeh_hub_${STAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not set." >&2
  exit 1
fi

# Strip Prisma-specific query parameters (schema, connection_limit, pool_timeout) for pg_dump
CLEAN_DB_URL="${DATABASE_URL%%\?*}"

pg_dump "$CLEAN_DB_URL" | gzip -9 > "$FILE"
echo "Backup saved: $FILE ($(du -h "$FILE" | cut -f1))"

# Prune backups older than retention window
find "$BACKUP_DIR" -name "sayeh_hub_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

# Optional upload to Telegram admin backup topic when BOT_TOKEN + BACKUP_CHAT_ID are provided
if [[ -n "${BOT_TOKEN:-}" && -n "${BACKUP_CHAT_ID:-}" ]]; then
  EXTRA_ARGS=()
  if [[ -n "${BACKUP_TOPIC_ID:-}" ]]; then
    EXTRA_ARGS+=(-F "message_thread_id=${BACKUP_TOPIC_ID}")
  fi
  curl -fsS -X POST "https://api.telegram.org/bot${BOT_TOKEN}/sendDocument" \
    -F "chat_id=${BACKUP_CHAT_ID}" \
    -F "document=@${FILE}" \
    -F "caption=SayehHub daily backup (${STAMP} UTC)" \
    "${EXTRA_ARGS[@]}" > /dev/null
  echo "Uploaded backup to Telegram topic."
fi
