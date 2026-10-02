#!/usr/bin/env bash
# Applies all schema migrations to the self-hosted Postgres (Supabase docker)
set -e
cd "$(dirname "$0")/.."
for f in $(ls supabase/migrations/*.sql | sort); do
  echo "→ $f"
  docker exec -i supabase-db psql -U postgres -d postgres -v ON_ERROR_STOP=1 < "$f"
done
echo "সব মাইগ্রেশন সম্পন্ন ✔"
