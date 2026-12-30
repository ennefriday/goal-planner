-- Small tools the tests share. Loaded by run.sh after the migrations.
create schema extensions;
create extension pgtap with schema extensions;
create schema tests;
grant usage on schema extensions, tests to public;
alter default privileges in schema tests grant execute on functions to public;
alter default privileges in schema tests grant select on tables to public;

create function tests.id(name text) returns uuid language sql immutable as $$
  select md5('test:' || name)::uuid
$$;

create function tests.new_user(name text) returns uuid language sql as $$
  insert into auth.users (id, email, raw_user_meta_data)
  values (tests.id(name), name || '@example.test', jsonb_build_object('full_name', name))
  returning id
$$;

-- Become a signed-in user, as the API does it. The token itself is always new, as after a refresh. `ago` is how long
-- ago the password was typed.
create function tests.login(name text, ago interval default '0', method text default 'password')
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', tests.id(name), 'role', 'authenticated',
    'iat', floor(extract(epoch from clock_timestamp())), 'amr', json_build_array(json_build_object(
      'method', method, 'timestamp', floor(extract(epoch from clock_timestamp() - ago)))))::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;
create function tests.become(role text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', role)::text, true);
  perform set_config('role', role, true);
end
$$;
create function tests.logout() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'none', true);
end
$$;

-- One outbox entry. `ago` is how long ago it was edited; `change` names the change id.
create function tests.change(tbl text, row_name text, fields jsonb,
  ago interval default '0', change text default null, base text default null)
returns jsonb language sql volatile as $$
  select jsonb_build_object(
    'id', coalesce(tests.id('change ' || change), gen_random_uuid()),
    'table', tbl, 'row_id', tests.id(row_name), 'fields', fields,
    'edited_at', to_char((now() - ago) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
    || case when base is null then '{}' else jsonb_build_object('base', tests.id('change ' || base)) end
$$;

create function tests.push(variadic changes jsonb[]) returns jsonb language sql volatile as $$
  select public.apply_changes(to_jsonb(changes))
$$;

-- The first refusal as "code field", or 'ok'.
create function tests.push_code(variadic changes jsonb[]) returns text language sql volatile as $$
  select case when r ->> 'ok' = 'true' then 'ok'
    else concat_ws(' ', r -> 'failed' -> 0 ->> 'code', r -> 'failed' -> 0 ->> 'field') end
  from public.apply_changes(to_jsonb(changes)) r
$$;

-- A valid row for every synced table, linked only to other rows of the same set.
-- A NEW TABLE NEEDS A LINE HERE: the access tests fail until it has one.
create table tests.samples (n int generated always as identity, table_name text primary key, fields jsonb);
create function tests.sample_id(tbl text, who text) returns uuid language sql immutable as $$
  select case tbl when 'profiles' then tests.id(who) else tests.id(who || ' ' || tbl) end
$$;
-- '@goals' in a value stands for the id of that user's sample goal.
insert into tests.samples (table_name, fields) values
  ('profiles', '{"display_name": "Name"}'),
  ('notification_settings', '{"type": "habits", "enabled": true, "time": "06:00", "channels": ["push"]}'),
  ('devices', '{"platform": "android", "push_token": "token"}'),
  ('categories', '{"name": "Music", "icon": "music", "color": "mental"}'),
  ('goals', '{"title": "Goal", "category_id": "@categories", "color": "personal", "number_target": 500000}'),
  ('goal_updates', '{"goal_id": "@goals", "value": 5, "day": "2026-12-20"}'),
  ('goal_progress_days', '{"goal_id": "@goals", "day": "2026-12-20", "percent": 37.5}'),
  ('plans', '{"goal_id": "@goals", "title": "Plan"}'),
  ('milestones', '{"plan_id": "@plans", "title": "Milestone"}'),
  ('tasks', '{"milestone_id": "@milestones", "category_id": "@categories", "title": "Task"}'),
  ('checklist_items', '{"task_id": "@tasks", "title": "Item"}'),
  ('habits', '{"task_id": "@tasks", "category_id": "@categories", "name": "Habit"}'),
  ('habit_schedules', '{"habit_id": "@habits", "starts_on": "2026-12-01", "type": "weekdays", "weekdays": [0, 5], "week_start": "sunday"}'),
  ('habit_times', '{"habit_id": "@habits", "time": "06:00"}'),
  ('habit_pauses', '{"habit_id": "@habits", "starts_on": "2026-12-10"}'),
  ('habit_logs', '{"habit_id": "@habits", "day": "2026-12-20", "done": true, "time_zone": "Africa/Lagos"}'),
  ('routines', '{"goal_id": "@goals", "name": "Morning"}'),
  ('routine_steps', '{"routine_id": "@routines", "habit_id": "@habits"}'),
  ('routine_runs', '{"routine_id": "@routines", "day": "2026-12-20", "step_states": {"a": "done"}}'),
  ('check_ins', '{"day": "2026-12-20", "mood": 4, "top_task_ids": ["@tasks"]}'),
  ('journal_entries', '{"goal_id": "@goals", "day": "2026-12-20", "title": null, "body": {"type": "doc"}, "plain_text": "Private words"}'),
  ('tags', '{"name": "work"}'),
  ('journal_entry_tags', '{"entry_id": "@journal_entries", "tag_id": "@tags"}'),
  ('activity', '{"item_type": "goals", "item_id": "@goals", "goal_id": "@goals", "action": "created", "detail": {"name": "Goal"}, "at": "2026-12-20T10:00:00Z"}'),
  ('badges_earned', '{"badge_key": "first_goal", "earned_on": "2026-12-20"}'),
  ('notifications', '{"type": "weekly", "title": "Your week", "item_type": "goals", "item_id": "@goals"}');

-- One user's sample as a change. `links_to` can name another user, to try linking across accounts.
create function tests.sample(tbl text, who text, links_to text default null) returns jsonb
language sql stable as $$
  select tests.change(tbl, '', '{}') || jsonb_build_object('row_id', tests.sample_id(tbl, who), 'fields', (
    select jsonb_object_agg(key, case
      when value #>> '{}' like '@%'
        then to_jsonb(tests.sample_id(substr(value #>> '{}', 2), coalesce(links_to, who)))
      when jsonb_typeof(value) = 'array' and value ->> 0 like '@%'
        then jsonb_build_array(tests.sample_id(substr(value ->> 0, 2), coalesce(links_to, who)))
      else value end)
    from jsonb_each(s.fields)))
  from tests.samples s where s.table_name = tbl
$$;
create function tests.all_samples(who text) returns jsonb language sql stable as $$
  select jsonb_agg(tests.sample(table_name, who) order by n) from tests.samples
$$;

-- Everything one user has, to show that nothing of it changed.
create function tests.fingerprint(who text) returns text language plpgsql as $$
declare
  t text;
  one text;
  every text := '';
begin
  for t in select tablename from pg_tables where schemaname = 'public' order by 1 loop
    execute format('select coalesce(string_agg(x::text, ''|'' order by x::text), '''')
      from public.%I x where user_id = $1', t) into one using tests.id(who);
    every := every || t || ':' || one;
  end loop;
  return md5(every);
end
$$;

-- The current row of the signed-in user, as JSON
create function tests.row(tbl text, row_name text) returns jsonb language plpgsql as $$
declare
  r jsonb;
begin
  execute format('select to_jsonb(t) from public.%I t where user_id = auth.uid() and id = $1', tbl)
    into r using tests.id(row_name);
  return r;
end
$$;
