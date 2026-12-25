-- The database's own clock empties the trash.
begin;
set local search_path = extensions, public;
select plan(3);

select results_eq(
  $$ select jobname, schedule, command, active from cron.job $$,
  $$ values ('purge-trash'::text, '17 * * * *'::text, 'select public.purge_trash()'::text, true) $$,
  'One job, once an hour');

-- As the role that the job runs as.
select is((select username::text from cron.job), 'postgres', 'It runs as the owner of the function');
set local role postgres;
select lives_ok((select command from cron.job), 'What it calls works');
reset role;

select * from finish();
rollback;
