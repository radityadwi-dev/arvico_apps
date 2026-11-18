#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?Set DATABASE_URL for the destination database}"
: "${BACKUP_FILE:?Set BACKUP_FILE to an existing custom-format .dump file}"
if [[ ! -s "$BACKUP_FILE" ]]; then
  printf 'Backup file does not exist or is empty: %s\n' "$BACKUP_FILE" >&2
  exit 1
fi
pg_restore --list "$BACKUP_FILE" > /dev/null
checksum_file="${BACKUP_SHA256_FILE:-${BACKUP_FILE}.sha256}"
if [[ -f "$checksum_file" ]]; then
  printf 'Verifying backup SHA-256 checksum...\n'
  (cd "$(dirname -- "$BACKUP_FILE")" && sha256sum --check "$(basename -- "$checksum_file")")
else
  printf 'WARNING: checksum file not found: %s\n' "$checksum_file" >&2
  printf 'Set BACKUP_SHA256_FILE or create the checksum before continuing.\n' >&2
  exit 1
fi

target_database="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atqc 'SELECT current_database()')"
target_host="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atqc "SELECT COALESCE(inet_server_addr()::text, 'local')")"
user_object_count="$(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atqc "
  SELECT count(*)
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
    AND n.nspname NOT LIKE 'pg_%'
    AND c.relkind IN ('r', 'p', 'v', 'm', 'S');")"

if [[ -n "${PRODUCTION_DATABASE_NAME:-}" && "$target_database" == "$PRODUCTION_DATABASE_NAME" ]]; then
  printf 'Refusing to restore: target database name matches PRODUCTION_DATABASE_NAME (%s).\n' "$target_database" >&2
  exit 1
fi
if [[ -n "${PRODUCTION_DATABASE_HOST:-}" && "$target_host" == "$PRODUCTION_DATABASE_HOST" ]]; then
  printf 'Refusing to restore: target host matches PRODUCTION_DATABASE_HOST (%s).\n' "$target_host" >&2
  exit 1
fi
if [[ "$user_object_count" != 0 ]]; then
  printf 'Refusing to restore: target %s on %s contains %s user objects.\n' "$target_database" "$target_host" "$user_object_count" >&2
  printf 'Restore is allowed only into a newly created, empty database.\n' >&2
  exit 1
fi

printf 'Target identity: database=%s host=%s user_objects=%s\n' "$target_database" "$target_host" "$user_object_count"
printf 'WARNING: target identity can only be checked against PRODUCTION_DATABASE_NAME/PRODUCTION_DATABASE_HOST when those variables are supplied.\n'
printf 'WARNING: restore uses no DROP DATABASE and no --clean, but an error can leave partial objects/data in the target.\n'
printf 'The target must be a newly created, empty database; do not use an active production database.\n'
read -r -p 'Type RESTORE_ARVICO to continue: ' confirmation
if [[ "$confirmation" != RESTORE_ARVICO ]]; then
  printf 'Restore cancelled.\n'
  exit 0
fi
if ! pg_restore --dbname="$DATABASE_URL" --no-owner --no-privileges --exit-on-error --verbose "$BACKUP_FILE"; then
  printf 'Restore failed. The target may contain partial objects/data; no automatic cleanup was performed.\n' >&2
  exit 1
fi
printf 'Restore completed. Run scripts/verify-database.sh before declaring success.\n'
