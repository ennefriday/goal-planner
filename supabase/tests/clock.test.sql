-- The database's own clock empties the trash and puts the counts right.
begin;
set local search_path = extensions, public;
select plan(4);

select results_eq(
  $$ select jobname, schedule, command, active from cron.job order by jobid $$,
  $$ values ('purge-trash'::text, '17 * * * *'::text, 'select public.purge_trash()'::text, true),
     ('recount-accounts', '47 * * * *', 'select private.recount_accounts()', true) $$,
  'Two jobs, each once an hour');

-- As the role that the job runs as.
select is((select string_agg(distinct username::text, ' ') from cron.job), 'postgres', 'They run as the owner of the functions');
set local role postgres;
select lives_ok(command, jobname || ': what it calls works') from cron.job;
reset role;

select * from finish();
rollback;
