-- What is erased after 30 days is erased by name too. The history keeps what happened and when, but until now it also kept
-- the item's name, and so did badges. The privacy page says that it is erased.

-- Takes the names of these items, which are about to be emptied, out of the history and the badges.
create function private.forget_names(p_user uuid, p_table text, p_ids uuid[], p_now timestamptz, p_rev bigint)
returns bigint
language plpgsql set search_path = ''
as $$
declare
  names text[];
  n bigint;
begin
  select array_agg(distinct a.detail ->> 'name') into names from public.activity a
    where a.user_id = p_user and a.item_type = p_table and a.item_id = any (p_ids) and a.detail ? 'name';
  if p_table = 'habits' then
    select names || array_agg(h.name) into names from public.habits h
      where h.user_id = p_user and h.id = any (p_ids) and h.name is not null;
    -- A badge doesn't say which habit it is about, only what that was called. If a living one has the same name, it stays.
    update public.badges_earned b set detail = nullif(b.detail - 'name', '{}'), updated_at = p_now, rev = p_rev + x.n
      from (select id, row_number() over (order by id) as n from public.badges_earned
        where user_id = p_user and purged_at is null and detail ->> 'name' = any (names)
          and not exists (select from public.habits l where l.user_id = p_user and l.id <> all (p_ids)
            and l.name = detail ->> 'name')) x
      where b.user_id = p_user and b.id = x.id;
    get diagnostics n = row_count;
    p_rev := p_rev + n;
  end if;
  update public.activity a set detail = nullif(a.detail - 'name', '{}'), updated_at = p_now, rev = p_rev + x.n
    from (select id, row_number() over (order by id) as n from public.activity
      where user_id = p_user and purged_at is null and item_type = p_table and item_id = any (p_ids) and detail ? 'name') x
    where a.user_id = p_user and a.id = x.id;
  get diagnostics n = row_count;
  return p_rev + n;
end
$$;

-- As before, and now nothing is emptied without that.
alter function private.clear_rows(uuid, text, uuid[], timestamptz, bigint) rename to empty_rows;
create function private.clear_rows(p_user uuid, p_table text, p_ids uuid[], p_now timestamptz, p_rev bigint)
returns bigint
language sql set search_path = ''
as $$
  select private.empty_rows(p_user, p_table, p_ids, p_now, private.forget_names(p_user, p_table, p_ids, p_now, p_rev))
$$;

revoke all on function private.forget_names(uuid, text, uuid[], timestamptz, bigint),
  private.clear_rows(uuid, text, uuid[], timestamptz, bigint) from public, anon, authenticated, service_role;

-- What was erased before today
do $$
declare
  u record;
  t record;
  ids uuid[];
  new_rev bigint;
  now_at timestamptz := date_trunc('milliseconds', clock_timestamp());
begin
  for u in select user_id, rev from public.user_sync for update loop
    new_rev := u.rev;
    for t in select table_name from private.synced_tables
      where table_name in ('goals', 'plans', 'milestones', 'tasks', 'habits', 'routines') loop
      execute format('select array_agg(id) from public.%I where user_id = $1 and purged_at is not null', t.table_name)
        into ids using u.user_id;
      if ids is not null then
        new_rev := private.forget_names(u.user_id, t.table_name, ids, now_at, new_rev);
      end if;
    end loop;
    update public.user_sync set rev = new_rev, updated_at = now_at where user_id = u.user_id and rev < new_rev;
  end loop;
end $$;
