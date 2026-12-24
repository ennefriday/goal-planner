-- Journal: a removed tag can always come back, and "other versions" can be kept as entries of their own.

-- What the daily job may empty now, of everyone or of one user. A tag taken off an entry is kept as long as both still exist: its row's id
-- is built from the two, so once purged, the same tag could never be put on that entry again. It holds nothing
-- but the two ids, and it still goes when the entry or the tag goes.
create function private.expired(p_table text, p_cutoff timestamptz, p_user uuid default null)
returns table (user_id uuid, id uuid)
language plpgsql stable set search_path = ''
as $$
begin
  return query execute format('select t.user_id, t.id from public.%I t
    where t.deleted_at < $1 and t.deleted_at is not null and t.purged_at is null
      and ($2 is null or t.user_id = $2)', p_table)
    || case when p_table = 'journal_entry_tags' then '
      and not (
        exists (select from public.journal_entries e
          where e.user_id = t.user_id and e.id = t.entry_id and e.purged_at is null)
        and exists (select from public.tags g
          where g.user_id = t.user_id and g.id = t.tag_id and g.purged_at is null))' else '' end
    using p_cutoff, p_user;
end
$$;
revoke all on function private.expired(text, timestamptz, uuid) from public, anon, authenticated, service_role;

-- The two below are as before, except that they ask private.expired what to empty.

-- Purges one table's expired rows for one user, after settling everything linked to them.
create or replace function private.purge_table(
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
  select array_agg(e.id) into ids from private.expired(p_table, p_cutoff, p_user) e;
  if ids is null then
    return p_rev;
  end if;
  if p_table = 'goals' then
    p_rev := private.keep_areas(p_user, ids, p_now, p_rev);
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
create or replace function public.purge_trash() returns jsonb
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
  select array_agg(d.user_id) into users from (
    select distinct e.user_id from private.synced_tables s, private.expired(s.table_name, cutoff) e
    order by e.user_id limit 100) d;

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

-- The app may now clear conflict_of: "Keep both" makes the other version an ordinary entry.
select private.register_synced_table('journal_entries',
  parents => '{"goal_id": "goals"}', links => '{"conflict_of": "journal_entries"}',
  server_only => '{text_change_id}');
