-- A limit for each account: 25 MB, so that no single one can fill the database. The rules are in docs/DATABASE.md,
-- "How much an account may hold".
--
-- The count is kept along with every write, in the same transaction, so apply_changes never adds up what is there. It
-- is done by triggers and not by the functions that write, so that none of them can forget it.
--
-- While a transaction runs, what it has added so far stands in the setting goalwren.use ("<user> <bytes>"). It goes into
-- the table once, at the end. Writing it there for each of 500 changes would make 500 versions of one row, and each
-- would have to be found past all those before it. Like every local setting, it goes back when a part is undone.

create table private.account_use (
  user_id uuid primary key references auth.users (id) on delete cascade,
  bytes bigint not null default 0,
  max_bytes bigint not null default 25000000, -- the owner can give one account more
  counted_at timestamptz not null default now() -- when all of it was last added up
);
create index account_use_counted_at on private.account_use (counted_at);
alter table private.account_use enable row level security;

-- What one row counts: everything in it as text, and 100 for its place in the table and the indexes. Names of fields
-- count too, so that empty values are not free. What only the sync needs is left out: the user can't make it shorter.
-- (These small ones are plpgsql and not sql: it keeps their plan from call to call, which makes them several times faster.)
create function private.size_of(r jsonb) returns bigint
language plpgsql immutable strict parallel safe set search_path = ''
as $$
begin
  return 100 + octet_length((r - '{user_id,field_times,updated_at,rev}'::text[])::text);
end
$$;
-- And one handled change. They are kept for 200 days.
create function private.size_of_change() returns bigint
language plpgsql immutable parallel safe set search_path = ''
as $$ begin return 140; end $$;

-- What this transaction has added for a user, and is not in the table yet.
create function private.pending_use(p_user uuid) returns bigint
language plpgsql stable set search_path = ''
as $$
begin
  return case when split_part(current_setting('goalwren.use', true), ' ', 1) = p_user::text
    then split_part(current_setting('goalwren.use', true), ' ', 2)::bigint else 0 end;
end
$$;

create function private.save_use() returns void
language plpgsql set search_path = ''
as $$
declare
  pending text[] := string_to_array(nullif(current_setting('goalwren.use', true), ''), ' ');
begin
  if pending is null then
    return;
  end if;
  insert into private.account_use as a (user_id, bytes) values (pending[1]::uuid, pending[2]::bigint)
    on conflict (user_id) do update set bytes = a.bytes + excluded.bytes;
  perform set_config('goalwren.use', '', true);
end
$$;

create function private.add_use(p_user uuid, p_bytes bigint) returns void
language plpgsql set search_path = ''
as $$
declare
  pending text[] := string_to_array(nullif(current_setting('goalwren.use', true), ''), ' ');
begin
  if pending[1] <> p_user::text then
    perform private.save_use(); -- purge_trash goes from one user to the next
    pending := null;
  end if;
  perform set_config('goalwren.use', p_user || ' ' || coalesce(pending[2]::bigint, 0) + p_bytes, true);
end
$$;

create function private.count_rows() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.add_use(n.user_id, sum(private.size_of(to_jsonb(n)))::bigint) from new_rows n group by n.user_id;
  else
    perform private.add_use(s.user_id, sum(s.size)::bigint) from (
      select n.user_id, private.size_of(to_jsonb(n)) as size from new_rows n
      union all
      select o.user_id, -private.size_of(to_jsonb(o)) from old_rows o) s group by s.user_id;
  end if;
  return null;
end
$$;

-- At the end of the transaction, or when apply_changes checks the links. Whatever writes for a user touches at least
-- one of these two tables. Only the first of many calls finds something to do. At the end of a transaction the rights
-- of the function that wrote are gone, so this one needs its own.
create function private.save_use_late() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.save_use();
  return null;
end
$$;
create constraint trigger save_use after insert or update on public.user_sync
  deferrable initially deferred for each row execute function private.save_use_late();
create constraint trigger save_use after insert on private.applied_changes
  deferrable initially deferred for each row execute function private.save_use_late();

-- Call once for every synced table. Rows are never deleted, only emptied. When an account goes, its count goes too.
create function private.count_table(tbl text) returns void
language plpgsql set search_path = ''
as $$
begin
  execute format('create trigger count_new after insert on public.%I
    referencing new table as new_rows for each statement execute function private.count_rows()', tbl);
  execute format('create trigger count_changed after update on public.%I
    referencing old table as old_rows new table as new_rows
    for each statement execute function private.count_rows()', tbl);
end
$$;
select private.count_table(table_name) from private.synced_tables;

-- Adds up everything one account has.
create function private.count_account(p_user uuid) returns bigint
language plpgsql stable set search_path = ''
as $$
declare
  total bigint;
begin
  execute (
    select 'select ' || string_agg(format('coalesce((select sum(private.size_of(to_jsonb(t))) from public.%I t
      where t.user_id = $1), 0)', table_name), ' + ')
    from private.synced_tables
  ) into total using p_user;
  return total + private.size_of_change()
    * (select count(*) from private.applied_changes a where a.user_id = p_user);
end
$$;

-- Everyone who is here already
insert into private.account_use (user_id, bytes) select user_id, private.count_account(user_id) from public.user_sync;


-- The function that applies one change stays as it is and gets another name. Around it comes the limit. Over the limit
-- an item may still change a little: finished, moved, renamed, deleted. A new row never fits into that. Two million
-- bytes further, which nobody reaches by using the app, only making things shorter is left, and the trash: whoever is
-- there must always find a way out. Each thing goes there once, because bringing it back is refused.
alter function private.apply_change(uuid, jsonb, timestamptz, bigint) rename to write_change;

create function private.apply_change(
  p_user uuid, p_change jsonb, p_now timestamptz, inout rev bigint,
  out status text, out copy_id uuid, out missing jsonb
)
language plpgsql set search_path = ''
as $$
declare
  before bigint := private.pending_use(p_user);
  grown bigint;
  used bigint;
  most bigint;
begin
  select w.rev, w.status, w.copy_id, w.missing into rev, status, copy_id, missing
    from private.write_change(p_user, p_change, p_now, rev) w;
  if status = 'repeat' then
    return;
  end if;
  grown := private.pending_use(p_user) - before;
  perform private.add_use(p_user, private.size_of_change());
  -- A new account has no row yet.
  select coalesce(max(u.bytes), 0) + private.pending_use(p_user), coalesce(max(u.max_bytes), 25000000)
    into used, most from private.account_use u where u.user_id = p_user;
  if used > most and grown > 100 then
    perform private.fail('account_full');
  end if;
  -- Into the trash, and it wasn't there: only then does this one field make the row longer.
  if used > most + 2000000 and grown + private.size_of_change() > 0
    and not (grown > 0 and (p_change -> 'fields') - 'deleted_at' = '{}'::jsonb and p_change #>> '{fields,deleted_at}' is not null) then
    perform private.fail('account_full');
  end if;
end
$$;


-- For the signed-in user: how much is used, and how much may be.
create function public.account_room() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('used', coalesce(max(bytes), 0), 'limit', coalesce(max(max_bytes), 25000000))
  from private.account_use where user_id = auth.uid()
$$;

-- Empties the trash of the signed-in user now, as purge_trash does after 30 days.
create function public.empty_trash() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  now_at timestamptz;
  new_rev bigint;
  tbl text;
begin
  perform private.ensure_account();
  set constraints all deferred;
  select rev into new_rev from public.user_sync where user_id = me for update;
  if not found then
    raise exception 'account_gone' using errcode = '28000';
  end if;
  now_at := date_trunc('milliseconds', clock_timestamp()); -- after the wait for the lock
  for tbl in select table_name from private.synced_tables where table_name <> 'categories'
    order by purge_order, table_name loop
    new_rev := private.purge_table(me, tbl, 'infinity', now_at, new_rev);
  end loop;
  update public.user_sync set rev = new_rev, updated_at = now_at where user_id = me and rev < new_rev;
end
$$;

-- Adds up anew whoever was not counted for a day. That also gives back the room of changes that are forgotten after
-- 200 days, and puts right whatever was written by hand. Returns how many there were.
create function private.recount_accounts() returns integer
language plpgsql set search_path = ''
as $$
declare
  u uuid;
  done integer := 0;
begin
  for u in select user_id from private.account_use where counted_at < now() - interval '1 day'
    order by counted_at limit 20
  loop
    -- Nobody writes for this user meanwhile. Whoever is sending just now is counted an hour later.
    perform from public.user_sync where user_id = u for update skip locked;
    continue when not found;
    update private.account_use set bytes = private.count_account(u), counted_at = now() where user_id = u;
    done := done + 1;
  end loop;
  return done;
end
$$;
select cron.schedule('recount-accounts', '47 * * * *', 'select private.recount_accounts()');


revoke all on function private.size_of(jsonb), private.size_of_change(), private.pending_use(uuid), private.save_use(),
  private.add_use(uuid, bigint), private.count_rows(), private.save_use_late(), private.count_table(text),
  private.count_account(uuid), private.apply_change(uuid, jsonb, timestamptz, bigint), private.recount_accounts(),
  public.account_room(), public.empty_trash() from public, anon, authenticated, service_role;
grant execute on function public.account_room(), public.empty_trash() to authenticated;
