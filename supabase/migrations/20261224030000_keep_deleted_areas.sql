-- A deleted life area is never purged: what is in it keeps its colour, and only the area's row knows that colour.
-- The app leaves it out of its lists as soon as it is deleted. Deleting the account still removes it.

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
    where s.table_name <> 'categories'
    order by e.user_id limit 100) d;

  foreach u in array coalesce(users, '{}') loop
    begin
      set constraints all deferred;
      select rev into new_rev from public.user_sync where user_id = u for update;
      for tbl in select table_name from private.synced_tables where table_name <> 'categories'
        order by purge_order, table_name loop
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
