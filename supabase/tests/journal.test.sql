-- Case 4 in docs/SYNC.md: journal text changed in two places is kept twice, once each.
begin;
set local search_path = extensions, public;
select * from no_plan();
select tests.new_user('a');
select tests.login('a');

create function pg_temp.text_edit(entry text, words text, ago interval, change text, base text default null)
returns jsonb language sql as $$
  select tests.change('journal_entries', entry, jsonb_build_object(
    'title', null, 'plain_text', words, 'body', jsonb_build_object('type', 'doc', 'text', words)), ago, change, base)
$$;
create function pg_temp.new_entry(entry text) returns jsonb language sql as $$
  select tests.push(c || jsonb_build_object('fields', c -> 'fields' || '{"day": "2026-12-22", "mood": 3}'))
  from pg_temp.text_edit(entry, 'Start', '1 day', entry || '0') c
$$;
-- The entry's text, then its other versions
create function pg_temp.texts(entry text) returns text language sql as $$
  select concat_ws(' | ',
    (select plain_text from public.journal_entries where id = tests.id(entry)),
    (select string_agg(plain_text, ' | ' order by plain_text) from public.journal_entries where conflict_of = tests.id(entry)))
$$;

-- One device, several edits before syncing: no copies
select is(pg_temp.new_entry('e1') ->> 'ok', 'true', 'A new entry');
select tests.push(pg_temp.text_edit('e1', 'One', '50 minutes', 'e1a', 'e10'), pg_temp.text_edit('e1', 'Two', '40 minutes', 'e1b', 'e1a'));
select is(pg_temp.texts('e1'), 'Two', 'Edits that follow each other make no copy');
select tests.push(pg_temp.text_edit('e1', 'One', '50 minutes', 'e1a', 'e10'), pg_temp.text_edit('e1', 'Two', '40 minutes', 'e1b', 'e1a'));
select is(pg_temp.texts('e1'), 'Two', 'Sending them again makes no copy either');
select tests.push(pg_temp.text_edit('e1', 'Three', '45 minutes', 'e1c', 'e1b'));
select is(pg_temp.texts('e1'), 'Three', 'An edit made on top of the newest text follows it, even when its clock is behind');

-- Two devices, the late arrival is the older edit
select pg_temp.new_entry('e2');
select tests.push(pg_temp.text_edit('e2', 'Phone', '20 minutes', 'e2p', 'e20'));
create temp table answer as select tests.push(pg_temp.text_edit('e2', 'Laptop', '30 minutes', 'e2l', 'e20')) as r;
grant all on answer to public;
select is(pg_temp.texts('e2'), 'Phone | Laptop', '4. The later text stays, the earlier becomes the other version');
select is((select r -> 'results' -> 0 ->> 'copy_id' from answer),
  (select id::text from journal_entries where conflict_of = tests.id('e2')), '4. The answer names the copy');
select is((select mood || ' ' || day from journal_entries where conflict_of = tests.id('e2')), '3 2026-12-22',
  '4. The copy keeps the day and mood');
select tests.push(pg_temp.text_edit('e2', 'Laptop', '30 minutes', 'e2l', 'e20'));
select is(pg_temp.texts('e2'), 'Phone | Laptop', '4. A repeat makes no second copy');
select tests.logout();
delete from private.applied_changes;
select tests.login('a');
select tests.push(pg_temp.text_edit('e2', 'Laptop', '30 minutes', 'e2l', 'e20'));
select is(pg_temp.texts('e2'), 'Phone | Laptop', '4. Not even long after, when the record of handled changes is gone');

-- Two devices, the late arrival is the newer edit
select pg_temp.new_entry('e3');
select tests.push(pg_temp.text_edit('e3', 'Phone', '30 minutes', 'e3p', 'e30'));
select tests.push(pg_temp.text_edit('e3', 'Laptop', '20 minutes', 'e3l', 'e30'));
select is(pg_temp.texts('e3'), 'Laptop | Phone', '4. The same when the newer edit arrives last');

-- A device that wrote twice offline: still two versions, not three
select pg_temp.new_entry('e4');
select tests.push(pg_temp.text_edit('e4', 'Phone', '20 minutes', 'e4p', 'e40'));
select tests.push(pg_temp.text_edit('e4', 'Laptop 1', '40 minutes', 'e4l1', 'e40'), pg_temp.text_edit('e4', 'Laptop 2', '30 minutes', 'e4l2', 'e4l1'));
select is(pg_temp.texts('e4'), 'Phone | Laptop 2', '4. The other version moves on with its own device');
select tests.push(pg_temp.text_edit('e4', 'Laptop 3', '10 minutes', 'e4l3', 'e4l2'));
select is(pg_temp.texts('e4'), 'Laptop 3 | Phone', '4. and changes places when it becomes the later one');
select tests.push(pg_temp.text_edit('e4', 'Phone 2', '5 minutes', 'e4p2', 'e4p'));
select is(pg_temp.texts('e4'), 'Phone 2 | Laptop 3', '4. and back, always two versions');

-- What is no conflict
select pg_temp.new_entry('e5');
select tests.push(pg_temp.text_edit('e5', 'Phone', '20 minutes', 'e5p', 'e50'));
select tests.push(tests.change('journal_entries', 'e5', '{"mood": 5}', '25 minutes'));
select is(pg_temp.texts('e5'), 'Phone', '4. A change to the mood alone makes no copy');
select is((select mood::int from journal_entries where id = tests.id('e5')), 5, '4. and is saved');
select tests.push(pg_temp.text_edit('e5', 'Phone', '15 minutes', 'e5l', 'e50'));
select is(pg_temp.texts('e5'), 'Phone', '4. The same words on both devices make no copy');
select is(tests.push_code(tests.change('journal_entries', 'e5', '{"plain_text": "Half"}')), 'incomplete_text',
  'Title, body and plain text come together, so a copy is always whole');
select tests.push(pg_temp.text_edit('e5', 'No base', '10 minutes', 'e5x'));
select is(pg_temp.texts('e5'), 'No base | Phone', 'Without a base the server can''t know, so it keeps both');

-- With the trash
select pg_temp.new_entry('e6');
select tests.push(pg_temp.text_edit('e6', 'Phone', '40 minutes', 'e6p', 'e60'),
  tests.change('journal_entries', 'e6', '{"deleted_at": "2026-12-23T00:00:00Z"}', '30 minutes'));
select tests.push(pg_temp.text_edit('e6', 'Laptop', '20 minutes', 'e6l', 'e60'));
select is(pg_temp.texts('e6'), 'Laptop | Phone', 'Written after the delete on another device: both texts are kept');
select is((select count(*) from journal_entries where deleted_at is null
  and tests.id('e6') in (id, conflict_of)), 2::bigint, 'and the entry is restored');
select pg_temp.new_entry('e7');
select tests.push(pg_temp.text_edit('e7', 'Phone', '40 minutes', 'e7p', 'e70'),
  tests.change('journal_entries', 'e7', '{"deleted_at": "2026-12-23T00:00:00Z"}', '10 minutes'));
select tests.push(pg_temp.text_edit('e7', 'Laptop', '20 minutes', 'e7l', 'e70'));
select is((select count(*) from journal_entries where deleted_at is not null and tests.id('e7') in (id, conflict_of)),
  2::bigint, 'Written before the delete: both texts are in the trash, not lost');

-- Keep both: the other version becomes an entry of its own
select pg_temp.new_entry('e8');
select tests.push(pg_temp.text_edit('e8', 'Phone', '30 minutes', 'e8p', 'e80'));
create temp table copy as select tests.push(pg_temp.text_edit('e8', 'Laptop', '20 minutes', 'e8l', 'e80'))
  -> 'results' -> 0 ->> 'copy_id' as id;
grant all on copy to public;
create function pg_temp.keep_both(change text, ago interval) returns jsonb language sql as $$
  select tests.push(tests.change('journal_entries', 'e8', '{"conflict_of": null}', ago, change)
    || jsonb_build_object('row_id', (select id from copy)))
$$;
select is(pg_temp.keep_both('e8k', '15 minutes') ->> 'ok', 'true', 'Keep both: the app says so by clearing the link');
select is(pg_temp.texts('e8'), 'Laptop', 'Keep both: the entry has no other version any more');
select is((select plain_text from journal_entries where id = (select id::uuid from copy)), 'Phone', 'Keep both: the text stays');
select tests.push(pg_temp.text_edit('e8', 'Laptop 2', '10 minutes', 'e8l2', 'e8l'));
select is(pg_temp.texts('e8'), 'Laptop 2', 'Keep both: writing on in either brings no version back');
select tests.push(pg_temp.text_edit('e8', 'Phone 2', '5 minutes', 'e8p2', 'e8p'));
select is(pg_temp.texts('e8'), 'Phone 2 | Laptop 2', 'Keep both: a new clash makes a new version, and loses nothing');
select is((select plain_text from journal_entries where id = (select id::uuid from copy)), 'Phone', 'Keep both: the kept one is left alone');
select is(tests.push_code(tests.change('journal_entries', 'e8', jsonb_build_object('conflict_of', gen_random_uuid()))),
  'missing_link conflict_of', 'The link can only name an entry the user has');

select * from finish();
rollback;
