-- Push: who can do what, and that nothing is lost or sent twice. The plan is in docs/NOTIFICATIONS.md.
begin;
set local search_path = extensions, public;
select * from no_plan();
select tests.new_user('a'), tests.new_user('b');

create function pg_temp.slot(name text) returns jsonb language sql as $$
  select jsonb_build_object('type', 'habit', 'id', tests.id(name), 'day', '2027-01-02', 'time', '06:00')
$$;
-- An item that is due `due` from now
create function pg_temp.item(n int, due interval, slots text default null) returns jsonb language sql as $$
  select jsonb_build_object('id', n, 'at', private.iso(now() + due), 'title', 'Item ' || n, 'body', 'Private words',
    'category', 'reminders', 'slots', coalesce(slots::jsonb, jsonb_build_array(pg_temp.slot('habit ' || n))))
$$;
create function pg_temp.save(phone text, variadic items jsonb[] default '{}') returns void language sql as $$
  select public.save_push_plan(tests.id(phone), 'android', 'token of ' || phone, to_jsonb(items))
$$;
create function pg_temp.device(phone text) returns private.push_devices language sql as $$
  select d from private.push_devices d where device_id = tests.id(phone)
$$;
create function pg_temp.ids(items jsonb) returns text language sql as $$
  select string_agg(i ->> 'id', ' ' order by n) from jsonb_array_elements(items) with ordinality a (i, n)
$$;
-- In a test all calls share one moment, so time passes by moving what is stored.
create function pg_temp.pass(t interval) returns void language sql as $$
  update private.push_devices set leased_until = leased_until - t, next_at = next_at - t,
    items = (select coalesce(jsonb_agg(i || jsonb_build_object('at', private.iso((i ->> 'at')::timestamptz - t))), '[]')
      from jsonb_array_elements(items) i),
    told = (select coalesce(jsonb_agg(i || jsonb_build_object('at', private.iso((i ->> 'at')::timestamptz - t))), '[]')
      from jsonb_array_elements(told) i)
$$;
-- The Worker, with its secret
create temp table kept (secret text);
grant select on kept to public;
create function pg_temp.take(n int default 40) returns jsonb language plpgsql as $$
declare
  jobs jsonb;
begin
  perform tests.become('anon');
  jobs := public.take_pushes((select secret from kept), n);
  perform tests.logout();
  return jobs;
end
$$;
create function pg_temp.report(variadic results jsonb[]) returns void language plpgsql as $$
begin
  perform tests.become('anon');
  perform public.report_pushes((select secret from kept), to_jsonb(results));
  perform tests.logout();
end
$$;
create function pg_temp.all_sent(job jsonb) returns jsonb language sql as $$
  select jsonb_build_object('lease', job -> 'lease', 'shown', job -> 'show', 'cleared', job -> 'clear')
$$;
create function pg_temp.phones(jobs jsonb) returns text language sql as $$
  select string_agg(j ->> 'token' || ': ' || coalesce(pg_temp.ids(j -> 'show'), '') || case
    when j -> 'clear' <> '[]' then 'clear ' || jsonb_array_length(j -> 'clear') else '' end, ', ' order by n)
  from jsonb_array_elements(jobs) with ordinality a (j, n)
$$;


-- The secret. Before there is one, no guess works.
select tests.become('anon');
select throws_ok('select public.take_pushes(null)', '28000', 'not_allowed', 'Without a secret nothing is handed out');
select throws_ok('select public.take_pushes('''')', '28000', 'not_allowed', 'also not for an empty one');
select tests.logout();
insert into kept select private.new_push_secret();
select matches((select secret from kept), '^[0-9a-f]{64}$', 'The secret is 32 random bytes');
select is((select count(*) from private.push_secret where hash = sha256((select secret from kept)::bytea)), 1::bigint,
  'Only its hash is kept');
insert into kept select private.new_push_secret();
select is((select count(distinct secret) from kept), 2::bigint, 'Every secret is another one');
create temp table refused as select unnest(array[null, '', 'x', repeat('0', 64), repeat('x', 100000),
  (select encode(hash, 'hex') from private.push_secret), (select secret from kept limit 1)]) as guess;
grant select on refused to public;
select is((select count(*) from private.push_secret), 1::bigint, 'and the last one replaces the one before');
select tests.become('anon');
select throws_ok(format('select public.take_pushes(%L)', guess), '28000', 'not_allowed', 'A wrong secret takes nothing')
  from refused;
select throws_ok(format('select public.report_pushes(%L, ''"bad"'')', guess), '28000', 'not_allowed',
  'and reports nothing, whatever else is wrong') from refused;
select tests.logout();
delete from kept where ctid = (select min(ctid) from kept);
select is(pg_temp.take(), '[]', 'The right one works, with nothing to send');


-- Who can call what
select tests.become('anon');
select throws_ok('select pg_temp.save(''a'')', '42501', null, 'Not signed in: no saving');
select throws_ok(format('select public.drop_push_plan(%L)', tests.id('phone')), '42501', null, 'no removing');
select throws_ok(format('select public.tell_devices(%L, ''[]'')', tests.id('phone')), '42501', null, 'no telling');
select throws_ok('select private.new_push_secret()', '42501', null, 'and no new secret');
select tests.become('service_role');
select throws_ok('select private.new_push_secret()', '42501', null, 'The secret Supabase key makes no secret either');
select throws_ok('select public.take_pushes(''x'')', '42501', null, 'and takes nothing');
select tests.login('b');
select throws_ok('select private.new_push_secret()', '42501', null, 'Signed in: no new secret');
select throws_ok(format('select public.take_pushes(%L)', secret), '42501', null, 'no taking, even with the secret')
  from kept;
select throws_ok(format('select public.report_pushes(%L, ''[]'')', secret), '42501', null, 'and no reporting') from kept;
select throws_ok('select private.push_item(''{}'')', '42501', null, 'no inner functions');
select tests.become('authenticated');
select throws_ok('select pg_temp.save(''a'')', '28000', 'not_signed_in', 'A login without a user is refused');
select throws_ok(format('select public.drop_push_plan(%L)', tests.id('phone')), '28000', 'not_signed_in', 'everywhere');
select throws_ok(format('select public.tell_devices(%L, ''[]'')', tests.id('phone')), '28000', 'not_signed_in',
  'everywhere');


-- Saving
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(2, '9 days'), pg_temp.item(1, '8 days'));
select tests.logout();
select is(pg_temp.ids((pg_temp.device('phone')).items), '1 2', 'A list is kept, nearest first');
select is((pg_temp.device('phone')).next_at, date_trunc('milliseconds', now() + interval '8 days'), 'with its next moment');
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(3, '10 days'), pg_temp.item(4, '-1 minute'));
select tests.logout();
select is(pg_temp.ids((pg_temp.device('phone')).items), '3', 'A new list replaces it. What has passed is left out');

create function pg_temp.refusal(items jsonb) returns text language plpgsql as $$
begin
  perform public.save_push_plan(tests.id('phone'), 'android', 'token of phone', items);
  return 'ok';
exception when others then
  return sqlerrm;
end
$$;
select tests.login('a');
select is(pg_temp.refusal(jsonb_build_array(pg_temp.item(5, '8 days') || change::jsonb)), 'bad_items', 'Refused: ' || change)
  from unnest(array['{"id": 0}', '{"id": -1}', '{"id": 1.5}', '{"id": 2147483648}', '{"id": "5"}', '{"id": null}',
    '{"at": "tomorrow"}', '{"at": "infinity"}', '{"at": "2027-02-31T06:00:00Z"}', '{"at": 5}', '{"title": ""}',
    '{"title": 5}', '{"body": null}', '{"category": "Has spaces"}', '{"buttons": 5}', '{"slots": []}', '{"slots": {}}',
    '{"slots": [null]}', '{"slots": [{"type": "habit"}]}', '{"slots": [{"type": "habit", "day": "2027-01-02"}]}',
    '{"slots": [{"type": "habit", "id": "x", "day": "2027-01-02", "time": "06:00"}]}',
    '{"slots": [{"type": "habit", "day": "2027-02-31", "time": "06:00"}]}',
    '{"slots": [{"type": "habit", "day": "2027-01-02", "time": "24:00"}]}',
    '{"slots": [{"type": 5, "day": "2027-01-02", "time": "06:00"}]}']) change;
select is(pg_temp.refusal(items::jsonb), 'bad_items', 'Refused as a list: ' || coalesce(items, 'nothing'))
  from unnest(array['{}', '[[]]', '[null]', 'null', null]) items;
select is(pg_temp.refusal(jsonb_build_array(pg_temp.item(5, '8 days'), pg_temp.item(5, '9 days'))), 'bad_items',
  'Refused: the same number twice');
select tests.logout();
select is(pg_temp.ids((pg_temp.device('phone')).items), '3', 'A refused list changes nothing');
update private.push_use set saves = 0;

select tests.login('a');
select is(pg_temp.refusal((select jsonb_agg(pg_temp.item(n, '8 days')) from generate_series(1, 200) n)), 'ok', '200 fit');
select is(pg_temp.refusal((select jsonb_agg(pg_temp.item(n, '8 days')) from generate_series(1, 201) n)), 'too_large',
  '201 do not');
select is(pg_temp.refusal(jsonb_build_array(pg_temp.item(1, '8 days') || jsonb_build_object('body', repeat('x', 200000)))),
  'too_large', 'nor does too much text');
select is(pg_temp.refusal(jsonb_build_array(pg_temp.item(1, '8 days') || jsonb_build_object('title', repeat('t', 300),
  'body', repeat('b', 2000), 'extra', 'x', 'buttons', 'reminder', 'slots', (select jsonb_agg(pg_temp.slot('h' || n)
  || '{"names": ["Private"]}') from generate_series(1, 40) n)))), 'ok', 'Long ones are cut');
select tests.logout();
select is((select array[length(i ->> 'title'), length(i ->> 'body'), jsonb_array_length(i -> 'slots')]
  from jsonb_array_elements((pg_temp.device('phone')).items) i), '{200,1000,30}', 'to 200 and 1000 characters and 30 slots');
select is((select array(select jsonb_object_keys(i) order by 1) || array(select jsonb_object_keys(i -> 'slots' -> 0) order by 1)
  from jsonb_array_elements((pg_temp.device('phone')).items) i),
  '{at,body,buttons,category,id,slots,title,day,id,time,type}', 'and only the fields we know are kept');

select tests.login('a');
select throws_ok(format('select public.save_push_plan(%s, ''[]'')', args), '22023', 'bad_device', 'Refused: ' || left(args, 60))
  from unnest(array['null, ''android'', ''t''', 'gen_random_uuid(), ''windows'', ''t''', 'gen_random_uuid(), null, ''t''',
    'gen_random_uuid(), ''web'', null', 'gen_random_uuid(), ''web'', ''''',
    format('gen_random_uuid(), ''web'', %L', repeat('t', 4097))]) args;
select lives_ok(format('select public.save_push_plan(%L, ''web'', %L, ''[]'')', tests.id('browser'),
  '{"endpoint": "' || repeat('t', 4000) || '"}'), 'A browser''s subscription fits');


-- How often, and how many
select pg_temp.save('phone ' || n) from generate_series(1, 9) n;
select tests.logout();
select is((select count(*) from private.push_devices), 10::bigint, 'An account has at most ten devices');
create temp table away as select min(device_id::text)::uuid as id from private.push_devices;
update private.push_devices set updated_at = now() - interval '1 day' where device_id = (select id from away);
select tests.login('a');
select pg_temp.save('phone 10');
select tests.logout();
select is((select array[count(*), count(*) filter (where device_id = (select id from away))] from private.push_devices),
  '{10,0}', 'and the one that was away the longest makes room');
update private.push_use set saves = 59, tells = 299;
select tests.login('a');
select lives_ok('select pg_temp.save(''phone'')', 'The 60th time in an hour is fine');
select throws_ok('select pg_temp.save(''phone'')', 'PT429', 'too_often', 'The 61st is not');
select lives_ok('select public.tell_devices(null, ''[]'')', 'The 300th time telling is fine');
select throws_ok('select public.tell_devices(null, ''[]'')', 'PT429', 'too_often', 'The 301st is not');
select tests.logout();
update private.push_use set since = since - interval '61 minutes';
select tests.login('a');
select lives_ok('select pg_temp.save(''phone'')', 'An hour later it counts from the start');
select tests.logout();
select is((select array[saves, tells] from private.push_use), '{1,0}', 'for both');
delete from private.push_devices;


-- Two accounts
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '8 days'));
select tests.login('b');
select lives_ok(format('select public.drop_push_plan(%L)', tests.id('phone')), 'B drops the id of A''s phone');
select is(public.tell_devices(null, jsonb_build_array(pg_temp.slot('habit 1'))), 0, 'and has no phone to tell');
select public.save_push_plan(tests.id('phone'), 'android', 'another token', '[]');
select tests.logout();
select is((select array_agg(pg_temp.ids(items) || token || told) from private.push_devices where user_id = tests.id('a')),
  '{"1token of phone[]"}', 'With the same device id, B still reaches nothing of A''s');
select tests.login('b');
select pg_temp.save('phone', pg_temp.item(7, '8 days'));
select tests.logout();
select is((select array_agg(user_id) from private.push_devices), array[tests.id('b')],
  'Someone else signed in on that phone: its token is theirs now, and A''s row is gone');
select tests.login('b');
select public.save_push_plan(tests.id('new id'), 'android', 'token of phone', '[]');
select tests.logout();
select is((select array_agg(device_id) from private.push_devices), array[tests.id('new id')],
  'The same phone under a new id has one row');
select tests.login('b');
select public.drop_push_plan(tests.id('new id'));
select tests.logout();
select is((select count(*) from private.push_devices), 0::bigint, 'Signing out removes the row');


-- Taking and reporting
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '1 minute'), pg_temp.item(2, '2 minutes'), pg_temp.item(3, '1 day'));
select tests.login('b');
select pg_temp.save('other', pg_temp.item(9, '30 seconds'));
select tests.logout();
select is(pg_temp.take(), '[]', 'Nothing is due yet');
select pg_temp.pass('2 minutes');
create temp table jobs as select pg_temp.take() as j;
select is((select pg_temp.phones(j) from jobs), 'token of other: 9, token of phone: 1 2', 'What is due comes, oldest first');
select is((select (j -> 1) - '{lease,show}'::text[] from jobs), jsonb_build_object('user', tests.id('a'), 'platform', 'android',
  'token', 'token of phone', 'clear', '[]'::jsonb), 'with whose it is and where it goes');
select is((select (j #> '{1,show,0}') - '{at}'::text[] from jobs), pg_temp.item(1, '0') - '{at}'::text[], 'as it was saved');
select is(pg_temp.take(), '[]', 'A second Worker at the same time gets nothing');
select pg_temp.pass('119 seconds');
select is(pg_temp.take(), '[]', 'nor within two minutes');
select pg_temp.pass('1 second');
select is(pg_temp.phones(pg_temp.take()), 'token of other: 9, token of phone: 1 2', 'If the first one died, they come again');
select pg_temp.report(pg_temp.all_sent(job)) from jobs, jsonb_array_elements(j) job;
select is(pg_temp.ids((pg_temp.device('phone')).items), '1 2 3', 'The dead one''s late report is not believed');
select is(pg_temp.take(), '[]', 'and ends nobody''s turn');
select pg_temp.pass('4 minutes');
update jobs set j = pg_temp.take();
select pg_temp.report(pg_temp.all_sent(j -> 0), pg_temp.all_sent(j -> 1)) from jobs;
select is(pg_temp.ids((pg_temp.device('phone')).items), '3', 'What was sent is gone, the rest waits');
select is((pg_temp.device('phone')).next_at, (select (i ->> 'at')::timestamptz from
  jsonb_array_elements((pg_temp.device('phone')).items) i), 'for its own moment');
select is((select array_agg(next_at) from private.push_devices where user_id = tests.id('b')), array[null::timestamptz],
  'With nothing left there is no next moment');

-- Some sent, some to try again
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '1 minute'), pg_temp.item(2, '1 minute'));
select tests.logout();
select pg_temp.pass('1 minute');
update jobs set j = pg_temp.take();
select pg_temp.report(jsonb_build_object('lease', j #> '{0,lease}', 'shown', jsonb_build_array(j #> '{0,show,0}'),
  'retry', true)) from jobs;
select is(pg_temp.take(), '[]', 'After a failure it waits');
select pg_temp.pass('2 minutes');
select is(pg_temp.phones(pg_temp.take()), 'token of phone: 2', 'and only the failed one comes again');
select pg_temp.pass('2 minutes');
select is(pg_temp.take(), '[]', 'The wait gets longer each time');
select pg_temp.pass('2 minutes');
select is(pg_temp.phones(pg_temp.take()), 'token of phone: 2', 'Four minutes');
select pg_temp.pass('4 hours');
select is(pg_temp.take(), '[]', 'After four hours it is dropped');
select is((select row(items, next_at, lease)::text from pg_temp.device('phone')), '([],,)', 'and nothing of it is left');

-- A new list while the old one is being sent
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '1 minute'), pg_temp.item(2, '1 minute'), pg_temp.item(3, '1 day'));
select tests.logout();
select pg_temp.pass('1 minute');
update jobs set j = pg_temp.take();
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '0'), pg_temp.item(2, '5 minutes'), pg_temp.item(4, '-10 seconds'));
select tests.logout();
select is(pg_temp.ids((pg_temp.device('phone')).items), '1 2', 'What is still waiting to be sent may stay in the list');
select is(pg_temp.take(), '[]', 'and is not sent twice');
select pg_temp.report(pg_temp.all_sent(j -> 0)) from jobs;
select is(pg_temp.ids((pg_temp.device('phone')).items), '2', 'The report leaves the same number at another moment');

-- Tokens that are no longer good
select pg_temp.pass('5 minutes');
update jobs set j = pg_temp.take();
select tests.login('a');
select public.save_push_plan(tests.id('phone'), 'android', 'new token', '[]');
select tests.logout();
select pg_temp.report(jsonb_build_object('lease', j #> '{0,lease}', 'gone', true)) from jobs;
select is((pg_temp.device('phone')).token, 'new token', 'The old token was refused: the new one stays');
select tests.login('a');
select public.save_push_plan(tests.id('phone'), 'android', 'new token', jsonb_build_array(pg_temp.item(1, '1 minute')));
select tests.logout();
select pg_temp.pass('1 minute');
select pg_temp.report(jsonb_build_object('lease', pg_temp.take() #> '{0,lease}', 'gone', true));
select is((pg_temp.device('phone')).token, null, 'A token that Firebase calls invalid is removed');
select lives_ok('select pg_temp.report(''{"lease": "x"}'', ''5'', ''{}'')', 'A report about nothing does nothing');

-- How many at once
delete from private.push_devices;
select tests.login('a');
select public.save_push_plan(tests.id('phone'), 'android', 'full',
  (select jsonb_agg(pg_temp.item(n, '1 minute')) from generate_series(1, 30) n));
select pg_temp.save('second', pg_temp.item(50, '90 seconds'));
select tests.logout();
select pg_temp.pass('2 minutes');
update jobs set j = pg_temp.take();
select is((select array[jsonb_array_length(j #> '{0,show}'), jsonb_array_length(j #> '{1,show}')] from jobs), '{20,1}',
  'One phone gets at most 20 in a turn, and leaves room for others');
select pg_temp.pass('2 minutes');
select is(jsonb_array_length(pg_temp.take(5) #> '{0,show}'), 5, 'Never more than asked for');
select is(pg_temp.phones(pg_temp.take(1)), 'token of second: 50', 'and what is left goes to the next run');
select is(pg_temp.take(n), '[]', 'Asking for ' || coalesce(n::text, 'nothing') || ' gives nothing')
  from unnest('{0,-1,null}'::int[]) n;
delete from private.push_devices;
insert into private.push_devices (user_id, device_id, platform, token, items, next_at)
  select tests.id('a'), gen_random_uuid(), 'android', 'many ' || n, jsonb_build_array(pg_temp.item(1, '0')), now()
  from generate_series(1, 210) n;
select is(jsonb_array_length(pg_temp.take(100000)), 200, 'At most 200 in one call, whatever is asked');
delete from private.push_devices;

-- Accounts take turns
select tests.new_user('c');
insert into private.push_devices (user_id, device_id, platform, token, items, next_at)
  select tests.id('a'), gen_random_uuid(), 'android', 'loud ' || n, (select jsonb_agg(pg_temp.item(i, '-1 minute'))
    from generate_series(1, 200) i), now() - interval '1 minute' from generate_series(1, 10) n;
insert into private.push_devices (user_id, device_id, platform, token, items, next_at)
  select tests.id(who), tests.id(who || ' phone'), 'android', who, (select jsonb_agg(pg_temp.item(i, ago))
    from generate_series(1, 3) i), now() + ago from (values ('b', interval '-2 seconds'), ('c', '-1 second')) v (who, ago);
create function pg_temp.taken(n int) returns text language sql as $$
  select string_agg(who || ' ' || pushes, ', ' order by who) from (
    select (select name from unnest('{a,b,c}'::text[]) name where tests.id(name)::text = j ->> 'user') as who,
      sum(jsonb_array_length(j -> 'show') + least(jsonb_array_length(j -> 'clear'), 1)) as pushes
    from jsonb_array_elements(pg_temp.take(n)) j group by 1) each
$$;
savepoint turns;
select is(pg_temp.taken(40), 'a 34, b 3, c 3', 'One account with 2,000 waiting: everyone else is served first, and it gets the rest');
rollback to turns;
select is(pg_temp.taken(7), 'a 3, b 2, c 2', 'When not all fits, each gets one in turn, the oldest first');
rollback to turns;
select is(pg_temp.taken(2), 'a 1, b 1', 'also when there are more accounts than places');
delete from private.push_devices;
insert into private.push_devices (user_id, device_id, platform, token, items, told, next_at)
  select tests.id('a'), gen_random_uuid(), 'android', 'own ' || n, (select jsonb_agg(pg_temp.item(i, '0'))
    from generate_series(1, 9) i), jsonb_build_array(jsonb_build_object('at', private.iso(now()), 'slot', pg_temp.slot('x'))),
    now() from generate_series(1, 4) n;
select is(pg_temp.taken(40), 'a 40', 'Nobody else is waiting: all of an account''s devices get everything at once');
delete from private.push_devices;
insert into private.push_devices (user_id, device_id, platform, token, items, next_at) values
  (tests.id('a'), tests.id('off'), 'android', 'off', jsonb_build_array(pg_temp.item(1, '-5 hours'), pg_temp.item(2, '1 day')),
    now() - interval '5 hours');
select is(pg_temp.take(), '[]', 'What is over four hours late is not sent');
select is(pg_temp.ids((pg_temp.device('off')).items), '2', 'and leaves the list');
delete from private.push_devices;

-- Browsers wait until the Worker can send to them
select tests.login('a');
select public.save_push_plan(tests.id('browser'), 'web', '{"endpoint": "x"}', jsonb_build_array(pg_temp.item(1, '1 minute')));
select tests.logout();
select pg_temp.pass('1 minute');
select is(pg_temp.take(), '[]', 'A browser''s are handed out only to a Worker that asks for them');
select is(jsonb_array_length(public.take_pushes(secret, 40, '{android,web}')), 1, 'like this') from kept;
delete from private.push_devices;


-- Done elsewhere
update private.push_use set saves = 0, tells = 0;
select tests.login('b');
select pg_temp.save('other', pg_temp.item(1, '8 days'));
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '8 days'), pg_temp.item(2, '9 days',
  jsonb_build_array(pg_temp.slot('habit 1'), pg_temp.slot('habit 2'))::text), pg_temp.item(3, '10 days'));
select pg_temp.save('second');
select public.save_push_plan(tests.id('browser'), 'web', 'browser', jsonb_build_array(pg_temp.item(1, '8 days')));
select is(public.tell_devices(tests.id('second'), jsonb_build_array(pg_temp.slot('habit 1') || '{"names": ["Private"]}')), 1,
  'One other phone will hear it');
select tests.logout();
select is(pg_temp.phones(pg_temp.take()), 'token of phone: clear 1', 'and does, at once');
select is((select told from private.push_devices where token = 'token of phone') #> '{0,slot}', pg_temp.slot('habit 1'),
  'It holds no names');
select is((select array_agg(token || coalesce(pg_temp.ids(items), '') || jsonb_array_length(told) order by token)
  from private.push_devices), '{browser0,"token of other10","token of phone2 31","token of second0"}',
  'It is not sent later either, on any device of this account. Other accounts and the device itself are left alone');
select is((pg_temp.device('phone')).items #> '{0,slots}', jsonb_build_array(pg_temp.slot('habit 2')),
  'What stands for more keeps what is still open');
select pg_temp.pass('2 minutes');
select tests.login('a');
select public.tell_devices(null, jsonb_build_array(pg_temp.slot('habit 1'), pg_temp.slot('habit 1'),
  jsonb_build_object('type', 'habit', 'id', tests.id('habit 1'))));
select tests.logout();
update jobs set j = (select jsonb_path_query_first(pg_temp.take(), '$[*] ? (@.token == "token of phone")'));
select is((select jsonb_array_length(j -> 'clear') from jobs), 2, 'Said again, it comes once. All days of it is something else');
select tests.login('a');
select public.tell_devices(null, jsonb_build_array(pg_temp.slot('habit 5')));
select tests.logout();
select pg_temp.report(pg_temp.all_sent(j)) from jobs;
select is((select jsonb_agg(t -> 'slot') from jsonb_array_elements((pg_temp.device('phone')).told) t),
  jsonb_build_array(pg_temp.slot('habit 5')), 'What was said meanwhile waits for the next turn');
select tests.login('a');
select public.tell_devices(null, jsonb_build_array(jsonb_build_object('type', 'habit', 'id', tests.id('habit 3'))));
select tests.logout();
select is(pg_temp.ids((pg_temp.device('phone')).items), '2', 'Without a day, every reminder of it goes');
select tests.login('a');
select throws_ok(format('select public.tell_devices(null, %L)', done), '22023', 'bad_items', 'Refused: ' || done)
  from unnest(array['{}', 'null', '["x"]', '[{"type": "habit"}]', '[{"id": "x", "type": "habit"}]', '[{"day": "2027-01-02"}]',
    '[{"type": "habit", "day": null}]']) done;
select throws_ok('select public.tell_devices(null, null)', '22023', 'bad_items', 'Refused: nothing at all');
select throws_ok(format('select public.tell_devices(null, %L)', (select jsonb_agg(pg_temp.slot('x')) from generate_series(1, 101))),
  '22023', 'bad_items', 'Refused: more than 100');
select public.tell_devices(null, (select jsonb_agg(pg_temp.slot(k || ' ' || n)) from generate_series(1, 60) n))
  from unnest('{first,last}'::text[]) k;
select tests.logout();
select is((select jsonb_array_length(told) from pg_temp.device('phone')), 100, 'At most 100 are kept');
select is((pg_temp.device('phone')).told #> '{99,slot}' in (select pg_temp.slot('last ' || n) from generate_series(1, 60) n), true,
  'the newest ones');
select pg_temp.pass('1 hour');
select is((select max(jsonb_array_length(job -> 'clear')) from jsonb_array_elements(pg_temp.take()) job), 25,
  '25 go in one push');
select pg_temp.pass('3 hours');
select is(pg_temp.take(), '[]', 'After four hours there is nothing left to say');
select is((pg_temp.device('phone')).told, '[]', 'and it is forgotten');


-- Deleting the account
select tests.login('a');
select pg_temp.save('phone', pg_temp.item(1, '8 days'));
select isnt((select public.delete_account())::text, 'x', 'A deletes their account');
select throws_ok('select pg_temp.save(''phone'')', '28000', 'account_gone', 'The old login can''t save');
select throws_ok('select public.tell_devices(null, ''[]'')', '28000', 'account_gone', 'or tell');
select tests.logout();
select is((select count(*) from private.push_devices where user_id = tests.id('a')), 0::bigint, 'No list is left');
select is((select count(*) from private.push_use where user_id = tests.id('a')), 0::bigint, 'and no count');
select is((select count(*) from private.push_devices), 1::bigint, 'B''s phone stays');

select * from finish();
rollback;
