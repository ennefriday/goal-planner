-- The nightly backup's own login, and the mark a restore leaves.
begin;
set local search_path = public, extensions, tests;
select plan(9);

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
select is(pull_changes() -> 'restored_at', 'null', 'A server that was never restored says so');
select tests.logout();
select private.mark_restored();
update user_sync set rev = rev + 5;
select private.mark_restored();
select tests.login('ada');
select ok(pull_changes() ->> 'restored_at' is not null, 'After a restore a device hears when it was');
select is((pull_changes() ->> 'restored_rev')::int, 11, 'and how far the oldest backup went');
select tests.logout();

select * from finish();
rollback;
