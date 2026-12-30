-- The nightly backup's own login, and the mark a restore leaves.
begin;
set local search_path = public, extensions, tests;
select plan(19);

grant pg_read_all_data to postgres with admin option; -- as on Supabase
set local role postgres;
select matches(private.new_backup_login(), '^[0-9a-f]{64}$', 'The owner gets a password');
select isnt(private.new_backup_login(), private.new_backup_login(), 'and a new one each time');
reset role;
select results_eq(
  $$select rolcanlogin, rolbypassrls, rolsuper, rolcreaterole, rolcreatedb, rolreplication
    from pg_roles where rolname = 'goalwren_backup'$$,
  $$values (true, true, false, false, false, false)$$, 'It may sign in and read everything, and nothing else');
select ok(has_table_privilege('goalwren_backup', 'auth.users', 'select'), 'also the sign-in accounts');
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and n.nspname in ('public', 'private', 'auth')
      and has_table_privilege('goalwren_backup', c.oid, 'insert, update, delete, truncate')),
  0, 'It can write into no table');
select ok(not has_function_privilege('authenticated', 'private.new_backup_login()', 'execute'),
  'A signed-in user can''t ask for that password');

select tests.new_user('ada');
select tests.login('ada');
select is(pull_changes() -> 'restores', '[]', 'A server that was never restored says so');
select tests.logout();
select private.mark_restored();
update user_sync set rev = rev + 5;
select private.mark_restored();
select tests.login('ada');
select is(jsonb_array_length(pull_changes() -> 'restores'), 2, 'After each restore a device hears when it was');
select is((pull_changes() ->> 'restored_rev')::int, 11, 'and how far the oldest backup went');
select tests.logout();

-- Changes from devices after a restore. `docs/SYNC.md`, "After a restore".
create function pg_temp.words(text text) returns jsonb language sql as $$
  select jsonb_build_object('title', null, 'body', jsonb_build_object('type', 'doc'), 'plain_text', text)
$$;
create function pg_temp.again(change jsonb, text_id text default null) returns jsonb language sql as $$
  select change || '{"again": true}' || case when text_id is null then '{}'
    else jsonb_build_object('text_id', tests.id('change ' || text_id)) end
$$;
create function pg_temp.texts() returns text language sql as $$
  select string_agg(plain_text, ', ' order by plain_text) from journal_entries where user_id = tests.id('ada')
$$;

select tests.login('ada');
select is(tests.push_code(tests.change('tasks', 'a', '{"title": "Old app"}')), 'ok',
  'An older app, which says nothing about restores, is served as before');
select is(tests.push_code(tests.change('tasks', 'b', '{"title": "B"}') || '{"restored": null}'), 'restored',
  'A device that has not heard of the restore is told so first');
select is((select count(*)::int from tasks), 1, 'and nothing of it is saved');
select is(tests.push_code(tests.change('tasks', 'b', '{"title": "B"}')
    || jsonb_build_object('restored', pull_changes() -> 'restores' ->> -1)), 'ok', 'One that has is not held up');

select tests.push(pg_temp.again(tests.change('tasks', 'gone', '{"deleted_at": "2026-12-01T00:00:00Z"}')));
select is(tests.push_code(tests.change('activity', 'line',
  jsonb_build_object('item_type', 'tasks', 'item_id', tests.id('gone'), 'action', 'created', 'at', '2026-12-01T00:00:00Z'))),
  'ok', 'Something this server never had can be gone for good, and history may still point at it');
select is(tests.push(tests.change('tasks', 'gone', '{"title": "Back?"}')) -> 'results' -> 0 ->> 'status', 'gone',
  'and no device brings it back');

select tests.push(tests.change('journal_entries', 'entry', '{"day": "2026-12-01"}' || pg_temp.words('One'), '1 hour', 'one'));
select tests.logout();
select private.mark_restored();
update private.applied_changes set applied_at = now() - interval '1 hour'; -- all of that was in the backup
select tests.login('ada');
select tests.push(pg_temp.again(tests.change('journal_entries', 'entry', pg_temp.words('Three'), '10 minutes', 'x'), 'three'));
select is(pg_temp.texts(), 'Three', 'A later text of the old server takes the place of the one in the backup');
select tests.push(pg_temp.again(tests.change('journal_entries', 'entry', pg_temp.words('Two'), '20 minutes', 'y'), 'two'));
select is(pg_temp.texts(), 'Three', 'An earlier one that comes later changes nothing');
select tests.push(tests.change('journal_entries', 'entry', pg_temp.words('Three, and more'), '5 minutes', 'z', 'three'));
select is(pg_temp.texts(), 'Three, and more', 'What was written on top of it still finds it');
select tests.push(tests.change('journal_entries', 'entry', pg_temp.words('Away'), '1 minute', 'away', 'one'));
select is(pg_temp.texts(), 'Away, Three, and more', 'A text written away on what the backup had is kept beside it');
select tests.logout();

select * from finish();
rollback;
