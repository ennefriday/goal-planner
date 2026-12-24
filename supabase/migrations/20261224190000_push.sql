-- Push: what the server sends when the app can't show a reminder itself. The plan is in docs/NOTIFICATIONS.md.
--
-- The app decides what is sent and when. Here it is only kept until it is due, and handed to the Worker.
--
-- Safety notes for reviewers
--   * Nothing here is synced or readable through the API, not even by the owner of the rows.
--   * save_push_plan, drop_push_plan and tell_devices only ever act for auth.uid().
--   * take_pushes and report_pushes can be called by anyone, and do nothing without the Worker's secret. Of that
--     secret only a hash is kept.

-- One row per device that push can reach.
create table private.push_devices (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_id uuid not null, -- made on the device
  platform text not null check (platform in ('android', 'web')),
  token text not null check (char_length(token) between 1 and 4096),
  -- [{"id", "at", "title", "body", "category", "buttons", "slots": [{"type", "id", "day", "time"}]}]
  items jsonb not null default '[]',
  -- What was done on another device: [{"at", "slot": {"type", "id", "day", "time"}}], newest last
  told jsonb not null default '[]',
  next_at timestamptz, -- when there is something to send. Empty: nothing
  -- While the Worker is sending, nobody else gets the same. Without a report it ends by itself.
  lease uuid unique,
  leased_until timestamptz,
  tries smallint not null default 0, -- since the last report that all went well
  updated_at timestamptz not null default now(), -- when the device was last heard of
  primary key (user_id, device_id)
);
-- A token reaches one phone, so it belongs to one account. Hashed, because it can be too long for an index.
create unique index push_devices_token on private.push_devices (md5(token));
create index push_devices_due on private.push_devices (next_at) where next_at is not null;
alter table private.push_devices enable row level security;

-- How often an account called, in the hour that began at `since`.
create table private.push_use (
  user_id uuid primary key references auth.users (id) on delete cascade,
  since timestamptz not null default now(),
  saves integer not null default 0,
  tells integer not null default 0
);
alter table private.push_use enable row level security;

create table private.push_secret (
  only_one boolean primary key default true check (only_one),
  hash bytea not null check (octet_length(hash) = 32),
  made_at timestamptz not null default now()
);
alter table private.push_secret enable row level security;


-- For the owner, in Supabase's SQL editor: select private.new_push_secret();
-- Shows the Worker's secret this one time. The one before it stops working at once.
create function private.new_push_secret() returns text
language plpgsql volatile set search_path = ''
as $$
declare
  -- Three random uuids hold 366 random bits. The hash makes 32 even bytes of them.
  secret text := encode(sha256(uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid())
    || uuid_send(gen_random_uuid())), 'hex');
begin
  insert into private.push_secret (hash) values (sha256(convert_to(secret, 'UTF8')))
  on conflict (only_one) do update set hash = excluded.hash, made_at = now();
  return secret;
end
$$;

-- Hashes are compared, not secrets: how long that takes says nothing useful about the secret. A wrong secret, none
-- at all, and a server that has none yet get the same answer.
create function private.check_push_secret(secret text) returns void
language plpgsql set search_path = ''
as $$
declare
  given bytea := sha256(convert_to(coalesce(secret, ''), 'UTF8'));
  wanted bytea;
begin
  select hash into wanted from private.push_secret;
  if given is distinct from wanted then
    raise exception 'not_allowed' using errcode = '28000';
  end if;
end
$$;


-- A slot with only the fields we know, or null when it is badly made. A planned one says exactly when. For something
-- done, a field that is left out stands for all: {"type", "id"} is every reminder of that habit.
create function private.push_slot(v jsonb, planned boolean) returns jsonb
language plpgsql stable set search_path = ''
as $$
begin
  if jsonb_typeof(v) is distinct from 'object'
    or jsonb_typeof(v -> 'type') is distinct from 'string' or v ->> 'type' !~ '^[a-z][a-z0-9_-]{0,29}$'
    or (v ? 'id' and (jsonb_typeof(v -> 'id') <> 'string' or not private.is_kind(v -> 'id', 'uuid')))
    or (v ? 'day' and (jsonb_typeof(v -> 'day') <> 'string' or not private.is_kind(v -> 'day', 'day')))
    or (v ? 'time' and (jsonb_typeof(v -> 'time') <> 'string' or v ->> 'time' !~ '^([01]\d|2[0-3]):[0-5]\d$'))
    or (planned and not v ?& '{day,time}') or not v ?| '{id,day}'
  then
    return null;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('type', v ->> 'type', 'id', lower(v ->> 'id'),
    'day', (v ->> 'day')::date, 'time', v ->> 'time'));
exception when data_exception then
  return null; -- 31 February
end
$$;

-- The same for one planned notification. Long texts are cut and not refused: one long name must not cost the user
-- the whole list.
create function private.push_item(v jsonb) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  slots jsonb;
begin
  if jsonb_typeof(v) is distinct from 'object'
    or jsonb_typeof(v -> 'id') is distinct from 'number' or v ->> 'id' !~ '^[1-9]\d{0,9}$'
    or (v ->> 'id')::bigint > 2147483647
    or jsonb_typeof(v -> 'at') is distinct from 'string' or not private.is_kind(v -> 'at', 'at')
    or jsonb_typeof(v -> 'title') is distinct from 'string' or v ->> 'title' = ''
    or jsonb_typeof(v -> 'body') is distinct from 'string'
    or jsonb_typeof(v -> 'category') is distinct from 'string' or v ->> 'category' !~ '^[a-z][a-z0-9_-]{0,39}$'
    or (v ? 'buttons' and (jsonb_typeof(v -> 'buttons') <> 'string'
      or v ->> 'buttons' !~ '^[a-z][a-z0-9_-]{0,39}$'))
    or jsonb_typeof(v -> 'slots') is distinct from 'array'
  then
    return null;
  end if;
  select jsonb_agg(private.push_slot(value, true) order by n) into slots
    from jsonb_array_elements(v -> 'slots') with ordinality s (value, n) where n <= 30;
  if slots is null or slots @> 'null' then
    return null;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('id', (v ->> 'id')::integer,
    'at', private.iso((v ->> 'at')::timestamptz), 'title', left(v ->> 'title', 200),
    'body', left(v ->> 'body', 1000), 'category', v ->> 'category', 'buttons', v ->> 'buttons', 'slots', slots));
exception when data_exception then
  return null;
end
$$;

-- When the row has something to send: now for what was done elsewhere, else at its first item.
create function private.next_push(platform text, items jsonb, told jsonb) returns timestamptz
language sql stable set search_path = ''
as $$
  select least(
    (select min((i ->> 'at')::timestamptz) from jsonb_array_elements(items) i),
    -- A browser must show something for every push it gets, so it is not told.
    case when platform = 'android' then (select min((t ->> 'at')::timestamptz) from jsonb_array_elements(told) t) end)
$$;

-- Who is calling, if they may call again. A device saves at most once an hour, and tells after a sync.
create function private.push_user(kind text) returns uuid
language plpgsql set search_path = ''
as $$
declare
  me uuid := auth.uid();
  used private.push_use;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  begin
    insert into private.push_use as u (user_id, saves, tells)
    values (me, (kind = 'save')::integer, (kind = 'tell')::integer)
    on conflict (user_id) do update set
      since = case when u.since > now() - interval '1 hour' then u.since else now() end,
      saves = excluded.saves + case when u.since > now() - interval '1 hour' then u.saves else 0 end,
      tells = excluded.tells + case when u.since > now() - interval '1 hour' then u.tells else 0 end
    returning * into used;
  exception when foreign_key_violation then
    raise exception 'account_gone' using errcode = '28000';
  end;
  if used.saves > 60 or used.tells > 300 then
    raise exception 'too_often' using errcode = 'PT429'; -- the API answers 429
  end if;
  return me;
end
$$;


-- Replaces this device's list. An empty one keeps the device, so that it still hears what was done elsewhere.
create function public.save_push_plan(device uuid, platform text, token text, items jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.push_user('save');
  before private.push_devices;
  plan jsonb;
begin
  if device is null or platform is null or platform not in ('android', 'web')
    or token is null or char_length(token) not between 1 and 4096
  then
    raise exception 'bad_device' using errcode = '22023';
  elsif jsonb_typeof(items) is distinct from 'array' then
    raise exception 'bad_items' using errcode = '22023';
  elsif jsonb_array_length(items) > 200 or octet_length(items::text) > 100000 then
    raise exception 'too_large' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(private.push_item(value)), '[]') into plan from jsonb_array_elements(items);
  if plan @> 'null' or (select count(distinct i -> 'id') from jsonb_array_elements(plan) i) < jsonb_array_length(plan)
  then
    raise exception 'bad_items' using errcode = '22023';
  end if;

  -- One at a time for a token. Rows are always locked in the same order, so that two calls never block each other.
  perform pg_advisory_xact_lock(hashtextextended('push token ' || token, 0));
  perform from private.push_devices d where d.user_id = me or md5(d.token) = md5(save_push_plan.token)
    order by d.user_id, d.device_id for update;
  select * into before from private.push_devices d where d.user_id = me and d.device_id = device;

  -- A moment that has passed stays only while it was still waiting to be sent. Else it was sent, or it is a wrong clock.
  select coalesce(jsonb_agg(i order by i ->> 'at'), '[]') into plan from jsonb_array_elements(plan) i
    where (i ->> 'at')::timestamptz > now()
      or before.items @> jsonb_build_array(jsonb_build_object('id', i -> 'id', 'at', i -> 'at'));

  -- Someone else signed in on this phone, or this phone made itself a new id.
  delete from private.push_devices d
    where md5(d.token) = md5(save_push_plan.token) and (d.user_id, d.device_id) <> (me, device);

  insert into private.push_devices as d (user_id, device_id, platform, token, items, next_at)
  values (me, device, save_push_plan.platform, save_push_plan.token, plan,
    private.next_push(save_push_plan.platform, plan, coalesce(before.told, '[]')))
  on conflict (user_id, device_id) do update set
    platform = excluded.platform, token = excluded.token, items = excluded.items, next_at = excluded.next_at,
    updated_at = now(),
    -- What is being sent goes to the old token. A report about that one must not touch the new one.
    lease = case when d.token = excluded.token then d.lease end,
    leased_until = case when d.token = excluded.token then d.leased_until end,
    tries = case when d.token = excluded.token then d.tries else 0 end;

  delete from private.push_devices d where d.user_id = me and d.device_id in (
    select o.device_id from private.push_devices o where o.user_id = me and o.device_id <> device
    order by o.updated_at desc, o.device_id offset 9);
end
$$;

-- For signing out, and for switching everything off.
create function public.drop_push_plan(device uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  delete from private.push_devices d where d.user_id = auth.uid() and d.device_id = device;
end
$$;

-- Something was done on this device, which needs no push itself: a Windows computer can tell too. The user's phones
-- hear it within about a minute, and it is no longer sent to any device. Returns how many phones will hear it.
create function public.tell_devices(device uuid, done jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.push_user('tell');
  finished jsonb;
  d private.push_devices;
  phones integer := 0;
begin
  if jsonb_typeof(done) is distinct from 'array' or jsonb_array_length(done) > 100 then
    raise exception 'bad_items' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(distinct private.push_slot(value, false)), '[]') into finished
    from jsonb_array_elements(done);
  if finished @> 'null' then
    raise exception 'bad_items' using errcode = '22023';
  elsif finished = '[]' then
    return 0;
  end if;

  for d in
    select * from private.push_devices p
    where p.user_id = me and p.device_id is distinct from device order by p.device_id for update
  loop
    -- An item goes when nothing in it is left to do.
    select coalesce(jsonb_agg(i || jsonb_build_object('slots', rest.slots) order by n), '[]') into d.items
    from jsonb_array_elements(d.items) with ordinality a (i, n)
    cross join lateral (
      select jsonb_agg(s order by m) as slots from jsonb_array_elements(i -> 'slots') with ordinality b (s, m)
      where not exists (select from jsonb_array_elements(finished) one where s @> one)
    ) rest
    where rest.slots is not null;

    if d.platform = 'android' then
      phones := phones + 1;
      -- The newest 100. What was said before is not said twice.
      select coalesce(jsonb_agg(t order by n), '[]') into d.told from (
        select t, n from (
          select t, n from jsonb_array_elements(d.told) with ordinality a (t, n)
            where t -> 'slot' not in (select jsonb_array_elements(finished))
          union all
          select jsonb_build_object('at', private.iso(now()), 'slot', one), 1000 + n
            from jsonb_array_elements(finished) with ordinality b (one, n)
        ) every order by n desc limit 100) newest;
    end if;
    update private.push_devices p set items = d.items, told = d.told,
      next_at = private.next_push(d.platform, d.items, d.told)
      where p.user_id = me and p.device_id = d.device_id;
  end loop;
  return phones;
end
$$;


-- For the Worker, every minute. Hands out what is due, oldest first, at most `max_pushes`:
--   [{"lease", "user", "platform", "token", "show": [item, ...], "clear": [slot, ...]}]
-- Each item is one push, and so is all of `clear`. Until it is reported, or two minutes have passed, nobody gets the same
-- again. After failures it takes longer: 4, 8 and then 16 minutes.
create function public.take_pushes(secret text, max_pushes integer default 40, platforms text[] default '{android}')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  room integer := least(max_pushes, 200);
  oldest timestamptz := now() - interval '4 hours';
  d private.push_devices;
  show jsonb;
  clear jsonb;
  jobs jsonb := '[]';
begin
  perform private.check_push_secret(secret);
  if room is null or room < 1 then
    return jobs;
  end if;
  for d in
    select * from private.push_devices p
    where p.next_at <= now() and (p.leased_until is null or p.leased_until <= now()) and p.platform = any (platforms)
    order by p.next_at limit room for update skip locked
  loop
    exit when room = 0;
    select coalesce(jsonb_agg(i order by i ->> 'at'), '[]') into d.items
      from jsonb_array_elements(d.items) i where (i ->> 'at')::timestamptz > oldest;
    select coalesce(jsonb_agg(t order by n), '[]') into d.told
      from jsonb_array_elements(d.told) with ordinality a (t, n) where (t ->> 'at')::timestamptz > oldest;

    -- No single device takes a whole turn, and 25 slots fit in one push.
    select coalesce(jsonb_agg(i order by n), '[]') into show from jsonb_array_elements(d.items) with ordinality a (i, n)
      where (i ->> 'at')::timestamptz <= now() and n <= least(room, 20);
    room := room - jsonb_array_length(show);
    clear := '[]';
    if d.platform = 'android' and room > 0 then
      select coalesce(jsonb_agg(t -> 'slot' order by n), '[]') into clear
        from jsonb_array_elements(d.told) with ordinality a (t, n) where n <= 25;
      room := room - least(jsonb_array_length(clear), 1);
    end if;

    if show = '[]' and clear = '[]' then
      d.lease := null; -- all of it was too old
      d.leased_until := null;
    else
      d.lease := gen_random_uuid();
      d.leased_until := now() + interval '2 minutes' * 2 ^ least(d.tries, 3);
      d.tries := least(d.tries + 1, 100);
      jobs := jobs || jsonb_build_object('lease', d.lease, 'user', d.user_id, 'platform', d.platform,
        'token', d.token, 'show', show, 'clear', clear);
    end if;
    update private.push_devices p set items = d.items, told = d.told, lease = d.lease, leased_until = d.leased_until,
      tries = d.tries, next_at = private.next_push(d.platform, d.items, d.told)
      where p.user_id = d.user_id and p.device_id = d.device_id;
  end loop;
  return jobs;
end
$$;

-- What came of it, one entry for each lease:
--   {"lease", "shown": [{"id", "at"}], "cleared": [slot, ...], "gone": true, "retry": true}
-- `shown` and `cleared` are finished with. `gone`: this token reaches nobody any more. `retry`: the rest is tried again
-- when the lease ends.
create function public.report_pushes(secret text, results jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  r jsonb;
  d private.push_devices;
begin
  perform private.check_push_secret(secret);
  if jsonb_typeof(results) is distinct from 'array' or jsonb_array_length(results) > 200 then
    raise exception 'bad_results' using errcode = '22023';
  end if;
  perform from private.push_devices p
    where p.lease::text in (select value ->> 'lease' from jsonb_array_elements(results))
    order by p.user_id, p.device_id for update;

  for r in select value from jsonb_array_elements(results) loop
    select * into d from private.push_devices p where p.lease::text = r ->> 'lease';
    continue when not found; -- signed out, a new token, or handed out again since
    if r -> 'gone' = 'true' then
      delete from private.push_devices p where p.lease = d.lease;
      continue;
    end if;
    select coalesce(jsonb_agg(i order by n), '[]') into d.items
      from jsonb_array_elements(d.items) with ordinality a (i, n)
      where not coalesce(r -> 'shown', '[]') @> jsonb_build_array(jsonb_build_object('id', i -> 'id', 'at', i -> 'at'));
    select coalesce(jsonb_agg(t order by n), '[]') into d.told
      from jsonb_array_elements(d.told) with ordinality a (t, n)
      where t -> 'slot' not in (select jsonb_array_elements(coalesce(r -> 'cleared', '[]')));
    if r -> 'retry' is distinct from 'true' then
      d.leased_until := null;
      d.tries := 0;
    end if;
    update private.push_devices p set items = d.items, told = d.told, leased_until = d.leased_until, tries = d.tries,
      lease = case when d.leased_until is not null then d.lease end,
      next_at = private.next_push(d.platform, d.items, d.told)
      where p.user_id = d.user_id and p.device_id = d.device_id;
  end loop;
end
$$;


-- Who may call what. Nobody else can call anything here.
revoke all on private.push_devices, private.push_use, private.push_secret
  from public, anon, authenticated, service_role;
revoke all on function private.new_push_secret(), private.check_push_secret(text), private.push_slot(jsonb, boolean),
  private.push_item(jsonb), private.next_push(text, jsonb, jsonb), private.push_user(text),
  public.save_push_plan(uuid, text, text, jsonb), public.drop_push_plan(uuid), public.tell_devices(uuid, jsonb),
  public.take_pushes(text, integer, text[]), public.report_pushes(text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.save_push_plan(uuid, text, text, jsonb) to authenticated;
grant execute on function public.drop_push_plan(uuid) to authenticated;
grant execute on function public.tell_devices(uuid, jsonb) to authenticated;
grant execute on function public.take_pushes(text, integer, text[]) to anon;
grant execute on function public.report_pushes(text, jsonb) to anon;
