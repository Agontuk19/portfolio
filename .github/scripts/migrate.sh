#!/usr/bin/env bash
# Applies migrations without printing their output, because workflow logs are public.
set -euo pipefail

: "${PORTFOLIO_DATABASE_URL:?The MIGRATION_DATABASE_URL secret is missing.}"

log=$(mktemp)
trap 'rm -f "$log"' EXIT

if uv run --no-sync alembic upgrade head >"$log" 2>&1; then
  echo "Migrations applied."
  exit 0
fi
echo "Migration failed. Only the kinds of error are shown:"
grep -oE '\b[A-Z][A-Za-z]*(Error|Exception|Failure|Timeout|NotAvailable)\b' "$log" | sort -u || true
exit 1
