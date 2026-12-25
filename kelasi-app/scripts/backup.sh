#!/usr/bin/env bash
set -euo pipefail

mkdir -p backups
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
RAW="backups/kelasi-${STAMP}.sql"
ENCRYPTED="${RAW}.enc"

if [[ -z "${BACKUP_PASSWORD:-}" ]]; then
  echo "BACKUP_PASSWORD est requis." >&2
  exit 1
fi

if [[ -n "${POSTGRES_DOCKER_SERVICE:-}" ]]; then
  docker compose exec -T "$POSTGRES_DOCKER_SERVICE" pg_dump \
    -U "${POSTGRES_USER:-kelasi}" \
    -d "${POSTGRES_DB:-kelasi}" \
    --format=plain --no-owner --no-acl > "$RAW"
else
  PGPASSWORD="${POSTGRES_PASSWORD:-kelasi}" pg_dump \
    -h "${POSTGRES_HOST:-localhost}" \
    -p "${POSTGRES_PORT:-5432}" \
    -U "${POSTGRES_USER:-kelasi}" \
    -d "${POSTGRES_DB:-kelasi}" \
    --format=plain --no-owner --no-acl > "$RAW"
fi

openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_PASSWORD -in "$RAW" -out "$ENCRYPTED"
rm -f "$RAW"
echo "Sauvegarde chiffrée créée : $ENCRYPTED"
