-- Postgres keeps statistics over everybody's rows, and its guesses show through the API (Prefer: count=planned).
-- So it keeps none about what people wrote or chose.
begin;
set local search_path = extensions, public;
select plan(4);

select is_empty(
  $$ select f.table_name || '.' || f.column_name
     from private.synced_fields f
     join pg_attribute a on a.attrelid = format('public.%I', f.table_name)::regclass and a.attname = f.column_name
     where f.link_to is null and coalesce(a.attstattarget, -1) <> 0 $$,
  'No statistics about any field that people fill in');

select tests.new_user('a');
select tests.new_user('b');
insert into public.tasks (id, user_id, title, created_at, updated_at, rev)
  select gen_random_uuid(), tests.id('a'), case when i <= 200 then 'A secret' else 'Task ' || i end, now(), now(), i
  from generate_series(1, 400) i;
analyze public.tasks;

create function pg_temp.guess(title text) returns numeric language plpgsql as $$
declare plan json;
begin
  execute format('explain (format json) select from public.tasks where title = %L', title) into plan;
  return plan -> 0 -> 'Plan' -> 'Plan Rows';
end $$;

select tests.login('b');
select is((select count(*) from public.tasks), 0::bigint, 'Another user sees none of the rows');
select is(pg_temp.guess('A secret'), pg_temp.guess('Nobody wrote this'), 'and no guess says that a text exists');
reset role;
select is_empty(
  $$ select attname from pg_stats where schemaname = 'public' and tablename = 'tasks' and attname in ('title', 'notes') $$,
  'Nothing is kept about it');

select * from finish();
rollback;
