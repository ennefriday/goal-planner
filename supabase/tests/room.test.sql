-- The limit for each account, and that the count behind it is right whatever happens to the rows.
begin;
set local search_path = extensions, public;
select * from no_plan();
select tests.new_user('a'), tests.new_user('b');

create function pg_temp.used(who text default 'a') returns bigint language sql security definer as $$
  select coalesce(max(bytes), 0) + private.pending_use(tests.id(who)) from private.account_use where user_id = tests.id(who)
$$;
create function pg_temp.counted(who text default 'a') returns bigint language sql security definer
set search_path = '' as $$ select private.count_account(tests.id(who)) $$;
-- How much still fits.
create function pg_temp.leave(room bigint, who text default 'a') returns void language sql security definer as $$
  update private.account_use set max_bytes = pg_temp.used(who) + room where user_id = tests.id(who)
$$;
create function pg_temp.exact(name text) returns text language sql as $$
  select is(pg_temp.used(), pg_temp.counted(), name)
$$;
create function pg_temp.words(n int) returns text language sql as $$ select repeat('word ', n / 5) $$;

-- Counting
select tests.login('a');
select public.pull_changes();
select pg_temp.exact('Counted from the first rows, which the server makes');
select cmp_ok(pg_temp.used(), '>', 2000::bigint, 'and they count as something');
select tests.push(value) from jsonb_array_elements(tests.all_samples('a'));
select pg_temp.exact('One row of every table');
select tests.push(tests.change('tasks', 'mine', jsonb_build_object('title', 'Mine', 'notes', pg_temp.words(1000))));
create temp table seen as select pg_temp.used() as bytes;
grant all on seen to public;
select tests.push(tests.change('tasks', 'mine', jsonb_build_object('notes', pg_temp.words(6000))));
select is(pg_temp.used() - (select bytes from seen), 5140::bigint, 'A longer note counts what was added, and the change itself');
select tests.push(tests.change('tasks', 'mine', '{"notes": null}'));
select cmp_ok(pg_temp.used(), '<', (select bytes from seen) - 700, 'A shorter one gives room back');
select tests.push(tests.change('journal_entries', 'j', '{"day": "2026-12-20", "title": null, "body": {}, "plain_text": "Phone"}', '2 hours'));
select tests.push(tests.change('journal_entries', 'j', '{"title": null, "body": {}, "plain_text": "Laptop"}', '1 hour'));
select is((select count(*) from journal_entries where conflict_of = tests.id('j')), 1::bigint, 'There is another version');
select pg_temp.exact('Edits, and a journal entry in two versions');
select is(tests.push(tests.change('tasks', 'bad', '{"title": "Bad", "priority": 99}')) ->> 'ok', 'false', 'A bad change');
select pg_temp.exact('counts as nothing');
update seen set bytes = pg_temp.used();
select tests.push(tests.change('tags', 'again', '{"name": "again"}', change => 'again'));
select cmp_ok(pg_temp.used(), '>', (select bytes from seen), 'A new tag');
update seen set bytes = pg_temp.used();
select tests.push(tests.change('tags', 'again', '{"name": "again"}', change => 'again'));
select is(pg_temp.used(), (select bytes from seen), 'Sent twice, it counts once');

-- Purging, with everything it moves and empties
select tests.push(tests.change(table_name, '', '{"deleted_at": "2026-12-23T00:00:00Z"}')
  || jsonb_build_object('row_id', tests.sample_id(table_name, 'a')))
  from unnest('{goals,milestones,tasks,journal_entries,tags}'::text[]) table_name;
select pg_temp.exact('Things in the trash');
update seen set bytes = pg_temp.used();
select lives_ok('select public.empty_trash()', 'The user empties the trash');
select isnt((select purged_at from goals where id = tests.sample_id('goals', 'a')), null, 'What was in it is gone for good');
select is((select title from goals where id = tests.sample_id('goals', 'a')), null, 'with its words');
select is((select name from habits where id = tests.sample_id('habits', 'a')), 'Habit', 'and what belonged to it lives on');
select is((select count(*) from goals where rev > (select rev from user_sync)), 0::bigint, 'No device can miss it');
select pg_temp.exact('It is still counted right');
select cmp_ok(pg_temp.used(), '<', (select bytes from seen), 'and there is more room');
select tests.push(tests.change('categories', 'area', '{"name": "Art", "icon": "brush", "color": "career"}'),
  tests.change('categories', 'area', '{"deleted_at": "2026-12-23T00:00:00Z"}'));
select public.empty_trash();
select is((tests.row('categories', 'area')) ->> 'name', 'Art', 'A deleted life area keeps its colour, as always');

-- A full account
select tests.push(tests.change('tasks', 'long', jsonb_build_object('title', 'Long', 'notes', pg_temp.words(9000))),
  tests.change('tasks', 'open', '{"title": "Open"}'), tests.change('tasks', 'other', '{"title": "Other"}'));
select pg_temp.leave(-1);
select is(tests.push_code(tests.change('tasks', 'new', '{"title": "New"}')), 'account_full', 'Full: nothing new');
select is(tests.push_code(tests.change('tasks', 'open', jsonb_build_object('notes', pg_temp.words(500)))), 'account_full',
  'nor longer words');
select is(tests.push(
    tests.change('tasks', 'open', '{"title": "Opened"}', change => 'fine'),
    tests.change('tasks', 'new', '{"title": "New"}', change => 'too much'),
    tests.change('tasks', 'long', '{"deleted_at": "2026-12-23T00:00:00Z"}', change => 'fine too')) -> 'failed',
  jsonb_build_array(jsonb_build_object('index', 1, 'change_id', tests.id('change too much'), 'table', 'tasks',
    'row_id', tests.id('new'), 'code', 'account_full', 'field', null)),
  'Only the change that is too much is named, so the rest can be sent again');
select is(tests.row('tasks', 'open') ->> 'title', 'Open', 'As with every refusal, nothing of the batch was saved');
select is(tests.push_code(tests.change('tasks', 'open', '{"title": "Opened"}'),
  tests.change('tasks', 'open', '{"status": "done", "completed_at": "2026-12-23T10:00:00Z", "completed_day": "2026-12-23"}')),
  'ok', 'Full: a new name, and finishing a task');
select is(tests.push_code(tests.change('tasks', 'long', jsonb_build_object('notes', pg_temp.words(8000)))), 'ok', 'Full: shortening');
select is(tests.push_code(tests.change('tasks', 'long', '{"deleted_at": "2026-12-23T00:00:00Z"}')), 'ok', 'Full: deleting');
select is(tests.push_code(tests.change('tasks', 'long', '{"deleted_at": null}')), 'ok', 'Full: bringing it back');
select is(tests.push_code(tests.change('tasks', 'long', '{"deleted_at": "2026-12-23T00:00:00Z"}')), 'ok', 'Full: deleting it again');
select is(tests.push_code(tests.change('tasks', 'new', '{"title": "New"}')), 'account_full', 'In the trash it still takes room');
select lives_ok('select public.empty_trash()', 'Full: emptying the trash');
select is(tests.push_code(tests.change('tasks', 'new', '{"title": "New"}')), 'ok', 'and then the new task fits');
select pg_temp.exact('After all of that the count is right');
select is(pg_temp.used('b'), 0::bigint, 'and B had no part in it');

-- With a changed app
select pg_temp.leave(-1);
create function pg_temp.empties(n int) returns jsonb language sql as $$
  select jsonb_object_agg('key ' || i, null) from generate_series(1, n) i
$$;
select is(tests.push_code(tests.change('journal_entries', 'j', jsonb_build_object('title', null, 'plain_text', '',
  'body', pg_temp.empties(500)))), 'account_full', 'Empty values with long names count');
select is(tests.push_code(tests.change('devices', 'ghost', '{"platform": "android", "deleted_at": "2026-12-23T00:00:00Z"}')), 'account_full',
  'A row that is born in the trash counts');
select is(tests.push_code(tests.change('tasks', 'open', jsonb_build_object('deleted_at', '2026-12-23T00:00:00Z',
  'notes', pg_temp.words(500)))), 'account_full', 'Deleting is no way in for other fields');
select is(tests.push_code(tests.change('checklist_items', 'marker', jsonb_build_object('task_id', tests.id('long'), 'title', 'x'))),
  'account_full', 'Markers of things that are gone count');
select tests.logout();
select pg_temp.leave(-2000001);
select tests.login('a');
select is(tests.push_code(tests.change('tasks', 'open', '{"title": "Opened!"}')), 'account_full',
  'Two million bytes further even small changes stop, so sending them for ever leads nowhere');
select is(tests.push_code(tests.change('tasks', 'open', '{"title": "Other"}')), 'account_full', 'also those that add nothing');
select is(tests.push_code(tests.change('tasks', 'open', '{"deleted_at": "2026-12-23T00:00:00Z"}')), 'ok', 'Deleting always works');
select is(tests.push_code(tests.change('tasks', 'open', '{"deleted_at": "2026-12-23T00:00:01Z"}')), 'account_full', 'but once, not for ever');
select is(tests.push_code(tests.change('tasks', 'open', '{"deleted_at": null}')), 'account_full', 'and there is no way back until there is room');
select is(tests.push_code(tests.change('tasks', 'other', jsonb_build_object('deleted_at', '2026-12-23T00:00:00Z', 'notes', 'x'))), 'account_full',
  'nor anything else along with it');
select is(tests.push_code(tests.change('tasks', 'never ' || i, '{"deleted_at": "2026-12-23T00:00:00Z"}') || '{"again": true}'), 'account_full',
  'What is sent again after a restore is no way around it: a marker of something this server never had') from generate_series(1, 2) i;
select is(tests.push_code(tests.change('journal_entries', 'j', '{"title": null, "body": {}, "plain_text": "x"}', '9 hours')
  || jsonb_build_object('again', true, 'text_id', gen_random_uuid(), 'line', null)), 'account_full', 'nor a text that comes too late');
select lives_ok('select public.empty_trash()', 'The trash can still be emptied');
select throws_ok('update private.account_use set max_bytes = 1e12', '42501', null, 'The limit is out of reach');
select throws_ok(format('insert into public.tags (user_id, id, name, rev) values (%L, %L, ''x'', 999)', tests.id('a'), tests.id('direct')),
  '42501', null, 'and so are the tables');

-- What the app asks
set constraints all immediate; -- as at the end of a call
set constraints all deferred;
select is((select array_agg(k order by k) from jsonb_object_keys(public.account_room()) k), '{limit,used}', 'account_room says two numbers');
select is((public.account_room() ->> 'used')::bigint, pg_temp.used(), 'the user''s own');
select tests.login('b');
select is(public.account_room() ->> 'limit', '25000000', '25 MB for everyone');
select is((public.account_room() ->> 'used')::bigint, 0::bigint, 'Someone who never synced has used nothing');
select tests.logout();

-- Putting the count right
select tests.login('b');
select public.pull_changes();
select tests.logout();
set constraints all immediate; -- as at the end of the call
set constraints all deferred;
select is(private.recount_accounts(), 0, 'Counted lately: nothing to do');
update private.account_use set bytes = 5, counted_at = now() - interval '25 hours' where user_id = tests.id('b');
select is(private.recount_accounts(), 1, 'A day later it is counted again');
select is(pg_temp.used('b'), pg_temp.counted('b'), 'and right');
select is(private.recount_accounts(), 0, 'once');

-- A new table can't be forgotten
select is_empty(
  $$ select t.table_name, e.event from private.synced_tables t, unnest('{INSERT,UPDATE}'::text[]) e (event)
     where not exists (select from information_schema.triggers g where g.event_object_schema = 'public'
       and g.event_object_table = t.table_name and g.event_manipulation = e.event
       and g.action_statement like '%private.count_rows()%') $$,
  'Every synced table is counted (after making one, call private.count_table)');

select * from finish();
rollback;
