#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?Set DATABASE_URL in the shell; do not commit it}"
umask 077
BACKUP_DIR="${BACKUP_DIR:-$PWD/backups}"
mkdir -p -- "$BACKUP_DIR"
chmod 700 -- "$BACKUP_DIR"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$BACKUP_DIR/arvico-${timestamp}.dump"
checksum_file="${backup_file}.sha256"
toc_file="${backup_file}.toc"
if [[ -e "$backup_file" || -e "$checksum_file" || -e "$toc_file" ]]; then
  printf 'Refusing to overwrite an existing backup artifact for: %s\n' "$backup_file" >&2
  exit 1
fi
printf 'Creating PostgreSQL custom-format backup: %s\n' "$backup_file"
pg_dump "$DATABASE_URL" --format=custom --file="$backup_file" --no-owner --no-privileges --verbose
test -s "$backup_file"
pg_restore --list "$backup_file" > "$toc_file"
sha256sum "$backup_file" > "$checksum_file"
chmod 600 -- "$backup_file" "$toc_file" "$checksum_file"
printf 'Backup size: '
du -h -- "$backup_file" | awk '{print $1}'
printf 'SHA-256: '
cut -d ' ' -f 1 -- "$checksum_file"
printf 'Backup and table-of-contents verification completed.\n'
printf 'Keep the .dump, .toc, and .sha256 files protected; they may contain production data.\n'
