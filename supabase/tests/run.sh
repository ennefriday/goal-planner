#!/usr/bin/env bash
# Tests the database on a throwaway Postgres: stub, migrations, pgTAP tests, concurrency test.
# Needs the Postgres server, pgTAP and pg_cron, for example:
#   apt-get install postgresql-16 postgresql-16-pgtap postgresql-16-cron
# Usage: supabase/tests/run.sh [test file...]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)

bin=${PG_BIN:-}
if [ -z "$bin" ]; then
  # The newest installed version that also has pgTAP
  for control in $(ls /usr/share/postgresql/*/extension/pgtap.control 2>/dev/null | sort -V); do
    version=$(basename "$(dirname "$(dirname "$control")")")
    [ -x "/usr/lib/postgresql/$version/bin/initdb" ] && bin=/usr/lib/postgresql/$version/bin
  done
fi
[ -n "$bin" ] || { echo "No Postgres with pgTAP found. Set PG_BIN to its bin folder." >&2; exit 2; }
command -v pg_prove >/dev/null || { echo "pg_prove is missing. It comes with pgTAP's apt package." >&2; exit 2; }

# Postgres refuses to run as root
as_server=()
[ "$(id -u)" -eq 0 ] && as_server=(runuser -u postgres --)

work=$(mktemp -d /tmp/goalwren-db.XXXXXX) # short path: sockets allow about 100 characters
[ "$(id -u)" -eq 0 ] && chown postgres "$work"
cleanup() {
  (cd / && "${as_server[@]}" "$bin/pg_ctl" -D "$work/data" -m immediate stop) >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

cd /
"${as_server[@]}" "$bin/initdb" -D "$work/data" -U supabase_admin -A trust -E UTF8 --locale=C >/dev/null
"${as_server[@]}" "$bin/pg_ctl" -D "$work/data" -l "$work/server.log" -w \
  -o "-c listen_addresses='' -c unix_socket_directories='$work' -c fsync=off -c wal_level=logical \
  -c shared_preload_libraries=pg_cron -c cron.database_name=goalwren -c cron.use_background_workers=on" start >/dev/null

export PGHOST=$work PGUSER=supabase_admin PGDATABASE=goalwren PGOPTIONS='-c client_min_messages=warning'
unset PGPORT PGPASSWORD PGSERVICE
run() { psql -X -q -v ON_ERROR_STOP=1 "$@"; }
run -d postgres -c 'create database goalwren'
run -f "$here/helpers/supabase_stub.sql"
for file in "$here"/../migrations/*.sql; do
  PGUSER=postgres run --single-transaction -o /dev/null -f "$file"
done
echo "Migrations applied: $(ls "$here"/../migrations/*.sql | wc -l)"
run -f "$here/helpers/test_tools.sql"

failed=0
if [ $# -gt 0 ]; then
  files=()
  for file in "$@"; do files+=("$here/$(basename "$file")"); done
else
  files=("$here"/*.test.sql)
fi
pg_prove "${files[@]}" || failed=1
if [ $# -eq 0 ]; then
  timeout 120 bash "$here/concurrency.sh" || failed=1 # if a check ever hangs, that is a failure
fi
if [ "$failed" -ne 0 ]; then
  echo "FAILED" >&2
  exit 1
fi
echo "All database tests passed"
