-- What is erased after 30 days is erased by name too, also in the history. The privacy page promises it.
begin;
set local search_path = extensions, public;
select * from no_plan();

create function pg_temp.line(item_table text, item text, goal text, name text) returns jsonb language sql as $$
  select tests.change('activity', 'line ' || item, jsonb_build_object('item_type', item_table, 'item_id', tests.id(item),
    'goal_id', tests.id(goal), 'action', 'created', 'detail', jsonb_build_object('name', name), 'at', '2026-09-01T00:00:00Z'))
$$;
create function pg_temp.name_of(item text) returns text language sql as $$
  select detail ->> 'name' from public.activity where id = tests.id('line ' || item)
$$;

create function pg_temp.fine(variadic changes jsonb[]) returns text language sql volatile as $$
  select is(tests.push_code(variadic changes), 'ok', 'Saved')
$$;

select tests.new_user('a'), tests.new_user('b');
select tests.login('b');
select pg_temp.fine(tests.change('goals', 'b goal', '{"title": "Secret goal"}'), pg_temp.line('goals', 'b goal', 'b goal', 'Secret goal'));
select tests.login('a');
select pg_temp.fine(
  tests.change('goals', 'g', '{"title": "Secret goal"}'), pg_temp.line('goals', 'g', 'g', 'Secret goal'),
  tests.change('goals', 'stays', '{"title": "Read more"}'), pg_temp.line('goals', 'stays', 'stays', 'Read more'),
  tests.change('plans', 'p', jsonb_build_object('title', 'Secret plan', 'goal_id', tests.id('g'))),
  pg_temp.line('plans', 'p', 'g', 'Secret plan'),
  tests.change('tasks', 't', jsonb_build_object('title', 'Survives', 'goal_id', tests.id('g'))),
  pg_temp.line('tasks', 't', 'g', 'Survives'));
select pg_temp.fine(
  tests.change('habits', 'h', '{"name": "New name"}'), pg_temp.line('habits', 'h', 'stays', 'Old name'),
  tests.change('habits', 'walk', '{"name": "Walk"}'), tests.change('habits', 'walk 2', '{"name": "Walk"}'));
select pg_temp.fine(
  tests.change('badges_earned', 'b1', '{"badge_key": "first_habit", "earned_on": "2026-09-01", "detail": {"name": "Old name"}}'),
  tests.change('badges_earned', 'b2', '{"badge_key": "streak_days_7", "earned_on": "2026-09-08", "detail": {"name": "New name"}}'),
  tests.change('badges_earned', 'b3', '{"badge_key": "streak_days_30", "earned_on": "2026-09-30", "detail": {"name": "Walk"}}'));
select is((select count(*) from activity), 5::bigint, 'All of it is there');
select is((select count(*) from badges_earned where detail is not null), 3::bigint, 'badges too');

select pg_temp.fine(tests.change('goals', 'g', '{"deleted_at": "2026-12-01T00:00:00Z"}'), tests.change('plans', 'p', '{"deleted_at": "2026-12-01T00:00:00Z"}'),
  tests.change('habits', 'h', '{"deleted_at": "2026-12-01T00:00:00Z"}'), tests.change('habits', 'walk 2', '{"deleted_at": "2026-12-01T00:00:00Z"}'));
select is(pg_temp.name_of('g'), 'Secret goal', 'In the trash it keeps its name');
create temp table seen as select rev from user_sync;
select tests.logout();
update goals set deleted_at = now() - interval '40 days' where deleted_at is not null;
update plans set deleted_at = now() - interval '40 days' where deleted_at is not null;
update habits set deleted_at = now() - interval '40 days' where deleted_at is not null;
select public.purge_trash();

select is(pg_temp.name_of('g'), null, 'Erased: the goal''s line has no name');
select is((select action from activity where id = tests.id('line g')), 'created', 'but it is still there, so the history is not shorter');
select is((select purged_at from plans where id = tests.id('p')) is not null and pg_temp.name_of('p') is null, true, 'its plan''s neither');
select is(pg_temp.name_of('t'), 'Survives', 'What lives on keeps its name');
select is(pg_temp.name_of('stays'), 'Read more', 'as do other goals');
select is(pg_temp.name_of('h'), null, 'A habit''s older name goes');
select is((select detail from badges_earned where id = tests.id('b1')), null, 'also from a badge');
select is((select detail from badges_earned where id = tests.id('b2')), null, 'and its last name');
select is((select count(*) from badges_earned where purged_at is null), 3::bigint, 'The badges stay');
select is((select detail ->> 'name' from badges_earned where id = tests.id('b3')), 'Walk', 'A name that something living has as well stays on a badge');
select is(pg_temp.name_of('b goal'), 'Secret goal', 'Another user''s things are not touched');
select is((select count(*) from activity a, seen s where a.user_id = tests.id('a') and a.rev > s.rev), 3::bigint, 'Every device hears of the changed lines');
select is((select count(*) from activity where user_id = tests.id('a') and rev > (select rev from user_sync where user_id = tests.id('a'))), 0::bigint, 'and none is missed');
select is((select count(*) - count(distinct rev) from (select rev from activity where user_id = tests.id('a') union all
  select rev from badges_earned where user_id = tests.id('a') union all select rev from goals where user_id = tests.id('a')) x), 0::bigint, 'No change number twice');

select * from finish();
rollback;
