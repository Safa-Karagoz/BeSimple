#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$PROJECT_DIR/site/.env"

# Load DATABASE_URL from site/.env if not already set
if [ -z "${DATABASE_URL:-}" ] && [ -f "$ENV_FILE" ]; then
  export $(grep -v '^#' "$ENV_FILE" | grep 'DATABASE_URL' | xargs)
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "Error: DATABASE_URL is not set."
  echo ""
  echo "Either:"
  echo "  1. Add DATABASE_URL to site/.env (copy site/.env.example)"
  echo "  2. Run: DATABASE_URL=your_url ./supabase/setup.sh"
  echo ""
  echo "Find your connection string in:"
  echo "  Supabase Dashboard > Settings > Database > Connection string > URI"
  exit 1
fi

if ! command -v psql &> /dev/null; then
  echo "Error: psql is not installed."
  echo "Install with: brew install libpq && brew link --force libpq"
  exit 1
fi

echo "Running schema migration..."
psql "$DATABASE_URL" -f "$SCRIPT_DIR/migrations/001_schema.sql"
echo "Schema setup complete."
