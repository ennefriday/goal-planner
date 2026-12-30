-- Push: accounts take turns, so nobody can hold up everybody else's reminders.
--
-- Before, the oldest went first, whoever they belonged to. One account can have 10 devices with 200 reminders each, all for
-- the same minute, and the Worker sends 40 in a minute.
--
-- Now every account gets one push, then every account a second one, until the turn is full. Whoever is alone still gets
-- the whole turn. Nothing else changes: the same arguments, the same answer, and the same rights.

create or replace function public.take_pushes(secret text, max_pushes integer default 40, platforms text[] default '{android}')
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  room integer := least(max_pushes, 200);
  -- The moments in a list are all written this way, so as text they compare as they do in time.
  oldest text := private.iso(now() - interval '4 hours');
  latest text := private.iso(now());
  next record;
  d private.push_devices;
  show jsonb;
  clear jsonb;
  jobs jsonb := '[]';
begin
  perform private.check_push_secret(secret);
  if room is null or room < 1 then
    return jobs;
  end if;
  -- One Worker after the other, so that the second shares out only what the first left.
  perform pg_advisory_xact_lock(hashtextextended('take_pushes', 0));
  for next in
    with due as (
      select p.user_id, p.device_id, p.next_at, min(p.next_at) over (partition by p.user_id) as since
      from private.push_devices p
      where p.next_at <= now() and (p.leased_until is null or p.leased_until <= now()) and p.platform = any (platforms)
    ), accounts as (
      select *, dense_rank() over (order by since, user_id) as place from due
    ), pushes as (
      -- `at` is empty for a device whose list is only too old. It is chosen too, to be tidied up.
      select a.user_id, a.device_id, a.next_at, one.at,
        row_number() over (partition by a.user_id order by one.at nulls first, a.device_id, one.n) as turn
      from accounts a
      join private.push_devices p using (user_id, device_id)
      left join lateral (
        -- No single device takes a whole turn.
        (select i ->> 'at' as at, n from jsonb_array_elements(p.items) with ordinality e (i, n)
          where i ->> 'at' > oldest and i ->> 'at' <= latest order by n limit 20)
        union all
        select min(t ->> 'at'), 0 from jsonb_array_elements(p.told) t
          where p.platform = 'android' and t ->> 'at' > oldest having count(*) > 0
      ) one on true
      -- More accounts than pushes: the others wait for the next turn anyway.
      where a.place <= room
    ), chosen as (
      select * from pushes order by turn, at nulls first, user_id limit room
    )
    select user_id, device_id, next_at, count(at) as pushes from chosen
      group by user_id, device_id, next_at order by next_at, user_id, device_id
  loop
    -- One that is being saved at this moment comes in the next turn.
    select * into d from private.push_devices p
      where p.user_id = next.user_id and p.device_id = next.device_id and p.next_at <= now()
      for update skip locked;
    continue when not found;
    -- A list is kept nearest first. Usually nothing in it is too old, and going through all of it takes time.
    if d.items #>> '{0,at}' <= oldest then
      select coalesce(jsonb_agg(i order by n), '[]') into d.items
        from jsonb_array_elements(d.items) with ordinality a (i, n) where i ->> 'at' > oldest;
    end if;
    select coalesce(jsonb_agg(t order by n), '[]') into d.told
      from jsonb_array_elements(d.told) with ordinality a (t, n) where t ->> 'at' > oldest;

    select coalesce(jsonb_agg(i order by n), '[]') into show from jsonb_array_elements(d.items) with ordinality a (i, n)
      where i ->> 'at' <= latest and n <= least(next.pushes, 20);
    clear := '[]';
    if d.platform = 'android' and next.pushes > jsonb_array_length(show) then
      -- 25 slots fit in one push
      select coalesce(jsonb_agg(t -> 'slot' order by n), '[]') into clear
        from jsonb_array_elements(d.told) with ordinality a (t, n) where n <= 25;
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
