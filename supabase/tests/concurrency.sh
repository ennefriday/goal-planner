#!/usr/bin/env bash
# Two devices sending at the same time: every change gets its own number, without gaps, and a device
# that pulls meanwhile misses nothing. Needs real sessions, so it is not a pgTAP file. Run by run.sh.
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
number=0
failures=0
check() { # check <got> <wanted> <what it proves>
  number=$((number + 1))
  if [ "$1" = "$2" ]; then echo "ok $number - $3"; else
    echo "not ok $number - $3 (got '$1', wanted '$2')"
    failures=$((failures + 1))
  fi
}
sql() { psql -X -q -A -t -v ON_ERROR_STOP=1 "$@"; }
login="set request.jwt.claims = '{\"sub\": \"$(sql -c "select tests.id('busy')")\"}'; set role authenticated;"
sql -o /dev/null -c "select tests.new_user('busy')"

# 1. Two devices make their first sync at the same moment
sql -o /dev/null -c "$login select public.pull_changes()" & one=$!
sql -o /dev/null -c "$login select public.pull_changes()" & two=$!
wait $one; wait $two
check "$(sql -c "$login select count(*) from categories")" 10 "Two first syncs at once make ten life areas, not twenty"

# 2. A batch waits for the one before it, and a pull in between sees neither
mkfifo "$tmp/first"
sql <"$tmp/first" >/dev/null & first=$!
exec 3>"$tmp/first"
echo "$login begin; select tests.push(tests.change('tasks', 'slow', '{\"title\": \"Slow\"}'));
  reset role; select pg_advisory_lock(1);" >&3
until [ "$(sql -c "select count(*) from pg_locks where locktype = 'advisory' and granted")" = 1 ]; do sleep 0.05; done
sql -o /dev/null -c "$login select tests.push(tests.change('tasks', 'quick', '{\"title\": \"Quick\"}'))" & second=$!
until [ "$(sql -c "select count(*) from pg_stat_activity where wait_event_type = 'Lock'")" -ge 1 ]; do sleep 0.05; done
check "$(sql -c "$login select public.pull_changes() ->> 'rev'")" 11 "While one batch is open and another waits, a pull sees neither"
echo "commit;" >&3
exec 3>&-
wait $first; wait $second
check "$(sql -c "$login select string_agg(title || ' ' || rev, ', ' order by rev) from tasks")" "Slow 12, Quick 13" \
  "The waiting batch gets the next number"

# 3. A batch that commits in the middle of a pull waits for the next pull. To stop a pull exactly there,
#    the function it calls after fixing its end is replaced, for this check, by one that waits.
original=$(sql -c "select pg_get_functiondef('private.synced_table_names()'::regprocedure)")
sql -c "create or replace function private.synced_table_names() returns setof text
  language sql stable security definer set search_path = '' as \$\$
    select pg_advisory_xact_lock_shared(2);
    select table_name from private.synced_tables order by table_name
  \$\$"
mkfifo "$tmp/gate"
sql <"$tmp/gate" >/dev/null & gate=$!
exec 4>"$tmp/gate"
echo "select pg_advisory_lock(2);" >&4
until [ "$(sql -c "select count(*) from pg_locks where locktype = 'advisory' and granted")" = 1 ]; do sleep 0.05; done
sql -c "$login select concat_ws(' ', r ->> 'rev', jsonb_path_query_array(r, '\$.rows[*].row.title'))
  from public.pull_changes(12) r" >"$tmp/middle" & pull=$!
until [ "$(sql -c "select count(*) from pg_locks where locktype = 'advisory' and not granted")" = 1 ]; do sleep 0.05; done
sql -o /dev/null -c "$login select tests.push(tests.change('tasks', 'middle', '{\"title\": \"Middle\"}'))"
echo "select pg_advisory_unlock(2);" >&4
wait $pull
exec 4>&-
wait $gate
sql -c "$original"
check "$(cat "$tmp/middle")" '13 ["Quick"]' "A batch that commits during a pull is not in it"
check "$(sql -c "$login select concat_ws(' ', r ->> 'rev', jsonb_path_query_array(r, '\$.rows[*].row.title'))
  from public.pull_changes(13) r")" '14 ["Middle"]' "and comes with the next one"

# 4. Two devices send 100 batches of 5 each, while a third keeps pulling
sender() { # <name> [batches]
  for n in $(seq "${2:-100}"); do
    echo "select tests.push(variadic array(select tests.change('tasks', '$1 $n ' || i, '{\"title\": \"x\"}') from generate_series(1, 5) i));"
  done
}
(echo "$login"; sender left) | sql -o /dev/null & left=$!
(echo "$login"; sender right) | sql -o /dev/null & right=$!
cat >"$tmp/puller.sql" <<'SQL'
set client_min_messages = warning;
create table tests.pulled (id uuid, rev bigint);
create procedure tests.keep_pulling() language plpgsql as $$
declare
  answer jsonb;
  since bigint := 0;
begin
  while since < 1014 loop -- 11 defaults, 3 above, 1000 here
    perform set_config('request.jwt.claims', json_build_object('sub', tests.id('busy'))::text, true);
    perform set_config('role', 'authenticated', true);
    answer := public.pull_changes(since, 20);
    perform set_config('role', 'none', true);
    insert into tests.pulled select (r -> 'row' ->> 'id')::uuid, (r -> 'row' ->> 'rev')::bigint
      from jsonb_array_elements(answer -> 'rows') r;
    since := (answer ->> 'rev')::bigint;
    commit;
  end loop;
end
$$;
set statement_timeout = '60s';
call tests.keep_pulling();
SQL
sql -o /dev/null -f "$tmp/puller.sql" & puller=$!
wait $left; wait $right
check "$(sql -c "$login select rev from user_sync")" 1014 "1,000 changes from two devices use exactly 1,000 numbers"
check "$(sql -c "$login select count(distinct rev) || ' ' || min(rev) || ' ' || max(rev) from tasks")" "1003 12 1014" \
  "The numbers have no gaps and no doubles"
if wait $puller; then done=yes; else done=no; fi
check "$done" yes "The device that kept pulling reached the end"
check "$(sql -c "select count(*) || ' ' || count(distinct id) from tests.pulled")" "1014 1014" \
  "It received every row, each exactly once"
check "$(sql -c "select bytes = private.count_account(user_id) from private.account_use where user_id = tests.id('busy')")" t \
  "What the account holds is still counted right"

# 5. Deleting the account while a batch is being sent
(echo "$login"; sender more 1000) | sql -o /dev/null 2>"$tmp/errors" & sender=$!
until [ "$(sql -c "select rev from public.user_sync where user_id = tests.id('busy')")" -gt 1014 ]; do sleep 0.01; done
sql -o /dev/null -c "select tests.login('busy'); select public.delete_account()" -1
wait $sender || true
check "$(sql -c "select count(*) from public.tasks where user_id = tests.id('busy')")" 0 "Deleting the account while a device is sending leaves nothing behind"
check "$(grep ERROR "$tmp/errors" | sed 's/.*ERROR: *//')" account_gone "and the device is told the account is gone"

# 6. Push: several Workers at once, and two accounts that save the same phone's token at the same moment
secret=$(sql -c "select private.new_push_secret()")
sql -o /dev/null -c "select tests.new_user('push 1'), tests.new_user('push 2')"
sql -o /dev/null -c "insert into private.push_devices (user_id, device_id, platform, token, items, next_at)
  select tests.id('push 1'), gen_random_uuid(), 'android', 'phone ' || n,
    jsonb_build_array(jsonb_build_object('id', n, 'at', private.iso(now()))), now() from generate_series(1, 200) n"
pids=()
for n in $(seq 8); do
  (echo "set role anon;"; for turn in $(seq 5); do
    echo "select j ->> 'token' from jsonb_array_elements(public.take_pushes('$secret', 10)) j;"
  done) | sql >"$tmp/worker$n" & pids+=($!)
done
wait "${pids[@]}"
sql -c "select j ->> 'token' from jsonb_array_elements(public.take_pushes('$secret', 200)) j" >"$tmp/worker9"
check "$(sort -u "$tmp"/worker? | wc -l) $(cat "$tmp"/worker? | wc -l)" "200 200" \
  "Eight Workers at once hand out every push, and none twice"
# Now a loud account with more than fits, and a quiet one: each Worker shares out what is left
sql -o /dev/null -c "delete from private.push_devices" -c "insert into private.push_devices (user_id, device_id, platform, token, items, next_at)
  select tests.id('push ' || who), gen_random_uuid(), 'android', who || ' ' || n, (select jsonb_agg(jsonb_build_object('id', i,
    'at', private.iso(now() - (3 - who) * interval '1 second'))) from generate_series(1, 20) i), now() - interval '10 seconds'
  from (values (1, 10), (2, 1)) v (who, phones), generate_series(1, phones) n"
pids=()
for n in 1 2 3 4; do
  sql -c "set role anon" -c "select j ->> 'token' || ' ' || (i ->> 'id')
    from jsonb_array_elements(public.take_pushes('$secret', 40)) j, jsonb_array_elements(j -> 'show') i" >"$tmp/fair$n" & pids+=($!)
done
wait "${pids[@]}"
check "$(sort -u "$tmp"/fair? | wc -l) $(cat "$tmp"/fair? | wc -l)" "160 160" "Four Workers at once share out four full turns, none twice"
check "$(grep -h '^2 ' "$tmp"/fair? | wc -l)" 20 "and the quiet account has all of its own"
pids=()
for n in $(seq 10) $(seq 10); do
  for who in 1 2; do
    sql -o /dev/null -c "set request.jwt.claims = '{\"sub\": \"$(sql -c "select tests.id('push $who')")\"}'" \
      -c "set role authenticated" -c "select public.save_push_plan(tests.id('phone $n'), 'android', 'shared $n', '[]')" & pids+=($!)
  done
done
saved=yes
for pid in "${pids[@]}"; do wait "$pid" || saved=no; done
check "$saved $(sql -c "select count(*) from private.push_devices where token like 'shared%'")" "yes 10" \
  "Two accounts saving one phone at the same moment: no error, and one of them has it"

echo "1..$number"
[ "$failures" -eq 0 ]
