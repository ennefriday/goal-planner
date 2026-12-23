-- Sync: apply_changes and pull_changes. The rules are in docs/SYNC.md, the format in supabase/README.md.
--
-- Safety notes for reviewers
--   * The owner is always auth.uid(). No function takes a user id from the app.
--   * Only apply_changes and the private helpers under it write rows, and every statement they run is
--     limited to that owner.
--   * Table and column names in dynamic SQL come from private.synced_tables and synced_fields, never
--     from the request, and are quoted with %I. Values are always bound parameters.

-- The same id every time for the same name. Used for rows the server itself creates.
-- Written as a standard version 8 UUID, so strict checks on the device accept it.
create function private.derived_id(name text) returns uuid
language sql immutable strict parallel safe set search_path = ''
as $$
  select overlay(overlay(md5('goalwren:' || name) placing '8' from 13) placing 'a' from 17)::uuid
$$;

create function private.fail(code text, field text default '') returns void
language plpgsql set search_path = ''
as $$
begin
  raise exception using errcode = 'GW001', message = code, column = field;
end
$$;

-- Is this JSON value written the way its kind requires? Postgres alone is too forgiving: it accepts
-- 'today' and 'infinity' as dates, and numbers as text.
create function private.is_kind(v jsonb, kind text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  type text := jsonb_typeof(v);
  s text := v #>> '{}';
begin
  return case
    when type = 'null' then true
    when kind = 'text' then type = 'string'
    when kind = 'int' then type = 'number' and s ~ '^-?\d{1,9}$'
    when kind = 'num' then type = 'number'
    when kind = 'bool' then type = 'boolean'
    when kind = 'json' then type in ('object', 'array')
    when kind = 'uuid' then type = 'string' and s ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    when kind = 'day' then type = 'string' and s ~ '^(19|20|21)\d\d-\d\d-\d\d$'
    when kind = 'time' then type = 'string' and s ~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$'
    when kind = 'at' then type = 'string'
      and s ~ '^(19|20|21)\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?(Z|[+-]\d\d:\d\d)$'
    when kind in ('uuids', 'ints', 'texts') then type = 'array'
      and jsonb_array_length(case type when 'array' then v else '[]' end) <= 50 and not exists (
      select from jsonb_array_elements(case type when 'array' then v else '[]' end) e
      where jsonb_typeof(e) = 'null' or not private.is_kind(e, left(kind, -1)))
    else false
  end;
end
$$;

-- How times are written into field_times: the same text JavaScript's toISOString() gives.
create function private.iso(t timestamptz) returns text
language sql stable set search_path = ''
as $$
  select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;


-- Makes the user's counter, profile and default life areas the first time they are seen.
-- Done on first sync, not by a trigger on auth.users: a failing trigger there blocks sign-up itself,
-- while this also covers any account that lacks them, whenever and however it was made.
create function private.ensure_account() returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  full_name text;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if exists (select from public.user_sync where user_id = me) then
    return;
  end if;
  select left(nullif(trim(coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name')), ''), 80)
    into full_name from auth.users where id = me;
  if not found then
    -- A login stays valid for a while after its account is deleted.
    raise exception 'account_gone' using errcode = '28000';
  end if;

  insert into public.user_sync (user_id, rev) values (me, 11) on conflict do nothing;
  if not found then
    return; -- another device got here first
  end if;
  insert into public.profiles (id, user_id, rev, display_name) values (me, me, 1, full_name);
  insert into public.categories (id, user_id, rev, name, icon, color, sort, is_default)
  select private.derived_id(me || ':category:' || c.color), me, c.n + 1, c.name, c.icon, c.color, c.n, true
  from (values
    (1, 'Health and fitness', 'heart-pulse', 'health'),
    (2, 'Education', 'graduation-cap', 'education'),
    (3, 'Career', 'briefcase', 'career'),
    (4, 'Business', 'store', 'business'),
    (5, 'Financial', 'wallet', 'financial'),
    (6, 'Relationships', 'users', 'relationships'),
    (7, 'Spiritual', 'flame', 'spiritual'),
    (8, 'Mental', 'brain', 'mental'),
    (9, 'Personal', 'user', 'personal'),
    (10, 'Others', 'shapes', 'others')
  ) c (n, name, icon, color);
end
$$;


-- Reads one row as JSON.
create function private.read_row(p_user uuid, p_table text, p_id uuid) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  r jsonb;
begin
  execute format('select to_jsonb(t) from public.%I t where user_id = $1 and id = $2', p_table)
    into r using p_user, p_id;
  return r;
end
$$;

-- Writes one row from JSON. The caller has already checked every key against the map.
create function private.write_row(p_user uuid, p_table text, p_id uuid, p_exists boolean, p_row jsonb)
returns void
language plpgsql set search_path = ''
as $$
declare
  cols text;
begin
  select string_agg(format('%I', k), ', ') into cols from jsonb_object_keys(p_row) k;
  if p_exists then
    execute format('update public.%I set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1))
      where user_id = $2 and id = $3', p_table, cols, cols, p_table)
      using p_row, p_user, p_id;
  else
    execute format('insert into public.%I (user_id, id, %s)
      select $2, $3, %s from jsonb_populate_record(null::public.%I, $1)', p_table, cols, cols, p_table)
      using p_row, p_user, p_id;
  end if;
end
$$;

-- Empties rows for good and leaves their markers. Returns the last change number used.
-- A marker keeps one thing: the parent of a purged milestone, plan or task, so an item linked to it by
-- a device that was offline can still move up to the right place.
create function private.clear_rows(p_user uuid, p_table text, p_ids uuid[], p_now timestamptz, p_rev bigint)
returns bigint
language plpgsql set search_path = ''
as $$
declare
  cleared text;
  n bigint;
begin
  select string_agg(format('%I = null', c.column_name), ', ') into cleared
  from private.synced_fields c
  where c.table_name = p_table
    and not (c.role = 'parent' and exists (
      select from private.synced_fields l where l.link_to = p_table and l.role = 'parent'));
  execute format('update public.%I t set %s, field_times = ''{}'', purged_at = $3, updated_at = $3, rev = $4 + x.n
    from (select id, row_number() over (order by id) as n from public.%I
      where user_id = $1 and id = any ($2) and purged_at is null) x
    where t.user_id = $1 and t.id = x.id', p_table, cleared, p_table)
    using p_user, p_ids, p_now, p_rev;
  get diagnostics n = row_count;
  return p_rev + n;
end
$$;


-- Applies one change. The caller holds the user's lock. Returns:
--   status   applied   something was written
--            outdated  every field in it had a later edit, so nothing was
--            repeat    handled before
--            gone      the item, or the item it belongs to, was removed for good
--   copy_id  the journal "other version", when one was written
--   missing  links to rows that don't exist yet. They may still arrive in this batch.
create function private.apply_change(
  p_user uuid, p_change jsonb, p_now timestamptz, inout rev bigint,
  out status text, out copy_id uuid, out missing jsonb
)
language plpgsql set search_path = ''
as $$
declare
  t private.synced_tables;
  f private.synced_fields;
  this_change uuid;
  row_id uuid;
  fields jsonb := p_change -> 'fields';
  given jsonb;        -- the fields as Postgres reads them
  at timestamptz;     -- edit time, never in the future
  at_iso text;
  content uuid;
  seen uuid;
  cur jsonb;          -- the row now
  times jsonb;        -- its field times
  win jsonb := '{}';  -- columns this change sets
  win_times jsonb := '{}';
  k text;
  v jsonb;
  -- parent
  touches_parent boolean := false;
  parent_cols text[];
  parent_time timestamptz;
  parent_col text;
  target text;
  target_id uuid;
  target_row jsonb;
  -- trash
  deleted_time timestamptz;
  last_edit timestamptz;
  -- journal text
  mine jsonb;
  theirs jsonb;
  loser jsonb;
  loser_change uuid;
  loser_time timestamptz;
  text_time timestamptz;
  base uuid;
  root uuid;
begin
  missing := '[]';

  -- 1. The envelope
  if jsonb_typeof(p_change) is distinct from 'object' or jsonb_typeof(fields) is distinct from 'object'
    or fields = '{}'
    or p_change ->> 'id' is null or not private.is_kind(p_change -> 'id', 'uuid')
    or p_change ->> 'row_id' is null or not private.is_kind(p_change -> 'row_id', 'uuid')
    or p_change ->> 'edited_at' is null or not private.is_kind(p_change -> 'edited_at', 'at')
    or (p_change ? 'base' and not private.is_kind(p_change -> 'base', 'uuid'))
  then
    perform private.fail('bad_change');
  end if;
  select * into t from private.synced_tables where table_name = p_change ->> 'table';
  if not found then
    perform private.fail('unknown_table');
  end if;
  this_change := p_change ->> 'id';
  row_id := p_change ->> 'row_id';

  -- 2. Handled before? Without this record, a repeated change from a fast clock would be moved to
  --    "now" a second time and beat edits made in between.
  --    The edit time is left out of the check, because a device may correct its clock before a repeat.
  content := md5(jsonb_build_array(t.table_name, row_id, fields)::text)::uuid;
  select a.content into seen from private.applied_changes a
    where a.user_id = p_user and a.change_id = this_change;
  if found then
    if seen <> content then
      perform private.fail('change_id_reused');
    end if;
    status := 'repeat';
    return;
  end if;
  insert into private.applied_changes (user_id, change_id, content) values (p_user, this_change, content);

  at := least(date_trunc('milliseconds', (p_change ->> 'edited_at')::timestamptz), p_now);
  at_iso := private.iso(at);

  -- 3. Only known fields, with values of the right kind
  for k, v in select * from jsonb_each(fields) loop
    if k = 'deleted_at' and t.can_delete then
      if not private.is_kind(v, 'at') then
        perform private.fail('bad_value', k);
      end if;
      continue;
    end if;
    select * into f from private.synced_fields where table_name = t.table_name and column_name = k;
    if not found or f.role = 'server' then
      perform private.fail('unknown_field', left(k, 60));
    elsif not private.is_kind(v, f.kind) then
      perform private.fail('bad_value', k);
    end if;
    touches_parent := touches_parent or f.role = 'parent';
  end loop;
  execute format('select to_jsonb(jsonb_populate_record(null::public.%I, $1))', t.table_name)
    into given using fields - 'deleted_at';

  cur := private.read_row(p_user, t.table_name, row_id);
  if cur ->> 'purged_at' is not null then
    status := 'gone';
    return;
  end if;
  times := coalesce(cur -> 'field_times', '{}');

  -- A status or schedule type must bring what it needs, even if the row happens to have it already.
  -- Then whichever edit wins is complete by itself, and no merge can end up incomplete.
  for f in select * from private.synced_fields where table_name = t.table_name and only_with is not null
  loop
    if fields ? f.only_with and given ->> f.only_with = any (f.only_when)
      and given -> f.column_name in ('null', '[]')
    then
      perform private.fail('missing_field', f.column_name);
    end if;
  end loop;

  -- 4. Latest edit wins, field by field
  for f in select * from private.synced_fields where table_name = t.table_name and fields ? column_name
  loop
    k := f.column_name;
    v := given -> k;
    continue when f.role = 'parent'; -- step 5
    continue when t.table_name = 'journal_entries' and k in ('title', 'body', 'plain_text'); -- step 7
    if f.fixed and cur is not null then
      if f.role <> 'link' and v is distinct from cur -> k then
        perform private.fail('fixed_field', k);
      end if;
      continue;
    end if;
    if f.only_with is null then
      continue when at < (times ->> k)::timestamptz;
    elsif fields ? f.only_with then
      -- It loses with the column it goes with. It wins with it too, except against a later edit of its own.
      continue when at < (times ->> f.only_with)::timestamptz;
      continue when at < (times ->> k)::timestamptz and cur ->> k is not null;
    else
      continue when at < greatest((times ->> k)::timestamptz, (times ->> f.only_with)::timestamptz);
    end if;

    if f.role in ('owner', 'link') and v <> 'null' then
      target_row := private.read_row(p_user, f.link_to, (v #>> '{}')::uuid);
      if target_row is null then
        missing := missing || jsonb_build_object('field', k, 'table', f.link_to, 'id', v);
      elsif target_row ->> 'purged_at' is not null and f.role = 'link' then
        v := 'null';
      elsif target_row ->> 'purged_at' is not null then
        -- It belongs to something removed for good. Leave a marker, so every device drops it.
        if cur is null then
          rev := rev + 1;
          perform private.write_row(p_user, t.table_name, row_id, false, jsonb_build_object(
            'purged_at', p_now, 'created_at', at, 'updated_at', p_now, 'rev', rev));
        else
          rev := private.clear_rows(p_user, t.table_name, array[row_id], p_now, rev);
        end if;
        missing := '[]';
        status := 'gone';
        return;
      end if;
    elsif f.role = 'item' and v <> 'null' then
      target := coalesce(given ->> 'item_type', cur ->> 'item_type');
      if not exists (select from private.synced_tables where table_name = target) then
        perform private.fail('bad_value', 'item_type');
      elsif private.read_row(p_user, target, (v #>> '{}')::uuid) is null then
        missing := missing || jsonb_build_object('field', k, 'table', target, 'id', v);
      end if;
    elsif t.table_name = 'check_ins' and k = 'top_task_ids' and v <> 'null' then
      missing := missing || coalesce((
        select jsonb_agg(jsonb_build_object('field', k, 'table', 'tasks', 'id', e))
        from jsonb_array_elements(v) e
        where private.read_row(p_user, 'tasks', (e #>> '{}')::uuid) is null), '[]');
    end if;
    win := win || jsonb_build_object(k, v);
    win_times := win_times || jsonb_build_object(k, at_iso);
  end loop;

  -- And it is emptied when the other column holds something else: resuming a habit on one device clears
  -- the end date another device set.
  for f in select * from private.synced_fields where table_name = t.table_name and only_with is not null
  loop
    target_row := coalesce(cur, '{}') || win;
    if coalesce(target_row ->> f.only_with = any (f.only_when), false) then
      if coalesce(target_row ->> f.column_name, '[]') = '[]' then
        perform private.fail('missing_field', f.column_name);
      end if;
    elsif target_row ->> f.column_name is not null then
      win := win || jsonb_build_object(f.column_name, null);
    end if;
  end loop;

  -- 5. The parent. Its columns act as one value: two devices moving an item to different parents must
  --    not leave it with both.
  if touches_parent then
    select array_agg(column_name) into parent_cols from private.synced_fields
      where table_name = t.table_name and role = 'parent';
    select max((times ->> c)::timestamptz) into parent_time from unnest(parent_cols) c;
    if (select count(*) from unnest(parent_cols) c where given ->> c is not null) > 1 then
      perform private.fail('two_parents');
    end if;
    if parent_time is null or at >= parent_time then
      select c into parent_col from unnest(parent_cols) c where given ->> c is not null;
      target_id := given ->> parent_col;
      while target_id is not null loop
        select link_to into target from private.synced_fields
          where table_name = t.table_name and column_name = parent_col;
        target_row := private.read_row(p_user, target, target_id);
        if target_row is null then
          missing := missing || jsonb_build_object('field', parent_col, 'table', target, 'id', target_id);
          exit;
        end if;
        exit when target_row ->> 'purged_at' is null;
        -- Removed for good, but its marker remembers its own parent: move up to that.
        select column_name into parent_col from private.synced_fields
          where table_name = target and role = 'parent' and target_row ->> column_name is not null;
        target_id := target_row ->> parent_col;
      end loop;
      select win || jsonb_object_agg(c, case when c = parent_col then target_id end),
        win_times || jsonb_object_agg(c, at_iso)
        into win, win_times from unnest(parent_cols) c;
    end if;
  end if;

  -- 6. Trash: the later action wins, and an edit made after the delete restores
  deleted_time := (times ->> 'deleted_at')::timestamptz;
  if fields ->> 'deleted_at' is not null then
    select max(value::timestamptz) into last_edit from jsonb_each_text(times);
    if last_edit is null or at >= last_edit then
      -- A delete that arrives very late, or from a slow clock, still leaves a week to undo it.
      win := win || jsonb_build_object('deleted_at', greatest(at, p_now - interval '23 days'));
      win_times := win_times || jsonb_build_object('deleted_at', at_iso);
    end if;
  elsif cur ->> 'deleted_at' is not null and at >= deleted_time then
    win := win || '{"deleted_at": null}';
    win_times := win_times || jsonb_build_object('deleted_at', at_iso);
  end if;

  -- 7. Journal text: when it changed in two places from the same starting point, keep both
  if t.table_name = 'journal_entries' and fields ?| array['title', 'body', 'plain_text'] then
    if not fields ?& array['title', 'body', 'plain_text'] then
      perform private.fail('incomplete_text');
    end if;
    mine := jsonb_build_object(
      'title', given -> 'title', 'body', given -> 'body', 'plain_text', given -> 'plain_text');
    theirs := jsonb_build_object(
      'title', cur -> 'title', 'body', cur -> 'body', 'plain_text', cur -> 'plain_text');
    base := p_change ->> 'base';
    text_time := (times ->> 'body')::timestamptz;

    if cur is null or mine = theirs or base is not distinct from (cur ->> 'text_change_id')::uuid then
      -- Written on top of the text we have, so it follows it whatever the clocks say.
      win := win || private.journal_text(mine, this_change);
      win_times := win_times || private.journal_times(greatest(at, text_time));
    else
      if at >= text_time then
        loser := private.journal_text(theirs, (cur ->> 'text_change_id')::uuid);
        loser_time := text_time;
        win := win || private.journal_text(mine, this_change);
        win_times := win_times || private.journal_times(at);
      else
        loser := private.journal_text(mine, this_change);
        loser_time := at;
      end if;
      rev := rev + 1;
      loser := loser || jsonb_build_object('rev', rev, 'updated_at', p_now);

      -- If this edit continues a text that already became an "other version", the same two texts are
      -- still competing: use that copy again instead of making a third entry.
      root := coalesce((cur ->> 'conflict_of')::uuid, row_id);
      select e.id, e.field_times into copy_id, target_row from public.journal_entries e
        where e.user_id = p_user and e.conflict_of = root and e.text_change_id = base
          and e.id <> row_id and e.deleted_at is null and e.purged_at is null
        limit 1;
      if copy_id is not null then
        perform private.write_row(p_user, 'journal_entries', copy_id, true, loser
          || jsonb_build_object('field_times', target_row || private.journal_times(loser_time)));
      else
        -- The id comes from the change, so nothing can make this copy twice.
        copy_id := private.derived_id(p_user || ':journal:' || this_change);
        if private.read_row(p_user, 'journal_entries', copy_id) is null then
          target_row := cur || win;
          perform private.write_row(p_user, 'journal_entries', copy_id, false, loser
            || jsonb_build_object('field_times', private.journal_times(loser_time),
              'conflict_of', root, 'created_at', cur -> 'created_at',
              'day', target_row -> 'day', 'kind', target_row -> 'kind', 'mood', target_row -> 'mood',
              'goal_id', target_row -> 'goal_id', 'deleted_at', target_row -> 'deleted_at'));
        end if;
      end if;
    end if;
  end if;

  -- 8. Save
  if win = '{}' then
    status := case when copy_id is null then 'outdated' else 'applied' end;
    return;
  end if;
  rev := rev + 1;
  win := win || jsonb_build_object('rev', rev, 'field_times', times || win_times,
    'updated_at', greatest(at, (cur ->> 'updated_at')::timestamptz));
  if cur is null then
    win := win || jsonb_build_object('created_at', at);
  end if;
  perform private.write_row(p_user, t.table_name, row_id, cur is not null, win);
  status := 'applied';
end
$$;

create function private.journal_text(words jsonb, change_id uuid) returns jsonb
language sql immutable set search_path = ''
as $$
  select words || jsonb_build_object('text_change_id', change_id)
$$;

create function private.journal_times(t timestamptz) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object('title', private.iso(t), 'body', private.iso(t), 'plain_text', private.iso(t))
$$;

-- What the device learns about a refused change. Never the values: they may be private, and this can
-- end up in a crash report.
create function private.failure(n integer, change jsonb, code text, field text) returns jsonb
language sql immutable set search_path = ''
as $$
  select jsonb_build_object(
    'index', n, 'change_id', left(change ->> 'id', 60), 'table', left(change ->> 'table', 60),
    'row_id', left(change ->> 'row_id', 60), 'code', code, 'field', nullif(field, ''))
$$;


-- Applies a batch: all of it or none.
create function public.apply_changes(changes jsonb) returns jsonb
language plpgsql security definer set search_path = '' set timezone = 'UTC'
as $$
declare
  me uuid := auth.uid();
  now_at timestamptz;
  old_rev bigint;
  new_rev bigint;
  change jsonb;
  n integer := -1;
  r record;
  m jsonb;
  results jsonb[] := '{}';
  waiting jsonb[] := '{}'; -- links to rows not seen yet
  failed jsonb[] := '{}';
  err_state text;
  err_code text;
  err_field text;
  err_constraint text;
  err_table text;
begin
  perform private.ensure_account();
  if jsonb_typeof(changes) is distinct from 'array' then
    raise exception 'bad_batch' using errcode = '22023';
  elsif jsonb_array_length(changes) > 500 or octet_length(changes::text) > 4000000 then
    raise exception 'batch_too_large' using errcode = '22023';
  end if;

  -- One batch at a time per user. The numbers below appear only when this commits.
  select s.rev into old_rev from public.user_sync s where s.user_id = me for update;
  if not found then
    raise exception 'account_gone' using errcode = '28000';
  end if;
  new_rev := old_rev;
  now_at := date_trunc('milliseconds', clock_timestamp()); -- after the wait for the lock

  begin
    set constraints all deferred;
    for change in select value from jsonb_array_elements(changes) with ordinality order by ordinality loop
      n := n + 1;
      begin
        select * into r from private.apply_change(me, change, now_at, new_rev);
        new_rev := r.rev;
        results := results || jsonb_strip_nulls(jsonb_build_object(
          'index', n, 'change_id', change -> 'id', 'status', r.status, 'copy_id', r.copy_id));
        for m in select * from jsonb_array_elements(r.missing) loop
          waiting := waiting || (m || jsonb_build_object('index', n, 'change', change - 'fields'));
        end loop;
      exception when others then
        get stacked diagnostics err_state = returned_sqlstate, err_code = message_text,
          err_field = column_name, err_constraint = constraint_name, err_table = table_name;
        -- Only bad data is the change's own fault. Anything else (a deadlock, a full disk, a bug) fails
        -- the whole call, so the device keeps the batch and tries again.
        if err_state <> 'GW001' and left(err_state, 2) not in ('22', '23') then
          raise;
        end if;
        err_code := case
          when err_state = 'GW001' then err_code
          when err_state = '23505' then 'duplicate'
          when err_state = '23502' or err_constraint like '%\_required' then 'missing_field'
          else 'bad_value'
        end;
        if err_constraint like '%\_check' then
          err_field := substr(left(err_constraint, -6), length(err_table) + 2);
        elsif err_constraint like '%\_required' then
          err_field := substr(left(err_constraint, -9), length(err_table) + 2); -- '' for "<table>_required"
        end if;
        failed := failed || private.failure(n, change, err_code, err_field);
      end;
    end loop;

    foreach m in array waiting loop
      if private.read_row(me, m ->> 'table', (m ->> 'id')::uuid) is null then
        failed := failed
          || private.failure((m ->> 'index')::integer, m -> 'change', 'missing_link', m ->> 'field');
      end if;
    end loop;
    if cardinality(failed) > 0 then
      raise exception using errcode = 'GW002'; -- undoes everything since the inner begin
    end if;

    set constraints all immediate; -- the database's own check of every link
    if new_rev > old_rev then
      update public.user_sync s set rev = new_rev, updated_at = now_at where s.user_id = me;
    end if;
  exception when sqlstate 'GW002' then
    return jsonb_build_object('ok', false, 'rev', old_rev, 'server_time', private.iso(now_at),
      'failed', to_jsonb(failed));
  end;

  return jsonb_build_object('ok', true, 'rev', new_rev, 'server_time', private.iso(now_at),
    'results', to_jsonb(results));
end
$$;


create function private.synced_table_names() returns setof text
language sql stable security definer set search_path = ''
as $$
  select table_name from private.synced_tables order by table_name
$$;

-- The user's rows changed after a number, oldest change first. Runs as the signed-in user, so Row Level
-- Security limits it as well.
create function public.pull_changes(since bigint default 0, max_rows integer default 500) returns jsonb
language plpgsql set search_path = '' set timezone = 'UTC'
as $$
declare
  me uuid := auth.uid();
  per_page integer := least(greatest(coalesce(max_rows, 500), 1), 1000);
  latest bigint;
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
  select s.rev into latest from public.user_sync s where s.user_id = me;
  if latest is null then
    raise exception 'account_gone' using errcode = '28000';
  end if;
  if reached > latest then
    -- The server is behind this device, for example after a backup was restored.
    return jsonb_build_object('rows', '[]'::jsonb, 'rev', 0, 'more', true, 'reset', true,
      'server_time', private.iso(clock_timestamp()));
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
    'server_time', private.iso(clock_timestamp()));
end
$$;
