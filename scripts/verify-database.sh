#!/usr/bin/env bash
set -Eeuo pipefail

: "${DATABASE_URL:?Set DATABASE_URL in the shell; do not commit it}"
output_file="${1:-database-counts-$(date -u +%Y%m%dT%H%M%SZ).tsv}"
baseline_file="${2:-}"
if [[ -e "$output_file" ]]; then
  printf 'Refusing to overwrite existing snapshot: %s\n' "$output_file" >&2
  printf 'Choose a new path; existing snapshots and baselines are never overwritten.\n' >&2
  exit 1
fi
if [[ -n "$baseline_file" && ! -f "$baseline_file" ]]; then
  printf 'Baseline file not found: %s\n' "$baseline_file" >&2
  exit 1
fi
tmp_file="$(mktemp)"
trap 'rm -f -- "$tmp_file"' EXIT
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -At -F $'\t' > "$tmp_file" <<'SQL'
SELECT 'table_rows', 'schema_migrations', count(*)::text FROM schema_migrations;
SELECT 'table_rows', 'customers', count(*)::text FROM customers;
SELECT 'table_rows', 'products', count(*)::text FROM products;
SELECT 'table_rows', 'production_orders', count(*)::text FROM production_orders;
SELECT 'table_rows', 'production_order_customers', count(*)::text FROM production_order_customers;
SELECT 'table_rows', 'transactions', count(*)::text FROM transactions;
SELECT 'view', 'product_stock', count(*)::text
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'product_stock' AND c.relkind = 'v';
SELECT 'foreign_key', tc.constraint_name, tc.table_schema || '.' || tc.table_name || '->' || ccu.table_schema || '.' || ccu.table_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.constraint_column_usage ccu
    ON ccu.constraint_schema = tc.constraint_schema AND ccu.constraint_name = tc.constraint_name
  WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
  ORDER BY tc.constraint_name;
SELECT 'index', schemaname || '.' || tablename || '.' || indexname, indexdef
  FROM pg_indexes
  WHERE schemaname = 'public'
    AND tablename IN ('customers', 'products', 'production_orders', 'production_order_customers', 'transactions')
  ORDER BY tablename, indexname;
SELECT 'identity_sequence', table_schema || '.' || table_name || '.' || column_name,
  pg_get_serial_sequence(format('%I.%I', table_schema, table_name), column_name)
  FROM information_schema.columns
  WHERE table_schema = 'public' AND is_identity = 'YES'
  ORDER BY table_name, column_name;
SQL
mv -- "$tmp_file" "$output_file"
printf 'Wrote verification snapshot: %s\n' "$output_file"
cat "$output_file"
if [[ -n "$baseline_file" ]]; then
  if ! diff -u <(sort "$baseline_file") <(sort "$output_file"); then
    printf 'Verification failed: snapshot differs from baseline.\n' >&2
    exit 1
  fi
  printf 'Verification passed: snapshots match.\n'
fi
printf 'Note: matching row counts do not prove that every value, relation, sequence value, or object definition is identical.\n'
