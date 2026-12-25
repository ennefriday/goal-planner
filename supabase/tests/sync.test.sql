-- The numbered cases in docs/SYNC.md, as far as the server decides them, and the rules around them.
begin;
set local search_path = extensions, public;
select * from no_plan();
select tests.new_user('a'), tests.new_user('b');
select tests.login('a');

-- First sync
select is((public.pull_changes() ->> 'rev')::int, 11, 'The first pull makes a profile and ten life areas');
select is((select display_name || ' ' || theme from profiles), 'a system', 'The profile takes the name from the login');
select results_eq('select name, icon, color from categories order by sort', $$ values
  ('Health and fitness', 'heart-pulse', 'health'), ('Education', 'graduation-cap', 'education'),
  ('Career', 'briefcase', 'career'), ('Business', 'store', 'business'), ('Financial', 'wallet', 'financial'),
  ('Relationships', 'users', 'relationships'), ('Spiritual', 'flame', 'spiritual'),
  ('Mental', 'brain', 'mental'), ('Personal', 'user', 'personal'), ('Others', 'shapes', 'others') $$,
  'The ten life areas of DESIGN.md, in order');
select is((public.pull_changes() ->> 'rev')::int, 11, 'A second pull makes nothing more');
select is(tests.push(tests.change('profiles', 'x', '{"theme": "dark"}', '5 days')
  || jsonb_build_object('row_id', tests.id('a'))) ->> 'ok', 'true', 'The first edit of a default always wins');
select is((select theme from profiles), 'dark', 'and is saved');
select is(tests.push_code(tests.change('profiles', 'second', '{"theme": "dark"}')), 'bad_value',
  'There is no second profile');

-- Case 1: the same batch twice
create temp table batch as select jsonb_build_array(
  tests.change('tasks', 't1', '{"title": "Buy shoes", "goal_id": null}', '3 hours', 'c1'),
  tests.change('tasks', 't1', '{"priority": 2}', '2 hours', 'c2'),
  tests.change('goals', 'g1', '{"title": "Run a marathon"}', '2 hours', 'c3')) as changes;
grant all on batch to public;
select is((select public.apply_changes(changes) -> 'results' -> 0 ->> 'status' from batch), 'applied', '1. First time: applied');
create temp table before as select tests.fingerprint('a') as f;
grant all on before to public;
select is((select jsonb_path_query_array(public.apply_changes(changes), '$.results[*].status') from batch),
  '["repeat", "repeat", "repeat"]', '1. Second time: recognised');
select is(tests.fingerprint('a'), (select f from before), '1. Second time: nothing changed');
select is(tests.push_code(tests.change('tasks', 't1', '{"title": "Other"}', change => 'c1')), 'change_id_reused',
  '1. A change id reused for something else is refused, not silently dropped');

-- Case 2: different fields
select tests.push(tests.change('tasks', 't1', '{"title": "Buy running shoes"}', '50 minutes'));
select tests.push(tests.change('tasks', 't1', '{"due_date": "2027-01-05"}', '60 minutes'));
select is(tests.row('tasks', 't1') ->> 'title', 'Buy running shoes', '2. Different fields: the title survives');
select is(tests.row('tasks', 't1') ->> 'due_date', '2027-01-05', '2. Different fields: the date survives');

-- Case 3: the same field
select tests.push(tests.change('tasks', 't1', '{"title": "Later edit"}', '10 minutes'));
select is(tests.push(tests.change('tasks', 't1', '{"title": "Earlier edit"}', '20 minutes'))
  -> 'results' -> 0 ->> 'status', 'outdated', '3. Same field: an earlier edit that arrives late is outdated');
select is(tests.row('tasks', 't1') ->> 'title', 'Later edit', '3. Same field: the later edit stays');
select is(tests.row('tasks', 't1') -> 'field_times' ->> 'title',
  to_char((now() - interval '10 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  '3. field_times keeps the time of the winning edit');

-- Case 5: one log for a habit and day
select tests.push(tests.change('habits', 'h1', '{"name": "Drink water", "kind": "amount"}', '1 day'));
select tests.push(tests.change('habit_logs', 'h1 day',
  jsonb_build_object('habit_id', tests.id('h1'), 'day', '2026-12-22', 'done', true, 'amount', 5), '30 minutes'));
select tests.push(tests.change('habit_logs', 'h1 day',
  jsonb_build_object('habit_id', tests.id('h1'), 'day', '2026-12-22', 'done', true, 'amount', 8), '20 minutes'));
select results_eq('select amount from habit_logs', 'values (8::numeric)', '5. Same habit and day: one log, latest total');
select is(tests.push_code(tests.change('habit_logs', 'another id',
  jsonb_build_object('habit_id', tests.id('h1'), 'day', '2026-12-22'))), 'duplicate',
  '5. A second log under another id is refused');
select is(tests.push_code(tests.change('habit_logs', 'h1 day', '{"day": "2026-12-21"}')), 'fixed_field day',
  '5. A log can''t move to another day');

-- Case 7: one bad change
create temp table answer as select tests.push(
  tests.change('tasks', 'ok1', '{"title": "Fine"}'),
  tests.change('tasks', 'bad1', '{"title": "Private words", "status": "maybe"}', change => 'bad1'),
  tests.change('tasks', 'bad2', '{"notes": "Private words"}'),
  tests.change('tasks', 'ok2', '{"title": "Fine too"}')) as r;
grant all on answer to public;
select is((select r ->> 'ok' from answer), 'false', '7. A batch with bad changes is refused');
select is(tests.row('tasks', 'ok1'), null, '7. and nothing of it is saved');
select is((select r -> 'failed' -> 0 from answer), jsonb_build_object('index', 1, 'change_id', tests.id('change bad1'),
  'table', 'tasks', 'row_id', tests.id('bad1'), 'code', 'bad_value', 'field', 'status'),
  '7. The answer names the change, the reason and the field');
select is((select jsonb_array_length(r -> 'failed') from answer), 2, '7. All bad changes are named at once');
select is((select r -> 'failed' -> 1 ->> 'code' from answer), 'missing_field', '7. A task without a title is incomplete');
select unalike((select r::text from answer), '%Private%', '7. The answer never repeats what the user wrote');
select is((select (r ->> 'rev')::bigint from answer), (select rev from user_sync), '7. No number was used up');
select is(tests.push_code(tests.change('tasks', 'ok1', '{"title": "Fine"}'), tests.change('tasks', 'ok2', '{"title": "Fine too"}')),
  'ok', '7. Without the bad ones, the rest syncs');

-- Case 8: a clock a day ahead
select tests.push(tests.change('tasks', 't2', '{"title": "First"}', '1 hour'));
select tests.push(tests.change('tasks', 't2', '{"title": "From the future"}', '-1 day', 'future'));
select cmp_ok((tests.row('tasks', 't2') -> 'field_times' ->> 'title')::timestamptz, '<=', clock_timestamp(),
  '8. An edit time in the future becomes the server''s time');
select pg_sleep(0.01);
select is(tests.push_code(jsonb_set(tests.change('tasks', 't2', '{"title": "A normal edit just after"}'), '{edited_at}',
  to_jsonb(private_now.t)) ), 'ok', '8. The next normal edit arrives')
  from (select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as t) private_now;
select is(tests.row('tasks', 't2') ->> 'title', 'A normal edit just after', '8. and wins');
select pg_sleep(0.01);
select is(tests.push(tests.change('tasks', 't2', '{"title": "From the future"}', '-1 day', 'future'))
  -> 'results' -> 0 ->> 'status', 'repeat', '8. Repeating the early one');
select is(tests.row('tasks', 't2') ->> 'title', 'A normal edit just after', '8. does not bring it back');

-- Any order inside a batch, twice in one session
select is(tests.push_code(
  tests.change('checklist_items', 'i' || n, jsonb_build_object('task_id', tests.id('late' || n), 'title', 'Child first')),
  tests.change('tasks', 'late' || n, '{"title": "Parent second"}')), 'ok', 'A child may come before its parent')
  from generate_series(1, 2) n;
select is(tests.push_code(tests.change('tasks', 'orphan', jsonb_build_object('title', 'x', 'goal_id', tests.id('nowhere')))),
  'missing_link goal_id', 'A link to nothing is refused');
select is(tests.push_code(tests.change('check_ins', 'ci', jsonb_build_object('day', '2026-12-23',
  'top_task_ids', jsonb_build_array(tests.id('t1'), tests.id('nowhere'))))),
  'missing_link top_task_ids', 'Top tasks must exist');

-- The parent is one value
select tests.push(tests.change('goals', 'g2', '{"title": "Second goal"}', '1 day'),
  tests.change('plans', 'p1', '{"title": "Plan"}', '1 day'),
  tests.change('milestones', 'm1', '{"title": "Milestone"}', '1 day'),
  tests.change('tasks', 'moved', jsonb_build_object('title', 'Moved', 'goal_id', tests.id('g2')), '1 day'));
select tests.push(tests.change('tasks', 'moved', jsonb_build_object('goal_id', null, 'plan_id', tests.id('p1')), '40 minutes'));
select is(tests.push_code(tests.change('tasks', 'moved', jsonb_build_object('goal_id', null, 'milestone_id', tests.id('m1')), '30 minutes')),
  'ok', 'Two devices moving a task to different parents is no error');
select is(tests.row('tasks', 'moved') ->> 'milestone_id', tests.id('m1')::text, 'The later parent stays');
select is(tests.row('tasks', 'moved') ->> 'plan_id', null, 'and is the only one');
select tests.push(tests.change('tasks', 'moved', jsonb_build_object('goal_id', tests.id('g2')), '35 minutes'));
select is(tests.row('tasks', 'moved') ->> 'goal_id', null, 'An earlier move that arrives late changes nothing');
select is(tests.push_code(tests.change('tasks', 'moved', jsonb_build_object('goal_id', tests.id('g2'), 'plan_id', tests.id('p1')))),
  'two_parents', 'Two parents in one change are refused');

-- Fields that depend on another: ended_on with status, anchor_on with type
select is(tests.push_code(tests.change('habits', 'h2', '{"name": "Read", "status": "ended"}')), 'missing_field ended_on',
  'An ended habit needs its end date');
select tests.push(tests.change('habits', 'h2', '{"name": "Read"}', '1 day'));
select tests.push(tests.change('habits', 'h2', '{"status": "ended", "ended_on": "2026-12-22"}', '20 minutes'));
select is(tests.row('habits', 'h2') ->> 'ended_on', '2026-12-22', 'Ending a habit keeps the date');
select is(tests.push_code(tests.change('habits', 'h2', '{"status": "active"}', '10 minutes')), 'ok', 'Another device resumes it');
select is(tests.row('habits', 'h2') ->> 'ended_on', null, 'which clears the end date');
select is(tests.push_code(tests.change('habits', 'h2', '{"status": "ended", "ended_on": "2026-12-21"}', '15 minutes')), 'ok',
  'An earlier ending that arrives late');
select is(tests.row('habits', 'h2') ->> 'status' || coalesce(tests.row('habits', 'h2') ->> 'ended_on', ''), 'active', 'changes nothing');
select is(tests.push_code(tests.change('habit_schedules', 's1', jsonb_build_object('habit_id', tests.id('h2'),
  'starts_on', '2026-12-01', 'type', 'every_n_days', 'every_n_days', 3))), 'missing_field anchor_on', 'Every N days needs its first day');
select is(tests.push_code(tests.change('habit_schedules', 's1', jsonb_build_object('habit_id', tests.id('h2'),
  'starts_on', '2026-12-01', 'type', 'every_n_days', 'every_n_days', 3, 'anchor_on', '2026-11-30'), '5 minutes')), 'ok', 'and has it');
select tests.push(tests.change('habit_schedules', 's1', '{"type": "daily"}'));
select is(tests.row('habit_schedules', 's1') ->> 'anchor_on', null, 'Another type clears it');

-- Two devices change one schedule on the same day. Both build the id from the habit and the day.
select tests.push(tests.change('habit_schedules', 'h1 2026-12-23', jsonb_build_object('habit_id', tests.id('h1'),
  'starts_on', '2026-12-23', 'type', 'weekly', 'times_per_period', 3, 'week_start', 'sunday'), '20 minutes'));
select is(tests.push_code(tests.change('habit_schedules', 'h1 2026-12-23', jsonb_build_object('habit_id', tests.id('h1'),
  'starts_on', '2026-12-23', 'type', 'weekdays', 'weekdays', '[0, 6]'::jsonb), '10 minutes')), 'ok', 'The second device is not refused');
select results_eq($$ select type, weekdays::int[], week_start from habit_schedules where habit_id = tests.id('h1') $$,
  $$ values ('weekdays', '{0,6}'::int[], 'sunday') $$, 'One schedule, with the latest edit');
select is(tests.push_code(tests.change('habit_schedules', 'another id', jsonb_build_object('habit_id', tests.id('h1'),
  'starts_on', '2026-12-23', 'type', 'daily'))), 'duplicate', 'A second one for that day under another id is refused');
select is(tests.push_code(tests.change('habit_schedules', 'h1 2026-12-23', '{"starts_on": "2026-12-24"}')),
  'fixed_field starts_on', 'A schedule can''t move to another day');

-- The same words as packages/domain
select is(tests.push_code(tests.change('habit_schedules', 'type ' || n, jsonb_build_object('habit_id', tests.id('h2'),
  'starts_on', '2025-01-0' || n, 'type', t) || (case t when 'weekdays' then '{"weekdays": [6]}' when 'every_n_days' then
    '{"every_n_days": 3, "anchor_on": "2025-01-01"}' when 'daily' then '{}' else '{"times_per_period": 2}' end)::jsonb)),
  case when n <= 5 then 'ok' else 'bad_value type' end, 'Schedule type: ' || t)
  from unnest('{daily,weekdays,weekly,monthly,every_n_days,times_a_week}'::text[]) with ordinality x (t, n);
select is(tests.push_code(tests.change('habit_schedules', 'h1 2026-12-23', d)), 'bad_value ' || (select jsonb_object_keys(d)),
  'Not a day of the week: ' || d::text) from unnest(array['{"weekdays": [7]}', '{"weekdays": [1, 1]}', '{"weekdays": [-1]}', '{"week_start": 1}',
  '{"week_start": "tuesday"}']::jsonb[]) d;

-- A schedule is never incomplete, in habit_schedules or in routines
create function pg_temp.schedule(tbl text, name text, fields jsonb, ago interval default '0') returns jsonb
language sql as $$
  select tests.change(tbl, name, fields || case tbl when 'routines' then '{"name": "Routine"}'
    else jsonb_build_object('habit_id', tests.id('h2'),
      'starts_on', date '2024-01-01' + length(name)) end, ago) -- one schedule a day, so each name has its day
$$;
create function pg_temp.schedule_is(tbl text, name text) returns text language sql as $$
  select concat_ws(' ', r ->> 'type', r ->> 'times_per_period', r ->> 'weekdays', r ->> 'every_n_days', r ->> 'anchor_on')
  from tests.row(tbl, name) r
$$;
create function pg_temp.check_schedules(tbl text) returns setof text language plpgsql as $$
declare
  c record;
begin
  for c in select * from (values
    ('{"type": "weekly"}'::jsonb, 'missing_field times_per_period'),
    ('{"type": "monthly", "times_per_period": null}', 'missing_field times_per_period'),
    ('{"type": "weekdays"}', 'missing_field weekdays'),
    ('{"type": "weekdays", "weekdays": []}', 'missing_field weekdays'),
    ('{"type": "weekdays", "weekdays": [1, 1]}', 'bad_value weekdays'),
    ('{"type": "weekdays", "weekdays": [1, 7]}', 'bad_value weekdays'),
    ('{"type": "every_n_days", "anchor_on": "2024-01-01"}', 'missing_field every_n_days'),
    ('{"type": "every_n_days", "every_n_days": 2}', 'missing_field anchor_on')) v (fields, answer)
  loop
    return next is(tests.push_code(pg_temp.schedule(tbl, tbl || ' bad', c.fields)), c.answer, tbl || ': ' || c.fields);
  end loop;
  return next is(tests.push_code(pg_temp.schedule(tbl, tbl, '{"type": "weekly", "times_per_period": 3}', '1 day')), 'ok',
    tbl || ': a complete one is saved');
  return next is(tests.push_code(tests.change(tbl, tbl, '{"times_per_period": null}')), 'missing_field times_per_period',
    tbl || ': a needed detail can''t be emptied');
  return next is(tests.push_code(tests.change(tbl, tbl, '{"type": "monthly"}')), 'missing_field times_per_period',
    tbl || ': a new type always brings its details, so this never depends on what other devices did');

  -- Two honest edits from the same start, "3 a week": to every day, and to 5 a week
  perform tests.push(tests.change(tbl, tbl, '{"type": "daily"}', '50 minutes'));
  return next is(tests.push_code(tests.change(tbl, tbl, '{"times_per_period": 5}', '40 minutes')), 'ok', tbl || ': new number, type changed elsewhere');
  return next is(pg_temp.schedule_is(tbl, tbl), 'daily', tbl || ': the type stays, without a leftover number');
  return next is(tests.push_code(tests.change(tbl, tbl, '{"type": "monthly", "times_per_period": 2}', '45 minutes')), 'ok', tbl || ': then a third device');
  return next is(pg_temp.schedule_is(tbl, tbl), 'monthly 2', tbl || ': whose later type is complete');
  return next is(tests.push_code(tests.change(tbl, tbl, '{"type": "weekdays", "weekdays": [0, 3]}', '48 minutes')), 'ok', tbl || ': an earlier type arriving late');
  return next is(pg_temp.schedule_is(tbl, tbl), 'monthly 2', tbl || ': changes nothing');
  return next is(tests.push_code(tests.change(tbl, tbl, '{"type": "every_n_days", "every_n_days": 3, "anchor_on": "2026-12-01"}', '30 minutes')), 'ok', tbl || ': every 3 days');
  return next is(tests.push_code(tests.change(tbl, tbl, '{"times_per_period": 4}', '20 minutes')), 'ok', tbl || ': a later number for the old type');
  return next is(pg_temp.schedule_is(tbl, tbl), 'every_n_days 3 2026-12-01', tbl || ': does not mix in');

  -- The number changed on one device, week to month on another. Both arrival orders end the same.
  perform tests.push(pg_temp.schedule(tbl, tbl || ' bad', '{"type": "weekly", "times_per_period": 3}', '1 day'));
  perform tests.push(tests.change(tbl, tbl || ' bad', '{"times_per_period": 5}', '10 minutes'));
  perform tests.push(tests.change(tbl, tbl || ' bad', '{"type": "monthly", "times_per_period": 2}', '20 minutes'));
  return next is(pg_temp.schedule_is(tbl, tbl || ' bad'), 'monthly 5', tbl || ': the later number stays when the type arrives last');
  perform tests.push(tests.change(tbl, tbl || ' bad', '{"type": "weekly", "times_per_period": 3}', '9 minutes'));
  perform tests.push(tests.change(tbl, tbl || ' bad', '{"type": "monthly", "times_per_period": 2}', '8 minutes'));
  perform tests.push(tests.change(tbl, tbl || ' bad', '{"times_per_period": 5}', '7 minutes'));
  return next is(pg_temp.schedule_is(tbl, tbl || ' bad'), 'monthly 5', tbl || ': and when it arrives first');
end
$$;
select pg_temp.check_schedules('habit_schedules');
select pg_temp.check_schedules('routines');

-- Five valid edits made offline from "3 a week", arriving in each of the 120 possible orders
create function pg_temp.refused_orders() returns int language plpgsql as $$
declare
  edits jsonb[] := array['{"times_per_period": 5}', '{"type": "daily"}', '{"type": "monthly", "times_per_period": 2}',
    '{"type": "weekdays", "weekdays": [1, 5], "times_per_period": null}',
    '{"type": "every_n_days", "every_n_days": 3, "anchor_on": "2026-12-01"}'];
  p int[];
  i int;
  bad int := 0;
begin
  for p in
    with recursive orders (p) as (
      select '{}'::int[] union all
      select orders.p || n from orders, generate_series(1, 5) n where n <> all (orders.p))
    select orders.p from orders where cardinality(orders.p) = 5
  loop
    perform tests.push(tests.change('routines', 'order ' || p::text,
      '{"name": "x", "type": "weekly", "times_per_period": 3}', '1 day'));
    foreach i in array p loop
      if tests.push_code(tests.change('routines', 'order ' || p::text, edits[i], make_interval(mins => i))) <> 'ok' then
        bad := bad + 1;
      end if;
    end loop;
  end loop;
  return bad;
end
$$;
select is(pg_temp.refused_orders(), 0, 'Valid edits are never refused, whatever order they arrive in');
select is((select count(*) from routines where name = 'x'), 120::bigint, 'and all orders were tried');

-- Trash: the later action wins
select tests.push(tests.change('tasks', 'd', '{"title": "Trash me"}', '1 hour'),
  tests.change('tasks', 'd', '{"deleted_at": "2026-12-23T00:00:00Z"}', '30 minutes'));
select isnt(tests.row('tasks', 'd') ->> 'deleted_at', null, 'A delete puts the task in the trash');
select tests.push(tests.change('tasks', 'd', '{"notes": "Older edit"}', '40 minutes'));
select isnt(tests.row('tasks', 'd') ->> 'deleted_at', null, 'An edit from before the delete does not restore it');
select is(tests.row('tasks', 'd') ->> 'notes', 'Older edit', 'but is kept, in case it is restored');
select tests.push(tests.change('tasks', 'd', '{"notes": "Newer edit"}', '20 minutes'));
select is(tests.row('tasks', 'd') ->> 'deleted_at', null, 'An edit from after the delete restores it');
select is(tests.push(tests.change('tasks', 'd', '{"deleted_at": "2026-12-23T00:00:00Z"}', '25 minutes'))
  -> 'results' -> 0 ->> 'status', 'outdated', 'A delete from before the last edit loses');
select tests.push(tests.change('tasks', 'd', '{"deleted_at": "2026-12-23T00:00:00Z"}', '10 minutes'));
select tests.push(tests.change('tasks', 'd', '{"deleted_at": null}', '5 minutes'));
select is(tests.row('tasks', 'd') ->> 'deleted_at', null, 'Restore works');
select tests.push(tests.change('tasks', 'old', '{"title": "x"}', '90 days'),
  tests.change('tasks', 'old', '{"deleted_at": "2026-09-30T00:00:00Z"}', '80 days'));
select cmp_ok((tests.row('tasks', 'old') ->> 'deleted_at')::timestamptz, '>', now() - interval '24 days',
  'A delete that arrives very late still leaves a week to undo it');

-- Pulling, page by page
create temp table pulled (page int, tbl text, id text, rev bigint, cursor bigint, more boolean);
grant all on pulled to public;
do $$
declare
  answer jsonb;
  since bigint := 0;
  page int := 0;
begin
  loop
    page := page + 1;
    answer := public.pull_changes(since, 7);
    insert into pulled select page, r ->> 'table', r -> 'row' ->> 'id', (r -> 'row' ->> 'rev')::bigint,
      (answer ->> 'rev')::bigint, (answer ->> 'more')::boolean from jsonb_array_elements(answer -> 'rows') r;
    since := (answer ->> 'rev')::bigint;
    exit when not (answer ->> 'more')::boolean;
  end loop;
end
$$;
select is((select max(cursor) from pulled), (select rev from user_sync), '6. Paging ends at the latest number');
select is((select count(*) from pulled), (select count(distinct (tbl, id)) from pulled), '6. Paging gives no row twice');
select is((select count(*) from pulled where tbl = 'tasks'), (select count(*) from tasks), '6. and misses none');
select is(public.pull_changes((select rev from user_sync)) -> 'rows', '[]', 'Up to date: nothing to fetch');
select is(public.pull_changes(999999) ->> 'reset', 'true', 'A device ahead of the server is told to start again');

-- Hostile or broken input
select is(tests.push_code(tests.change(t, 'x', '{"title": "x"}')), 'unknown_table', 'Unknown table: ' || t)
  from unnest('{user_sync,nothing,auth.users,applied_changes,"goals; drop table goals","Goals"}'::text[]) t;
select is(tests.push_code(tests.change('tasks', 'x', jsonb_build_object('title', 'x', c, null))),
  'unknown_field ' || c, 'Unknown column: ' || c)
  from unnest('{user_id,id,rev,field_times,purged_at,created_at,updated_at,"title = title; --","title\" = null"}'::text[]) c;
select is(tests.push_code(tests.change('journal_entries', 'x', jsonb_build_object('day', '2026-12-23', c, null))),
  'unknown_field ' || c, 'Set only by the server: ' || c) from unnest('{text_change_id}'::text[]) c;
select is(tests.push_code(tests.change('activity', 'x', '{"deleted_at": null}')), 'unknown_field deleted_at', 'Activity can''t be deleted');
select is(tests.push_code(tests.change('tasks', 'x', '{"title": "x"}' || f)), 'bad_value ' || (select jsonb_object_keys(f)), 'Bad value: ' || f::text)
  from unnest(array['{"due_date": "today"}', '{"due_date": "infinity"}', '{"priority": 9}', '{"priority": "1"}',
    '{"due_time": "24:00"}', '{"reminder_at": "2026-12-23 10:00"}', '{"notes": 5}', '{"goal_id": "x"}',
    '{"status": "DONE"}', '{"title": ""}']::jsonb[]) f;
select is(tests.push_code(tests.change('tasks', 'x', '{"title": "x", "due_date": "2026-02-31"}')), 'bad_value', 'No 31 February');
select is(tests.push_code(tests.change('tasks', 'x', jsonb_build_object('title', repeat('x', 301)))), 'bad_value title', 'A title has a limit');
select is(tests.push_code(tests.change('tasks', 'x', '{"title": "x", "sort": 1e400}')), 'bad_value', 'A number has a limit');
select is(tests.push_code(tests.change('check_ins', 'x', jsonb_build_object('day', '2026-12-23', 'top_task_ids',
  (select jsonb_agg(gen_random_uuid()) from generate_series(1, 51))))), 'bad_value top_task_ids', 'A list has a limit');
select is(tests.push_code(c), 'bad_change', 'Broken change: ' || coalesce(c::text, 'null'))
  from unnest(array['5', 'null', '[]', '{}', '{"fields": {"title": "x"}}']::jsonb[]) c;
select is(tests.push_code(tests.change('tasks', 'x', '{"title": "x"}') - 'edited_at'), 'bad_change', 'An edit needs a time');
select is(tests.push_code(tests.change('tasks', 'x', '{}')), 'bad_change', 'An edit needs a field');
select throws_ok('select public.apply_changes(''{}'')', '22023', 'bad_batch', 'A batch is a list');
select throws_ok('select public.apply_changes(null)', '22023', 'bad_batch', 'A batch is not null');
select throws_ok($$ select public.apply_changes((select jsonb_agg(n) from generate_series(1, 501) n)) $$,
  '22023', 'batch_too_large', 'At most 500 changes');
select throws_ok($$ select public.apply_changes(jsonb_build_array(repeat('x', 4000001))) $$,
  '22023', 'batch_too_large', 'At most 4 MB');
select is(public.apply_changes('[]') ->> 'ok', 'true', 'An empty batch is fine');

-- Adding to history
select tests.push(tests.change('activity', 'act', jsonb_build_object('item_type', 'goals', 'item_id', tests.id('g1'),
  'goal_id', tests.id('g1'), 'action', 'created', 'at', '2026-12-23T10:00:00Z')));
select is(tests.push_code(tests.change('activity', 'act', '{"action": "completed"}')), 'fixed_field action', 'Activity can''t be edited');

-- Case 9: another account. Every table is covered in access.test.sql.
select tests.login('b');
select is((select count(*) from tasks), 0::bigint, '9. Another account sees none of this');
select is((select display_name from profiles), null, '9. and starts empty until its first sync');
select is((public.pull_changes() ->> 'rev')::int, 11, '9. then has its own numbers');

-- How much a tap adds
select is(tests.push(tests.change('habits', 'step', '{"name": "Read", "kind": "amount", "step": 5}')) ->> 'ok', 'true',
  'A habit can say how much one tap adds');
select is((select step from habits where id = tests.id('step')), 5::numeric, 'and it is saved');
select is(tests.push_code(tests.change('habits', 'step', '{"step": 0}')), 'bad_value step', 'A tap has to add something');
select is(tests.push(tests.change('habits', 'step', '{"step": null}')) ->> 'ok', 'true', 'It can be taken away again');

-- When a task reminds
select is(tests.push(tests.change('tasks', 'reminds', '{"title": "Call", "remind": "1h"}')) ->> 'ok', 'true',
  'A task can say when it reminds');
select is((select remind from tasks where id = tests.id('reminds')), '1h', 'and it is saved');
select is(tests.push_code(tests.change('tasks', 'reminds', '{"remind": "soon"}')), 'bad_value remind', 'Only what the app knows');
select is(tests.push(tests.change('tasks', 'reminds', '{"remind": null}')) ->> 'ok', 'true', 'Empty is at its time');

-- A goal's own colour
select is(tests.push(tests.change('goals', 'coloured', '{"title": "Read", "color": "personal"}', '3 hours')) ->> 'ok', 'true',
  'A goal can have a colour of its own');
select is((select color from goals where id = tests.id('coloured')), 'personal', 'and it is saved');
select tests.push(tests.change('goals', 'coloured', '{"title": "Read more", "why": "Calm"}', '1 hour'));
select is((select color from goals where id = tests.id('coloured')), 'personal',
  'A later edit by an app that does not know it leaves it alone');
select tests.push(tests.change('goals', 'coloured', '{"color": "mental"}', '2 hours'));
select is((select title || ' ' || color from goals where id = tests.id('coloured')), 'Read more mental',
  'The latest edit wins for the colour alone');
select is(tests.push(tests.change('goals', 'coloured', '{"color": "health"}', '150 minutes')) -> 'results' -> 0 ->> 'status',
  'outdated', 'and an earlier one is too late');
select is(tests.push_code(tests.change('goals', 'coloured', '{"color": "red"}')), 'bad_value color', 'Only one of the ten');
select is(tests.push(tests.change('goals', 'coloured', '{"color": null}')) ->> 'ok', 'true', 'Empty is the colour of its area');
select is((select row -> 'row' -> 'color' from jsonb_array_elements(public.pull_changes() -> 'rows') row
  where row -> 'row' ->> 'id' = tests.id('coloured')::text), 'null', 'and the other devices hear about it');

select * from finish();
rollback;
