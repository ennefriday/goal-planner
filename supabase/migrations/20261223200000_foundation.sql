-- Foundation: privileges, the per-user change counter, and the shape every synced table shares.
--
-- Two schemas:
--   public   what the app can reach: tables it may read, and four functions
--   private  how it works inside. The API never exposes this schema.

-- Supabase hands every new table and function in public to anon and authenticated.
-- Here nothing is reachable until a migration grants it.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;
alter default privileges revoke execute on functions from public;

create schema private;
revoke all on schema private from public;
-- pull_changes runs as the signed-in user and needs two helpers from here.
grant usage on schema private to authenticated;


-- The user's latest change number. Whoever changes a user's rows locks this row first and keeps it
-- until commit, so numbers become visible strictly in order.
create table public.user_sync (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rev bigint not null default 0 check (rev >= 0),
  updated_at timestamptz not null default now()
);
alter table public.user_sync enable row level security;
revoke all on public.user_sync from public, anon, authenticated, service_role;
grant select on public.user_sync to authenticated, service_role;
create policy "Read own rows" on public.user_sync
  for select to authenticated using ((select auth.uid()) = user_id);

-- Realtime announces "something changed" from this table only, so no user content travels over it.
do $$
begin
  if exists (select from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.user_sync;
  end if;
end
$$;


-- Change ids already handled, so a repeat is recognised even when the first answer was lost.
create table private.applied_changes (
  user_id uuid not null references auth.users (id) on delete cascade,
  change_id uuid not null,
  content uuid not null, -- md5 of table, row and fields: catches an id reused for something else
  applied_at timestamptz not null default now(),
  primary key (user_id, change_id)
);
create index applied_changes_applied_at on private.applied_changes using brin (applied_at);
alter table private.applied_changes enable row level security;


-- Shared columns. Every synced table is created with (like private.synced_row including all).
-- The key is (user_id, id): two users may hold the same id without ever touching each other.
create table private.synced_row (
  id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  field_times jsonb not null default '{}',
  deleted_at timestamptz,
  purged_at timestamptz,
  rev bigint not null check (rev > 0),
  primary key (user_id, id)
);
alter table private.synced_row enable row level security;


-- The fixed map of what apply_changes accepts. A table or column that is not here does not exist for
-- the app. Filled by private.register_synced_table, never at run time.
create table private.synced_tables (
  table_name text primary key,
  can_delete boolean not null,
  purge_order integer not null
);
alter table private.synced_tables enable row level security;

create table private.synced_fields (
  table_name text not null references private.synced_tables (table_name),
  column_name text not null,
  kind text not null,
  -- plain   ordinary value
  -- parent  nearest parent. The parent columns of a table act as one value: at most one is set
  -- owner   the row belongs to that item and goes when it goes
  -- link    optional reference, cleared when the other row goes
  -- item    points at the table named in item_type
  -- server  set only by database functions
  role text not null default 'plain'
    check (role in ('plain', 'parent', 'owner', 'link', 'item', 'server')),
  link_to text,
  fixed boolean not null default false, -- can't change once the row exists
  -- Has a value exactly while another column holds one of these: ended_on while status is 'ended'
  only_with text,
  only_when text[],
  primary key (table_name, column_name)
);
alter table private.synced_fields enable row level security;


-- Call once after creating a synced table, and again after adding a column to it.
-- Adds the owner key, links, indexes, access rules, and the entries in the map above.
create function private.register_synced_table(
  tbl text,
  parents jsonb default '{}', -- {"goal_id": "goals"}
  owners jsonb default '{}',
  links jsonb default '{}',
  fixed text[] default '{}',
  server_only text[] default '{}',
  depends jsonb default '{}', -- {"ended_on": ["status", "ended"]}: the other column, then its values
  has_item boolean default false,
  can_delete boolean default true
) returns void
language plpgsql set search_path = ''
as $$
declare
  f record;
  col record;
  con text;
begin
  insert into private.synced_tables (table_name, can_delete, purge_order)
  values (tbl, register_synced_table.can_delete,
    -- Parents go first, nearest layer first, so their children move up one step at a time.
    coalesce(array_position(array['milestones', 'plans', 'goals', 'tasks'], tbl), 9))
  on conflict (table_name) do update set can_delete = excluded.can_delete;

  for col in
    select a.attname::text as name, format_type(a.atttypid, a.atttypmod) as type
    from pg_catalog.pg_attribute a
    where a.attrelid = format('public.%I', tbl)::regclass and a.attnum > 0 and not a.attisdropped
      and a.attname not in (
        select s.attname from pg_catalog.pg_attribute s
        where s.attrelid = 'private.synced_row'::regclass and s.attnum > 0)
    order by a.attnum
  loop
    insert into private.synced_fields (table_name, column_name, kind, role, link_to, fixed, only_with, only_when)
    values (
      tbl, col.name,
      case col.type
        when 'text' then 'text' when 'smallint' then 'int' when 'integer' then 'int'
        when 'numeric' then 'num' when 'double precision' then 'num' when 'boolean' then 'bool'
        when 'uuid' then 'uuid' when 'date' then 'day' when 'timestamp with time zone' then 'at'
        when 'time without time zone' then 'time' when 'jsonb' then 'json'
        when 'uuid[]' then 'uuids' when 'smallint[]' then 'ints' when 'text[]' then 'texts'
      end, -- an unknown type leaves null and stops the migration
      case
        when col.name = any (server_only) then 'server' when parents ? col.name then 'parent'
        when owners ? col.name then 'owner' when links ? col.name then 'link'
        when has_item and col.name = 'item_id' then 'item' else 'plain'
      end,
      (parents || owners || links) ->> col.name,
      col.name = any (register_synced_table.fixed),
      depends -> col.name ->> 0,
      (select array_agg(value) from jsonb_array_elements_text(depends -> col.name) with ordinality d
       where ordinality > 1))
    on conflict (table_name, column_name) do update
      set kind = excluded.kind, role = excluded.role, link_to = excluded.link_to,
        fixed = excluded.fixed, only_with = excluded.only_with, only_when = excluded.only_when;
  end loop;

  if not exists (
    select from pg_catalog.pg_constraint
    where conrelid = format('public.%I', tbl)::regclass and conname = tbl || '_user'
  ) then
    execute format('alter table public.%I add constraint %I foreign key (user_id)
      references auth.users (id) on delete cascade', tbl, tbl || '_user');
    execute format('create unique index %I on public.%I (user_id, rev)', tbl || '_rev', tbl);
    execute format('create index %I on public.%I (deleted_at)
      where deleted_at is not null and purged_at is null', tbl || '_trash', tbl);
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', tbl);
    -- The Worker reads with service_role. It gets no write access either: a direct write would have
    -- no change number, and devices would miss it.
    execute format('grant select on public.%I to authenticated, service_role', tbl);
    execute format('create policy "Read own rows" on public.%I for select to authenticated
      using ((select auth.uid()) = user_id)', tbl);
  end if;

  -- Links carry the owner, so they can't reach another user's row. They are checked at the end of a
  -- batch, so a child may arrive before its parent.
  for f in
    select * from private.synced_fields where table_name = tbl and link_to is not null
  loop
    con := tbl || '_' || f.column_name || '_link';
    continue when exists (
      select from pg_catalog.pg_constraint
      where conrelid = format('public.%I', tbl)::regclass and conname = con);
    execute format('alter table public.%I add constraint %I foreign key (user_id, %I)
      references public.%I (user_id, id) deferrable initially deferred',
      tbl, con, f.column_name, f.link_to);
    execute format('create index %I on public.%I (user_id, %I) where %I is not null',
      con, tbl, f.column_name, f.column_name);
  end loop;
end
$$;
