#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_PATH="$ROOT_DIR/bot.db"
BACKUP_DIR="$ROOT_DIR/backups"
TS="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_PATH" ]; then
  echo "Aucune base à sauvegarder: $DB_PATH"
  exit 0
fi

cp "$DB_PATH" "$BACKUP_DIR/bot-$TS.db"
# garde les 30 dernières sauvegardes
ls -1t "$BACKUP_DIR"/bot-*.db 2>/dev/null | tail -n +31 | xargs -r rm -f

echo "Backup créé: $BACKUP_DIR/bot-$TS.db"
