-- Deletion: the 30-day rules in docs/DOMAIN-RULES.md, deleting an account, and who may call what.

-- Purges one table's expired rows for one user, after settling everything linked to them.
create function private.purge_table(
  p_user uuid, p_table text, p_cutoff timestamptz, p_now timestamptz, p_rev bigint
) returns bigint
language plpgsql set search_path = ''
as $$
declare
  ids uuid[];
  child_ids uuid[];
  l record;
  moved text;
  n bigint;
begin
  execute format('select array_agg(id) from public.%I
    where user_id = $1 and deleted_at < $2 and purged_at is null', p_table) into ids using p_user, p_cutoff;
  if ids is null then
    return p_rev;
  end if;

  for l in
    select * from private.synced_fields where link_to = p_table and table_name <> 'activity'
    order by table_name, column_name
  loop
    if l.role = 'owner' then
      -- It belongs to the purged item, so it goes too.
      execute format('select array_agg(id) from public.%I
        where user_id = $1 and %I = any ($2) and purged_at is null', l.table_name, l.column_name)
        into child_ids using p_user, ids;
      if child_ids is not null then
        p_rev := private.clear_rows(p_user, l.table_name, child_ids, p_now, p_rev);
      end if;
    else
      -- It survives. A child moves up to the parent of the purged item, or becomes standalone.
      -- field_times stay as they were, so a move the user made while offline still wins over this.
      select string_agg(format(', %I = p.%I', u.column_name, u.column_name), '') into moved
      from private.synced_fields u
      where u.table_name = p_table and u.role = 'parent' and l.role = 'parent';
      execute format('update public.%I t set %I = null%s, updated_at = $3, rev = $4 + x.n
        from (select id, row_number() over (order by id) as n from public.%I
          where user_id = $1 and %I = any ($2) and purged_at is null) x, public.%I p
        where t.user_id = $1 and t.id = x.id and p.user_id = $1 and p.id = t.%I',
        l.table_name, l.column_name, coalesce(moved, ''), l.table_name, l.column_name, p_table, l.column_name)
        using p_user, ids, p_now, p_rev;
      get diagnostics n = row_count;
      p_rev := p_rev + n;
    end if;
  end loop;

  -- The in-app list has no use for an item that is gone. Activity is history and stays, except for
  -- journal entries, which are private.
  select array_agg(id) into child_ids from public.notifications
    where user_id = p_user and item_type = p_table and item_id = any (ids) and purged_at is null;
  if child_ids is not null then
    p_rev := private.clear_rows(p_user, 'notifications', child_ids, p_now, p_rev);
  end if;
  if p_table = 'journal_entries' then
    select array_agg(id) into child_ids from public.activity
      where user_id = p_user and item_type = p_table and item_id = any (ids) and purged_at is null;
    if child_ids is not null then
      p_rev := private.clear_rows(p_user, 'activity', child_ids, p_now, p_rev);
    end if;
  end if;

  return private.clear_rows(p_user, p_table, ids, p_now, p_rev);
end
$$;

-- Daily job for the Worker. Handles up to 100 users a call: call again while `more` is true.
create function public.purge_trash() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  now_at timestamptz := date_trunc('milliseconds', clock_timestamp());
  cutoff timestamptz := now_at - interval '30 days';
  u uuid;
  users uuid[];
  tbl text;
  new_rev bigint;
  done integer := 0;
  failed integer := 0;
begin
  execute 'select array_agg(user_id) from (select distinct user_id from (' || (
    select string_agg(format('select user_id from public.%I
      where deleted_at < $1 and deleted_at is not null and purged_at is null', table_name), ' union all ')
    from private.synced_tables
  ) || ') a order by user_id limit 100) b' into users using cutoff;

  foreach u in array coalesce(users, '{}') loop
    begin
      set constraints all deferred;
      select rev into new_rev from public.user_sync where user_id = u for update;
      for tbl in select table_name from private.synced_tables order by purge_order, table_name loop
        new_rev := private.purge_table(u, tbl, cutoff, now_at, new_rev);
      end loop;
      update public.user_sync set rev = new_rev, updated_at = now_at where user_id = u;
      done := done + 1;
    exception when others then
      -- One account must not stop the rest. The Worker reports the count.
      failed := failed + 1;
      raise warning 'purge_trash failed for one user: %', sqlstate;
    end;
  end loop;

  -- Repeats can arrive for as long as a device may stay away (180 days), and a little more.
  delete from private.applied_changes where applied_at < now_at - interval '200 days';

  return jsonb_build_object('users', done, 'failed', failed,
    'more', coalesce(cardinality(users), 0) = 100 and done > 0);
end
$$;

-- Removes the signed-in user and, through the owner keys, every row they have.
create function public.delete_account() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  perform from public.user_sync where user_id = me for update; -- let a running batch finish
  delete from auth.users where id = me;
end
$$;


-- Who may call what. Nobody else can call anything here.
revoke all on all functions in schema public, private from public, anon, authenticated, service_role;
grant execute on function public.apply_changes(jsonb) to authenticated;
grant execute on function public.pull_changes(bigint, integer) to authenticated;
grant execute on function public.delete_account() to authenticated;
grant execute on function public.purge_trash() to service_role;
-- Needed by pull_changes, which runs as the caller.
grant execute on function private.ensure_account() to authenticated;
grant execute on function private.synced_table_names() to authenticated;
grant execute on function private.iso(timestamptz) to authenticated;
