-- Beyond packages/data/test-db/run.sh: more of what a real Supabase project has, and made-up people with made-up data.
\set ON_ERROR_STOP on
set client_min_messages = warning;

create type auth.aal_level as enum ('aal1', 'aal2');
alter table auth.users add column encrypted_password text, add column phone text,
  add column email_confirmed_at timestamptz,
  add column confirmed_at timestamptz generated always as (email_confirmed_at) stored;
create table auth.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  identity_data jsonb not null,
  email text generated always as (lower(identity_data ->> 'email')) stored
);
create table auth.sessions (id uuid primary key, user_id uuid references auth.users (id), aal auth.aal_level);
alter table auth.identities owner to supabase_auth_admin;
alter table auth.identities enable row level security;
alter table auth.sessions owner to supabase_auth_admin;
grant all on auth.identities, auth.sessions to postgres;
insert into auth.sessions (id) values (gen_random_uuid());

create role supabase_read_only_user login bypassrls;
create role cli_login_postgres login noinherit;
grant postgres to cli_login_postgres;
grant pg_monitor, pg_read_all_data to postgres with admin option;
alter role anon set statement_timeout = '3s';
alter default privileges for role supabase_admin in schema public grant all on tables to anon;

create schema supabase_migrations authorization postgres;
create table supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
alter table supabase_migrations.schema_migrations owner to postgres;
insert into supabase_migrations.schema_migrations values ('20261223200000', '{"create table x ();"}', 'foundation');

insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
select md5('person ' || n)::uuid, 'person' || n || '@example.test', '$2a$10$made.up', now(),
  jsonb_build_object('full_name', 'Person ' || n)
from generate_series(1, 3) n;
insert into auth.identities (user_id, provider, identity_data)
select id, 'email', jsonb_build_object('sub', id, 'email', email) from auth.users;

do $$
declare
  person uuid;
  answer jsonb;
begin
  for person in select id from auth.users loop
    perform set_config('request.jwt.claims', json_build_object('sub', person)::text, true);
    select public.apply_changes(jsonb_agg(jsonb_build_object(
      'id', gen_random_uuid(), 'table', 'tasks', 'row_id', gen_random_uuid(), 'edited_at', '2026-12-29T10:00:00Z',
      'fields', jsonb_build_object('title', E'Task\t' || n || E'\nCREATE SCHEMA private;\\. "quoted" 🎵'))))
      into answer from generate_series(1, 40) n;
    if answer ->> 'ok' <> 'true' then raise exception '%', answer; end if;
  end loop;
end
$$;
select private.new_push_secret() is not null;
