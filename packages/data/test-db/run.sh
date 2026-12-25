#!/usr/bin/env bash
# Runs the sync engine against the real SQL, on a throwaway Postgres.
# Needs the Postgres server: apt-get install postgresql-16
# The setup is the one of supabase/tests/run.sh, without its own tests.
# TEST_PACKAGE: another package that has its own test-db folder.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
supabase=$here/../../../supabase

bin=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}
[ -x "$bin/initdb" ] || { echo "No Postgres server found. Set PG_BIN to its bin folder." >&2; exit 2; }

# Postgres refuses to run as root
as_server=()
[ "$(id -u)" -eq 0 ] && as_server=(runuser -u postgres --)

work=$(mktemp -d /tmp/goalwren-data.XXXXXX) # short path: sockets allow about 100 characters
[ "$(id -u)" -eq 0 ] && chown postgres "$work"
finish() {
  (cd / && "${as_server[@]}" "$bin/pg_ctl" -D "$work/data" -m immediate stop) >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap finish EXIT

cd /
"${as_server[@]}" "$bin/initdb" -D "$work/data" -U supabase_admin -A trust -E UTF8 --locale=C >/dev/null
"${as_server[@]}" "$bin/pg_ctl" -D "$work/data" -l "$work/server.log" -w \
  -o "-c listen_addresses='' -c unix_socket_directories='$work' -c fsync=off -c wal_level=logical \
  -c shared_preload_libraries=pg_cron -c cron.database_name=goalwren -c cron.use_background_workers=on" start >/dev/null

export PGHOST=$work PGUSER=supabase_admin PGDATABASE=goalwren
unset PGPORT PGPASSWORD PGSERVICE
run() { PGOPTIONS='-c client_min_messages=warning' "$bin/psql" -X -q -v ON_ERROR_STOP=1 "$@"; }
run -d postgres -c 'create database goalwren'
run -f "$supabase/tests/helpers/supabase_stub.sql"
for file in "$supabase"/migrations/*.sql; do
  PGUSER=postgres run --single-transaction -o /dev/null -f "$file"
done

cd "${TEST_PACKAGE:-$here/..}"
npx vitest run --config test-db/vitest.config.ts "$@"
