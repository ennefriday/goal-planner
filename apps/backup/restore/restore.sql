-- Puts a copy of Goalwren into a new, empty Supabase project: all of it, or nothing.
-- The steps are in docs/RELEASE.md, "Restoring a backup". Run it with: psql "the address" -f restore.sql
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
set client_min_messages = warning;
begin;

do $$
begin
  if to_regnamespace('private') is not null or exists (select from auth.users) then
    raise exception 'This project is not empty, so nothing was changed. A restore needs a new one';
  end if;
end
$$;

-- A new project hands everything that is made in it to everybody. As in our first migration, that has to stop before
-- the tables come: the copy says who may use them, but not who may not.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges revoke execute on functions from public;

\ir 0-roles.sql
\ir 1-tables.sql
\ir 2-accounts.sql
\ir 3-data.sql
\ir 4-rules.sql
\ir 6-check.sql

-- Tells every device that this server is older than it may think.
select private.mark_restored();

-- The trial of every night leaves this out: its bare Postgres has no clock.
\if :{?without_clock}
\else
  create extension if not exists pg_cron with schema pg_catalog;
  \o /dev/null
  \ir 5-jobs.sql
  \o
\endif

commit;
\echo Restored. Every table has all of its rows.
