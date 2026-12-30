-- Who can reach what. For every table: user B can't read, add, change, delete or link to A's rows.
begin;
set local search_path = extensions, public;
select * from no_plan();

-- A new table must be added here and to tests.samples in helpers/test_tools.sql.
create temp table covered (name text primary key);
insert into covered select unnest('{
  user_sync,profiles,notification_settings,devices,
  categories,goals,goal_updates,goal_progress_days,plans,milestones,tasks,checklist_items,
  habits,habit_schedules,habit_times,habit_pauses,habit_logs,routines,routine_steps,routine_runs,
  check_ins,journal_entries,tags,journal_entry_tags,activity,badges_earned,notifications}'::text[]);

select set_eq(
  $$ select tablename::text from pg_tables where schemaname = 'public' $$,
  $$ select name from covered $$, 'Every table in public is covered by these tests');
select set_eq(
  $$ select table_name from tests.samples $$,
  $$ select name from covered where name <> 'user_sync' $$, 'Every synced table has a sample row');
select set_eq(
  $$ select table_name from private.synced_tables $$,
  $$ select table_name from tests.samples $$, 'Every sample is a table apply_changes knows');
select is_empty(
  $$ select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') and not c.relrowsecurity $$,
  'Row Level Security is on for every table');
select is_empty(
  $$ select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm', 'f') $$,
  'There are no views, which would skip Row Level Security');

-- Three users with one row in every table. B makes rows with A's ids. C tries to link to A's rows,
-- so C must not own rows with those ids.
select tests.new_user('a'), tests.new_user('b'), tests.new_user('c');
select tests.login('a');
select is(public.apply_changes(tests.all_samples('a')) ->> 'ok', 'true', 'A has a row in every table');
select tests.login('b');
select is(public.apply_changes(tests.all_samples('b')) ->> 'ok', 'true', 'B has a row in every table');
select tests.login('c');
select is(public.apply_changes(tests.all_samples('c')) ->> 'ok', 'true', 'C has a row in every table');
select tests.login('b');
select set_eq(
  $$ select r -> 'row' ->> 'id' from jsonb_array_elements(public.pull_changes() -> 'rows') r
     where r ->> 'table' <> 'categories' $$,
  $$ select tests.sample_id(table_name, 'b')::text from tests.samples where table_name <> 'categories' $$,
  'pull_changes gives B every row of B''s and none of A''s');
select tests.logout();

create function pg_temp.check_table(tbl text) returns setof text language plpgsql as $$
declare
  a uuid := tests.id('a');
  a_row uuid := tests.sample_id(tbl, 'a');
  before text := tests.fingerprint('a');
  n bigint;
  f record;
  fields jsonb;
  link jsonb;
  who text;
begin
  return next is(
    (select array_agg(cmd || ' ' || array_to_string(roles, ',') || ' ' || qual)
     from pg_policies where schemaname = 'public' and tablename = tbl),
    array['SELECT authenticated (( SELECT auth.uid() AS uid) = user_id)'],
    tbl || ': the only policy is reading your own rows');

  -- Read
  perform tests.login('b');
  execute format('select count(*) from public.%I where user_id = $1', tbl) into n using a;
  return next is(n, 0::bigint, tbl || ': B sees none of A''s rows');
  execute format('select count(*) from public.%I where user_id <> $1', tbl) into n using tests.id('b');
  return next is(n, 0::bigint, tbl || ': B sees nobody else''s rows');
  execute format('select count(*) from public.%I', tbl) into n;
  return next cmp_ok(n, '>', 0::bigint, tbl || ': B does see their own');

  -- Write directly
  foreach who in array array['b', 'service_role', 'anon'] loop
    if who = 'b' then perform tests.login('b'); else perform tests.become(who); end if;
    return next throws_ok(format('insert into public.%I (user_id, rev) values (%L, 99)', tbl, a),
      '42501', null, tbl || ': ' || who || ' can''t add a row for A');
    return next throws_ok(format('update public.%I set rev = 99 where user_id = %L', tbl, a),
      '42501', null, tbl || ': ' || who || ' can''t change A''s rows');
    return next throws_ok(format('delete from public.%I where user_id = %L', tbl, a),
      '42501', null, tbl || ': ' || who || ' can''t delete A''s rows');
    return next throws_ok(format('truncate public.%I cascade', tbl),
      '42501', null, tbl || ': ' || who || ' can''t empty the table');
  end loop;
  return next throws_ok(format('select from public.%I', tbl), '42501', null,
    tbl || ': people who are not signed in can''t read');
  perform tests.logout();
  if tbl = 'user_sync' then
    return next is(tests.fingerprint('a'), before, tbl || ': A''s data is untouched');
    return;
  end if;

  -- Change and delete through apply_changes, using A's row id
  perform tests.login('b');
  fields := tests.sample(tbl, 'b') -> 'fields';
  perform public.apply_changes(jsonb_build_array(
    tests.change(tbl, '', fields) || jsonb_build_object('row_id', a_row)));
  perform public.apply_changes(jsonb_build_array(
    tests.change(tbl, '', '{"deleted_at": "2026-12-23T00:00:00Z"}') || jsonb_build_object('row_id', a_row)));
  return next is(tests.push_code(
      tests.change(tbl, 'x', fields || jsonb_build_object('user_id', a))), 'unknown_field user_id',
    tbl || ': B can''t name A as the owner');
  perform tests.logout();
  return next is(tests.fingerprint('a'), before,
    tbl || ': using the id of A''s row changes nothing of A''s');

  -- Link
  fields := tests.sample(tbl, 'c') -> 'fields';
  for f in
    select sf.*, case sf.column_name when 'top_task_ids' then 'tasks' when 'item_id' then 'goals'
      else sf.link_to end as target
    from private.synced_fields sf
    where sf.table_name = tbl
      and (sf.role in ('parent', 'owner', 'link', 'item') or sf.column_name = 'top_task_ids')
  loop
    -- C's own valid row, with one link pointed at A. Only one parent may be set, and a new day avoids
    -- the one-row-per-day rule.
    link := case when f.role = 'parent'
      then fields - '{goal_id,plan_id,milestone_id,task_id}'::text[] else fields end;
    link := link || jsonb_build_object(f.column_name, case f.kind
      when 'uuids' then jsonb_build_array(tests.sample_id(f.target, 'a'))
      else to_jsonb(tests.sample_id(f.target, 'a')) end);
    if link ? 'day' then
      link := link || '{"day": "2020-01-01"}';
    end if;
    perform tests.login('c');
    return next is(tests.push_code(tests.change(tbl, 'link ' || f.column_name, link)),
      'missing_link ' || f.column_name, tbl || ': C can''t link ' || f.column_name || ' to A''s row');
    perform tests.logout();
    if f.link_to is not null then
      -- And if a function had a bug, the database itself still says no.
      return next throws_ok(format(
        'do $x$ begin
           insert into public.%1$I (id, user_id, rev, purged_at, %2$I) values (%3$L, %4$L, 99999, now(), %5$L);
           set constraints all immediate;
         end $x$', tbl, f.column_name, gen_random_uuid(), tests.id('c'), tests.sample_id(f.target, 'a')),
        '23503', null, tbl || ': the database refuses a link from C''s row to A''s through ' || f.column_name);
    end if;
  end loop;
  return next is(tests.fingerprint('a'), before, tbl || ': A''s data is untouched');
end
$$;
select pg_temp.check_table(name) from covered order by name;

-- Functions
select tests.become('anon');
select throws_ok('select public.apply_changes(''[]'')', '42501', null, 'Not signed in: no apply_changes');
select throws_ok('select public.pull_changes()', '42501', null, 'Not signed in: no pull_changes');
select throws_ok('select public.delete_account()', '42501', null, 'Not signed in: no delete_account');
select throws_ok('select public.purge_trash()', '42501', null, 'Not signed in: no purge_trash');
select throws_ok('select * from private.applied_changes', '42501', null, 'Not signed in: no private schema');
select tests.login('b');
select throws_ok('select public.purge_trash()', '42501', null, 'Signed in: no purge_trash');
select throws_ok('select private.apply_change(gen_random_uuid(), ''{}'', now(), 0)', '42501', null,
  'Signed in: no inner functions, which take a user id');
select throws_ok('select private.write_row(gen_random_uuid(), ''goals'', gen_random_uuid(), false, ''{}'')',
  '42501', null, 'Signed in: no direct writing through write_row');
select throws_ok('select * from private.' || t, '42501', null, 'Signed in: no reading private.' || t)
  from unnest('{applied_changes,synced_tables,synced_fields,synced_row,push_devices,push_use,push_secret,account_use}'::text[]) t;
select throws_ok('create table public.mine ()', '42501', null, 'Signed in: no creating tables');
select tests.become('service_role');
select throws_ok('select public.apply_changes(''[]'')', '42501', null, 'The Worker can''t use apply_changes');
select tests.become('authenticated');
select throws_ok('select public.apply_changes(''[]'')', '28000', 'not_signed_in', 'A login without a user is refused');
select throws_ok('select public.pull_changes()', '28000', 'not_signed_in', 'and can''t pull');
select throws_ok('select public.delete_account()', '28000', 'not_signed_in', 'and can''t delete');
select throws_ok('select public.empty_trash()', '28000', 'not_signed_in', 'nor empty a trash');
select tests.logout();

select set_eq(
  $$ select p.proname || ' ' || r from pg_proc p, unnest('{anon,authenticated,service_role}'::text[]) r
     where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and has_function_privilege(r, p.oid, 'execute') $$,
  $$ values ('apply_changes authenticated'), ('pull_changes authenticated'), ('delete_account authenticated'),
     ('purge_trash service_role'), ('ensure_account authenticated'), ('synced_table_names authenticated'),
     ('iso authenticated'), ('save_push_plan authenticated'), ('drop_push_plan authenticated'),
     ('tell_devices authenticated'), ('take_pushes anon'), ('report_pushes anon'),
     ('account_room authenticated'), ('empty_trash authenticated') $$,
  'Each function can be called only by who needs it');
select is_empty(
  $$ select proname from pg_proc
     where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
       and not coalesce('search_path=""' = any (proconfig), false) $$,
  'Every function has an empty search_path');
select set_eq(
  $$ select proname::text from pg_proc
     where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef $$,
  $$ values ('apply_changes'), ('purge_trash'), ('delete_account'), ('ensure_account'), ('synced_table_names'),
     ('save_push_plan'), ('drop_push_plan'), ('tell_devices'), ('take_pushes'), ('report_pushes'), ('account_room'),
     ('empty_trash'), ('save_use_late') $$,
  'Only these functions run with more rights than the caller');

-- The map apply_changes works from matches the real tables
select set_eq(
  $$ select table_name, column_name from private.synced_fields $$,
  $$ select c.table_name::text, c.column_name::text from information_schema.columns c
     join private.synced_tables t on t.table_name = c.table_name
     where c.table_schema = 'public' and c.column_name not in
       ('id', 'user_id', 'created_at', 'updated_at', 'field_times', 'deleted_at', 'purged_at', 'rev') $$,
  'The map lists every column (after adding one, call register_synced_table again)');
select is_empty(
  $$ select conrelid::regclass, conname from pg_constraint c
     where contype = 'f' and connamespace = 'public'::regnamespace and confrelid <> 'auth.users'::regclass
       and (array_length(conkey, 1) <> 2 or not condeferrable or (
         select attname from pg_attribute where attrelid = conrelid and attnum = conkey[1]) <> 'user_id') $$,
  'Every link between tables carries the owner');
select set_eq(
  $$ select f.table_name, f.column_name from private.synced_fields f
     where f.kind in ('uuid', 'uuids') and f.link_to is null $$,
  $$ values ('activity', 'item_id'), ('notifications', 'item_id'), ('check_ins', 'top_task_ids'),
     ('journal_entries', 'text_change_id') $$,
  'Every other id column is a real link (these are checked by apply_changes)');
select set_eq(
  $$ select tablename::text from pg_publication_tables where pubname = 'supabase_realtime' $$,
  $$ values ('user_sync') $$, 'Realtime carries only the change number');

select * from finish();
rollback;
