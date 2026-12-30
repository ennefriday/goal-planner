-- Backups: a login that can only read, and what is needed when a backup is put back.
--
-- A restored server is older than the devices. What they had sent after the backup was made is only on them, so they
-- send it again, marked with "again". docs/SYNC.md has the rules, supabase/README.md the format.

-- For the owner, in Supabase's SQL editor: select private.new_backup_login();
-- Shows the password of the nightly backup's own login this one time. The one before it stops working at once.
-- The login reads everything, sign-in accounts included, and can change nothing.
create function private.new_backup_login() returns text
language plpgsql volatile set search_path = ''
as $$
declare
  -- Three random uuids hold 366 random bits. The hash makes 32 even bytes of them.
  password text := encode(sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())
    || uuid_send(gen_random_uuid())), 'hex');
begin
  if not exists (select from pg_catalog.pg_roles where rolname = 'goalwren_backup') then
    create role goalwren_backup login bypassrls;
    grant pg_read_all_data to goalwren_backup;
    alter role goalwren_backup set default_transaction_read_only = on;
  end if;
  execute format('alter role goalwren_backup password %L', password);
  return password;
end
$$;


-- restores      when this database was put back from a backup, each time. A device that hears of a new one sends again what
--               was lost. A device whose last one is not in here comes from another line of history: after an older
--               backup, one was put back that didn't know of that. Its change numbers mean nothing here
-- restored_rev  the change number the backup ended with, the lowest one if it happened more than once. Up to here the
--               server has everything
alter table public.user_sync
  add column restores timestamptz[] not null default '{}',
  add column restored_rev bigint check (restored_rev >= 0);

-- The last step of every restore.
create function private.mark_restored() returns void
language sql volatile set search_path = ''
as $$
  update public.user_sync set restores = restores || now(), restored_rev = least(restored_rev, rev)
$$;


-- The newest text of each entry that came back this way, for each line of history it came from. A line is what one server
-- went through between two restores. Within it, each text was written on top of the one before.
create table private.returned_texts (
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_id uuid not null,
  line timestamptz not null, -- the restore it began with, or -infinity
  text_id uuid not null,
  at timestamptz not null,
  primary key (user_id, entry_id, line)
);
alter table private.returned_texts enable row level security;

-- What a device sends again after a restore. It differs from an ordinary change in these ways:
--   * Deleting something this server never had leaves a marker, so no device that still has it brings it back, and what
--     links to it can arrive.
--   * Journal text comes with `text_id`, the change that first wrote it, and `line`, the last restore the device knew of
--     when it had this text. Where both texts are of one line, the later one follows the earlier one, without making an
--     "other version". In all other cases nobody can know whether one was written on top of the other, and both are kept.
create function private.apply_again(
  p_user uuid, p_change jsonb, p_now timestamptz, inout rev bigint,
  out status text, out copy_id uuid, out missing jsonb
)
language plpgsql set search_path = ''
as $$
declare
  tbl text := p_change ->> 'table';
  fields jsonb := p_change -> 'fields';
  first_id uuid;
  cur jsonb;
  cur_text uuid;
  edited timestamptz;
  text_time timestamptz;
  past timestamptz[];
  from_line timestamptz := '-infinity';
  line_end timestamptz; -- the next restore. Null when this server never went through that line
  same_line private.returned_texts;
begin
  missing := '[]';
  -- Anything malformed is left to apply_edit, which knows what to say about it.
  if jsonb_typeof(fields) is not distinct from 'object'
    and private.is_kind(p_change -> 'row_id', 'uuid') and p_change ->> 'row_id' is not null
    and private.is_kind(p_change -> 'edited_at', 'at') and p_change ->> 'edited_at' is not null
    and exists (select from private.synced_tables where table_name = tbl)
  then
    cur := private.read_row(p_user, tbl, (p_change ->> 'row_id')::uuid);
    edited := least(date_trunc('milliseconds', (p_change ->> 'edited_at')::timestamptz), p_now);

    if cur is null and fields ->> 'deleted_at' is not null and fields - 'deleted_at' = '{}'
      and (select can_delete from private.synced_tables where table_name = tbl)
    then
      rev := rev + 1;
      perform private.write_row(p_user, tbl, (p_change ->> 'row_id')::uuid, false, jsonb_build_object(
        'purged_at', p_now, 'created_at', edited, 'updated_at', p_now, 'rev', rev));
      -- The limit of an account stands around apply_edit, which this doesn't reach. As there, deleting works for longer.
      if (select u.bytes + private.pending_use(p_user) > u.max_bytes + 2000000 from private.account_use u
        where u.user_id = p_user)
      then
        perform private.fail('account_full');
      end if;
      status := 'gone';
      return;
    end if;

    -- A line about something that is gone for good. The name in it was erased with it, and doesn't come back.
    if tbl = 'activity' and fields -> 'detail' ? 'name' and private.is_kind(fields -> 'item_id', 'uuid')
      and exists (select from private.synced_tables where table_name = fields ->> 'item_type')
      and private.read_row(p_user, fields ->> 'item_type', (fields ->> 'item_id')::uuid) ->> 'purged_at' is not null
    then
      p_change := p_change #- '{fields,detail,name}';
      if p_change #> '{fields,detail}' = '{}' then
        p_change := p_change #- '{fields,detail}';
      end if;
    end if;

    if tbl = 'journal_entries' and fields ? 'body' and private.is_kind(p_change -> 'text_id', 'uuid') then
      first_id := p_change ->> 'text_id';
    end if;
  end if;

  if first_id is not null then
    cur_text := cur ->> 'text_change_id';
    select s.restores into past from public.user_sync s where s.user_id = p_user;
    if p_change ->> 'line' is not null and private.is_kind(p_change -> 'line', 'at') then
      -- Devices know the moment to the millisecond.
      from_line := (p_change ->> 'line')::timestamptz;
      select r into from_line from unnest(past) r where private.iso(r) = p_change ->> 'line';
      if found then
        select min(r) into line_end from unnest(past) r where r > from_line;
      else
        from_line := (p_change ->> 'line')::timestamptz;
      end if;
    else
      select min(r) into line_end from unnest(past) r;
    end if;
    select * into same_line from private.returned_texts r
      where r.user_id = p_user and r.entry_id = (p_change ->> 'row_id')::uuid and r.line = from_line;

    if cur_text is not null and (same_line.at > edited or exists (
      select from private.applied_changes a where a.user_id = p_user and a.change_id = first_id))
    then
      status := 'outdated'; -- it was here before, or a later one of its line was, so what stands there now came after it
      return;
    end if;
    -- What stands there was here before that line ended, so the line went through it.
    if line_end is not null and not exists (
      select from private.applied_changes a
      where a.user_id = p_user and a.change_id = cur_text and a.applied_at > line_end)
    then
      text_time := cur -> 'field_times' ->> 'body';
      if edited < text_time then
        status := 'outdated';
        return;
      elsif edited > text_time then
        p_change := p_change || jsonb_build_object('base', cur_text);
      end if;
    elsif same_line.text_id is not null then
      p_change := p_change || jsonb_build_object('base', same_line.text_id);
    end if;
    insert into private.applied_changes (user_id, change_id, content, applied_at)
      values (p_user, first_id, private.sent_again(), p_now) on conflict do nothing;
    if found then
      perform private.add_use(p_user, private.size_of_change());
    end if;
  end if;

  select e.rev, e.status, e.copy_id, e.missing into rev, status, copy_id, missing
    from private.apply_edit(p_user, p_change, p_now, rev) e;

  if first_id is not null and status = 'applied' then
    insert into private.returned_texts as r (user_id, entry_id, line, text_id, at)
      values (p_user, (p_change ->> 'row_id')::uuid, from_line, first_id, edited)
      on conflict (user_id, entry_id, line) do update set text_id = excluded.text_id, at = excluded.at;
    -- Under its first id, so an edit that was written on top of it still finds it.
    update public.journal_entries set text_change_id = first_id
      where user_id = p_user and text_change_id = (p_change ->> 'id')::uuid;
  end if;
end
$$;

-- Stands in applied_changes for the content of a text that came back with "again": its own change may have held more.
create function private.sent_again() returns uuid
language sql immutable set search_path = ''
as $$
  select '00000000-0000-0000-0000-000000000000'::uuid
$$;

-- apply_changes goes on calling apply_change, which now only decides who handles it. The limit stays around every edit.
alter function private.apply_change(uuid, jsonb, timestamptz, bigint) rename to apply_edit;
create function private.apply_change(
  p_user uuid, p_change jsonb, p_now timestamptz, inout rev bigint,
  out status text, out copy_id uuid, out missing jsonb
)
language plpgsql set search_path = ''
as $$
begin
  -- `restored` is the last restore the device knows of, or null. After a newer one it has to send again what was lost, and before
  -- that its changes would meet rows that aren't there. Older apps don't say it, and are served as before.
  if p_change ? 'restored' and exists (
    select from public.user_sync s
    where s.user_id = p_user and private.iso(s.restores[cardinality(s.restores)]) is distinct from p_change ->> 'restored')
  then
    perform private.fail('restored');
  end if;
  if p_change -> 'again' = 'true' then
    select a.rev, a.status, a.copy_id, a.missing into rev, status, copy_id, missing
      from private.apply_again(p_user, p_change, p_now, rev) a;
    return;
  end if;
  -- The device that first wrote a text may still wait for an answer about it, after another device brought it back.
  if private.is_kind(p_change -> 'id', 'uuid') and exists (
    select from private.applied_changes a
    where a.user_id = p_user and a.change_id = (p_change ->> 'id')::uuid and a.content = private.sent_again())
  then
    status := 'repeat';
    missing := '[]';
    return;
  end if;
  select e.rev, e.status, e.copy_id, e.missing into rev, status, copy_id, missing
    from private.apply_edit(p_user, p_change, p_now, rev) e;
end
$$;


-- As before, and it says when the database was restored. The user's rows changed after a number, oldest change first. Runs as the signed-in user, so Row Level
-- Security limits it as well.
create or replace function public.pull_changes(since bigint default 0, max_rows integer default 500) returns jsonb
language plpgsql set search_path = '' set timezone = 'UTC'
as $$
declare
  me uuid := auth.uid();
  per_page integer := least(greatest(coalesce(max_rows, 500), 1), 1000);
  latest bigint;
  restored jsonb;
  reached bigint := greatest(coalesce(since, 0), 0);
  k record;
  r jsonb;
  size bigint := 0;
  found_rows jsonb[] := '{}';
  more boolean := false;
begin
  perform private.ensure_account();
  -- Fix the end first. Everything up to this number is committed, so nothing below it can still turn
  -- up later. Changes that commit while we read have a higher number and come next time.
  select s.rev, jsonb_build_object('restored_rev', s.restored_rev, 'restores',
      (select coalesce(jsonb_agg(private.iso(r.at) order by r.n), '[]') from unnest(s.restores) with ordinality r (at, n)))
    into latest, restored from public.user_sync s where s.user_id = me;
  if latest is null then
    raise exception 'account_gone' using errcode = '28000';
  end if;
  if reached > latest then
    -- The server is behind this device, for example after a backup was restored.
    return jsonb_build_object('rows', '[]'::jsonb, 'rev', 0, 'more', true, 'reset', true,
      'server_time', private.iso(clock_timestamp())) || restored;
  end if;

  for k in execute (
    select string_agg(format('(select %L as tbl, id, rev from public.%I
      where user_id = $1 and rev > $2 and rev <= $3 order by rev limit $4)', name, name), ' union all ')
      || ' order by rev limit $4'
    from private.synced_table_names() name
  ) using me, reached, latest, per_page + 1
  loop
    -- About 2 MB a page, so long journal entries don't add up to a huge answer.
    if cardinality(found_rows) = per_page or size > 2000000 then
      more := true;
      exit;
    end if;
    execute format('select to_jsonb(t) - ''user_id'' from public.%I t
      where user_id = $1 and id = $2 and rev = $3', k.tbl) into r using me, k.id, k.rev;
    reached := k.rev;
    -- Changed since the line above listed it: it has a higher number now and comes next time. No test
    -- covers this, because nothing can be made to happen between the two reads. Without it the row
    -- would only arrive twice.
    continue when r is null;
    if r ->> 'purged_at' is not null then
      r := jsonb_build_object('id', r -> 'id', 'purged_at', r -> 'purged_at', 'rev', r -> 'rev');
    end if;
    size := size + octet_length(r::text);
    found_rows := found_rows || jsonb_build_object('table', k.tbl, 'row', r);
  end loop;

  return jsonb_build_object('rows', to_jsonb(found_rows),
    'rev', case when more then reached else latest end, 'more', more, 'reset', false,
    'server_time', private.iso(clock_timestamp())) || restored;
end
$$;

revoke all on function private.new_backup_login(), private.mark_restored(), private.sent_again(),
  private.apply_again(uuid, jsonb, timestamptz, bigint), private.apply_change(uuid, jsonb, timestamptz, bigint)
  from public, anon, authenticated, service_role;
