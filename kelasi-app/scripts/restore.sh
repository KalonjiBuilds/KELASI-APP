#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: npm run restore -- backups/fichier.sql.enc" >&2
  exit 1
fi
if [[ -z "${BACKUP_PASSWORD:-}" ]]; then
  echo "BACKUP_PASSWORD est requis." >&2
  exit 1
fi

TARGET="/tmp/kelasi-restored.sql"
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSWORD -in "$1" -out "$TARGET"
if [[ -n "${POSTGRES_DOCKER_SERVICE:-}" ]]; then
  docker compose exec -T "$POSTGRES_DOCKER_SERVICE" psql \
    -U "${POSTGRES_USER:-kelasi}" \
    -d "${POSTGRES_DB:-kelasi}" \
    --set ON_ERROR_STOP=1 < "$TARGET"
else
  PGPASSWORD="${POSTGRES_PASSWORD:-kelasi}" psql \
    -h "${POSTGRES_HOST:-localhost}" \
    -p "${POSTGRES_PORT:-5432}" \
    -U "${POSTGRES_USER:-kelasi}" \
    -d "${POSTGRES_DB:-kelasi}" \
    --set ON_ERROR_STOP=1 -f "$TARGET"
fi
rm -f "$TARGET"
echo "Restauration terminée."
