-- The deletion table in docs/DOMAIN-RULES.md, and deleting an account.
begin;
set local search_path = extensions, public;
select * from no_plan();
select tests.new_user('a'), tests.new_user('b');

-- Goal g > plan p > milestone m > task t > habit h, and more items at each level
create function pg_temp.child(tbl text, name text, extra jsonb default '{}') returns jsonb language sql as $$
  select tests.change(tbl, name, jsonb_build_object(case tbl when 'habits' then 'name' when 'routines' then 'name'
    when 'tags' then 'name' else 'title' end, name) || extra, '100 days')
$$;
create function pg_temp.link(col text, name text) returns jsonb language sql as $$
  select jsonb_build_object(col, tests.id(name))
$$;
create function pg_temp.trash(tbl text, name text) returns jsonb language sql as $$
  select tests.change(tbl, name, '{"deleted_at": "2026-12-23T00:00:00Z"}', '90 days')
$$;
create function pg_temp.parent(tbl text, name text) returns text language sql as $$
  select concat_ws('', case when r ->> 'purged_at' is not null then 'gone' end, case
    when r ->> 'goal_id' is not null then 'goal' when r ->> 'plan_id' is not null then 'plan'
    when r ->> 'milestone_id' is not null then 'milestone' when r ->> 'task_id' is not null then 'task' end)
  from tests.row(tbl, name) r
$$;
-- Time passes for everything in the trash, then the daily job runs.
create function pg_temp.days_pass(days int) returns jsonb language plpgsql as $$
declare
  t text;
  who text := current_setting('request.jwt.claims');
  answer jsonb;
begin
  perform tests.logout();
  for t in select table_name from private.synced_tables loop
    execute format('update public.%I set deleted_at = deleted_at - make_interval(days => $1)
      where deleted_at is not null and purged_at is null', t) using days;
  end loop;
  perform tests.become('service_role');
  answer := public.purge_trash();
  perform tests.login('a');
  return answer;
end
$$;

create function pg_temp.everything() returns text language sql as $$
  select tests.push_code(
    tests.change('categories', 'g area', '{"name": "Music", "icon": "music", "color": "mental"}', '100 days'),
    tests.change('categories', 'own area', '{"name": "Art", "icon": "brush", "color": "career"}', '100 days'),
    pg_temp.child('goals', 'g', pg_temp.link('category_id', 'g area') || '{"color": "personal"}'),
    pg_temp.child('plans', 'p', pg_temp.link('goal_id', 'g')),
    pg_temp.child('milestones', 'm', pg_temp.link('plan_id', 'p')),
    pg_temp.child('milestones', 'm of goal', pg_temp.link('goal_id', 'g')),
    pg_temp.child('tasks', 't', pg_temp.link('milestone_id', 'm')),
    pg_temp.child('tasks', 't of plan', pg_temp.link('plan_id', 'p')),
    pg_temp.child('tasks', 't of goal', pg_temp.link('goal_id', 'g')),
    pg_temp.child('tasks', 't of own area', pg_temp.link('goal_id', 'g') || pg_temp.link('category_id', 'own area')),
    -- A plan that stays when its goal goes
    pg_temp.child('plans', 'kept p', pg_temp.link('goal_id', 'g')),
    pg_temp.child('milestones', 'kept m', pg_temp.link('plan_id', 'kept p')),
    pg_temp.child('tasks', 'kept t', pg_temp.link('milestone_id', 'kept m')),
    pg_temp.child('habits', 'kept h', pg_temp.link('task_id', 'kept t')),
    pg_temp.child('tasks', 'no goal'),
    pg_temp.child('habits', 'h', pg_temp.link('task_id', 't')),
    pg_temp.child('habits', 'h of milestone', pg_temp.link('milestone_id', 'm')),
    tests.change('habit_logs', 'log', pg_temp.link('habit_id', 'h') || '{"day": "2026-09-01", "done": true}', '100 days'),
    tests.change('checklist_items', 'check', pg_temp.link('task_id', 't') || '{"title": "x"}', '100 days'),
    tests.change('goal_updates', 'update', pg_temp.link('goal_id', 'g') || '{"value": 1, "day": "2026-09-01"}', '100 days'),
    tests.change('goal_progress_days', 'progress', pg_temp.link('goal_id', 'g') || '{"percent": 1, "day": "2026-09-01"}', '100 days'),
    tests.change('journal_entries', 'entry', pg_temp.link('goal_id', 'g') || '{"day": "2026-09-01"}', '100 days'),
    pg_temp.child('routines', 'r', pg_temp.link('goal_id', 'g')),
    tests.change('activity', 'act', pg_temp.link('goal_id', 'g') || pg_temp.link('item_id', 'g')
      || '{"item_type": "goals", "action": "created", "at": "2026-09-01T00:00:00Z", "detail": {"name": "g"}}', '100 days'),
    tests.change('notifications', 'note', pg_temp.link('item_id', 't') || '{"item_type": "tasks", "type": "task_due", "title": "t"}', '100 days'))
$$;
-- B has rows with the very same ids. Nothing below may touch them.
select tests.login('b');
select is(pg_temp.everything(), 'ok', 'B has a goal with everything under it');
select tests.push(pg_temp.child('tags', 'tag'), pg_temp.child('tags', 'tag 2'), pg_temp.child('goals', 'g2'));
select tests.logout();
create temp table b_before as select tests.fingerprint('b') as f;
select tests.login('a');
select is(pg_temp.everything(), 'ok', 'So does A, with the same ids');

-- Delete the milestone, then the plan, then the goal
select tests.push(pg_temp.trash('milestones', 'm'));
select is(pg_temp.days_pass(0), '{"more": false, "users": 0, "failed": 0}', 'Nothing is purged before 30 days');
select is(pg_temp.parent('tasks', 't'), 'milestone', 'Until then the link stays, so restoring reconnects everything');
select is(pg_temp.days_pass(30), '{"more": false, "users": 1, "failed": 0}', 'After 30 days the job purges');
select is(pg_temp.parent('milestones', 'm'), 'goneplan', 'Milestone: gone, its marker remembers the plan');
select is(tests.row('milestones', 'm') ->> 'title', null, 'Milestone: the contents are cleared');
select is(pg_temp.parent('tasks', 't'), 'plan', 'Milestone: its task moves up to the plan');
select is(pg_temp.parent('habits', 'h of milestone'), 'plan', 'Milestone: its habit moves up to the plan');
select is(pg_temp.parent('habits', 'h'), 'task', 'Milestone: a habit under the task stays there');

select tests.push(pg_temp.trash('plans', 'p'));
select pg_temp.days_pass(30);
select is(pg_temp.parent('plans', 'p'), 'gonegoal', 'Plan: gone');
select is(pg_temp.parent('tasks', 't'), 'goal', 'Plan: its tasks move up to the goal');
select is(pg_temp.parent('tasks', 't of plan'), 'goal', 'Plan: all of them');
select is(pg_temp.parent('habits', 'h of milestone'), 'goal', 'Plan: its habits too');

-- A device that was offline all along links to things that are gone
select is(tests.push_code(pg_temp.child('tasks', 'late', pg_temp.link('milestone_id', 'm'))), 'ok',
  'A late task for a purged milestone is accepted');
select is(pg_temp.parent('tasks', 'late'), 'goal', 'and moves up to what is left: the goal');
select is(tests.push(pg_temp.child('milestones', 'm', '{"title": "Back again"}')) -> 'results' -> 0 ->> 'status', 'gone',
  'An edit to a purged item is ignored');
select is(tests.row('milestones', 'm') ->> 'title', null, 'and brings nothing back');

create temp table seen as select rev from user_sync;
grant all on seen to public;
select tests.push(pg_temp.trash('goals', 'g'), pg_temp.trash('milestones', 'm of goal'));
select pg_temp.days_pass(30);
select is(pg_temp.parent('goals', 'g'), 'gone', 'Goal: gone');
select is(pg_temp.parent('milestones', 'm of goal'), 'gonegoal', 'Goal: its milestones, trashed with it, are gone');
select is(pg_temp.parent('tasks', x), '', 'Goal: standalone task: ' || x) from unnest('{t,t of plan,t of goal,late}'::text[]) x;
select is(pg_temp.parent('habits', 'h of milestone'), '', 'Goal: its habit is standalone');
select is(pg_temp.parent('routines', 'r'), '', 'Goal: its routine is standalone');
select is(pg_temp.parent('journal_entries', 'entry'), '', 'Goal: its journal entry is standalone');
select is(pg_temp.parent('plans', 'kept p') || pg_temp.parent('tasks', 'kept t'), 'milestone', 'Goal: a plan not in the trash stays, with its contents');
select is(tests.row(tbl, name) ->> 'category_id', tests.id('g area')::text, 'Goal: its life area passes to: ' || name)
  from (values ('tasks', 't'), ('tasks', 't of plan'), ('tasks', 't of goal'), ('tasks', 'late'), ('tasks', 'kept t'),
    ('habits', 'h'), ('habits', 'h of milestone'), ('habits', 'kept h')) v (tbl, name);
select is(tests.row('tasks', 't of own area') ->> 'category_id', tests.id('own area')::text, 'Goal: an area the user set stays');
select is(tests.row('tasks', 'no goal') ->> 'category_id', null, 'Goal: a task that was not under it gets nothing');
select tests.push(tests.change('habits', 'h of milestone', pg_temp.link('category_id', 'own area'), '80 days'));
select is(tests.row('habits', 'h of milestone') ->> 'category_id', tests.id('own area')::text,
  'Goal: an area the user chose offline before the purge still wins');
select tests.push(tests.change('tasks', 't of plan', '{"category_id": null}', '80 days'));
select is(tests.row('tasks', 't of plan') ->> 'category_id', null, 'Goal: so does choosing none');
select is((select done from habit_logs where id = tests.id('log')), true, 'Goal: habits keep their full history');
select is(pg_temp.parent('goal_updates', 'update'), 'gone', 'Goal: its number updates are gone');
select is(pg_temp.parent('goal_progress_days', 'progress'), 'gone', 'Goal: its progress days are gone');
select is((tests.row('activity', 'act') ->> 'action') is not null and tests.row('activity', 'act') -> 'detail' ->> 'name' is null, true,
  'Goal: activity keeps the line, without the name');
select set_eq($$ select r ->> 'table' || ' ' || (r -> 'row' ->> 'purged_at' is not null)
    from jsonb_array_elements(public.pull_changes((select rev from seen)) -> 'rows') r $$,
  $$ values ('goals true'), ('milestones true'), ('goal_updates true'), ('goal_progress_days true'), ('tasks false'),
     ('plans false'), ('habits false'), ('routines false'), ('journal_entries false'), ('activity false') $$,
  'Other devices hear about every purge and every move');
select is((select r -> 'row' from jsonb_array_elements(public.pull_changes((select rev from seen)) -> 'rows') r
    where r ->> 'table' = 'goals') - 'purged_at' - 'rev', jsonb_build_object('id', tests.id('g')),
  'A purged row travels as an empty marker');

-- A move made offline before the purge beats the automatic one
select tests.push(tests.change('goals', 'g2', '{"title": "Other goal"}', '100 days'));
select tests.push(tests.change('tasks', 't', pg_temp.link('goal_id', 'g2'), '80 days'));
select is(pg_temp.parent('tasks', 't'), 'goal', 'A move the user made while offline still counts');

-- A task, a habit, a routine, an entry, a tag, a life area
select tests.push(tests.change('tasks', 't', '{"deleted_at": "2026-12-23T00:00:00Z"}', '70 days'));
select pg_temp.days_pass(30);
select is(pg_temp.parent('tasks', 't'), 'gonegoal', 'Task: gone');
select is(pg_temp.parent('checklist_items', 'check'), 'gone', 'Task: its checklist too');
select is(pg_temp.parent('notifications', 'note'), 'gone', 'Task: its in-app notifications too');
select is(pg_temp.parent('habits', 'h'), 'goal', 'Task: its habit moves up');

select tests.push(
  tests.change('habit_schedules', 'hs', pg_temp.link('habit_id', 'h') || '{"starts_on": "2026-09-01", "type": "daily"}', '100 days'),
  tests.change('habit_times', 'ht', pg_temp.link('habit_id', 'h') || '{"time": "06:00"}', '100 days'),
  tests.change('habit_pauses', 'hp', pg_temp.link('habit_id', 'h') || '{"starts_on": "2026-09-05"}', '100 days'),
  tests.change('routine_steps', 'step', pg_temp.link('habit_id', 'h') || pg_temp.link('routine_id', 'r'), '100 days'),
  tests.change('routine_steps', 'step 2', pg_temp.link('routine_id', 'r') || '{"title": "Stretch"}', '100 days'),
  tests.change('routine_runs', 'run', pg_temp.link('routine_id', 'r') || '{"day": "2026-09-05"}', '100 days'),
  pg_temp.trash('habits', 'h'));
select pg_temp.days_pass(30);
select is(pg_temp.parent(tbl, name), 'gone', 'Habit: gone, with ' || tbl) from (values ('habits', 'h'), ('habit_logs', 'log'),
  ('habit_schedules', 'hs'), ('habit_times', 'ht'), ('habit_pauses', 'hp'), ('routine_steps', 'step')) v (tbl, name);
select is(tests.push(tests.change('habit_logs', 'late log', pg_temp.link('habit_id', 'h') || '{"day": "2026-09-09", "done": true}', '80 days'))
  -> 'results' -> 0 ->> 'status', 'gone', 'A late tick for a purged habit is told it is gone');
select is(pg_temp.parent('habit_logs', 'late log'), 'gone', 'and leaves a marker, so the device drops it');

select tests.push(pg_temp.trash('routines', 'r'));
select pg_temp.days_pass(30);
select is(pg_temp.parent(tbl, name), 'gone', 'Routine: gone, with ' || tbl)
  from (values ('routines', 'r'), ('routine_steps', 'step 2'), ('routine_runs', 'run')) v (tbl, name);

select tests.push(pg_temp.child('tags', 'tag'), pg_temp.child('tags', 'tag 2'),
  tests.change('journal_entries', 'entry', '{"title": "Private title", "body": {"a": 1}, "plain_text": "Private"}', '95 days'),
  tests.change('journal_entries', 'entry 2', '{"day": "2026-09-01"}', '100 days'),
  tests.change('journal_entry_tags', 'et', pg_temp.link('entry_id', 'entry') || pg_temp.link('tag_id', 'tag'), '100 days'),
  tests.change('journal_entry_tags', 'et 2', pg_temp.link('entry_id', 'entry 2') || pg_temp.link('tag_id', 'tag 2'), '100 days'),
  tests.change('activity', 'act 2', pg_temp.link('item_id', 'entry')
    || '{"item_type": "journal_entries", "action": "created", "at": "2026-09-01T00:00:00Z", "detail": {"name": "Private title"}}', '100 days'),
  pg_temp.trash('journal_entries', 'entry'), pg_temp.trash('tags', 'tag 2'));
select pg_temp.days_pass(30);
select is(pg_temp.parent('journal_entries', 'entry'), 'gone', 'Entry: gone');
select unalike(tests.row('journal_entries', 'entry')::text, '%Private%', 'Entry: no words are left behind');
select is(pg_temp.parent('journal_entry_tags', 'et'), 'gone', 'Entry: its tag links are gone');
select is(pg_temp.parent('activity', 'act 2'), 'gone', 'Entry: its title is gone from the activity too');
select is(pg_temp.parent('journal_entry_tags', 'et 2'), 'gone', 'Tag: gone from its entries');
select is(pg_temp.parent('journal_entries', 'entry 2'), '', 'Tag: the entry stays');

-- A tag taken off an entry can come back at any time, although its row's id is always the same
select tests.push(pg_temp.child('tags', 'tag 3'), pg_temp.child('tags', 'tag 4'),
  tests.change('journal_entries', 'entry 3', '{"day": "2026-09-01"}', '100 days'),
  tests.change('journal_entry_tags', 'et 3', pg_temp.link('entry_id', 'entry 3') || pg_temp.link('tag_id', 'tag 3'), '100 days'),
  tests.change('journal_entry_tags', 'et 4', pg_temp.link('entry_id', 'entry 3') || pg_temp.link('tag_id', 'tag 4'), '100 days'),
  pg_temp.trash('journal_entry_tags', 'et 3'), pg_temp.trash('journal_entry_tags', 'et 4'));
select is(pg_temp.days_pass(60), '{"more": false, "users": 0, "failed": 0}',
  'Tag taken off: nothing to purge while the entry and the tag exist, so the daily job doesn''t come back for it');
select is(tests.push(tests.change('journal_entry_tags', 'et 3', '{"deleted_at": null}', '1 day')) -> 'results' -> 0 ->> 'status',
  'applied', 'Tag taken off: long after, it can be put back');
select is(tests.row('journal_entry_tags', 'et 3') ->> 'deleted_at', null, 'Tag taken off: and is there again');
select tests.push(tests.change(tbl, name, '{"deleted_at": "2026-12-23T00:00:00Z"}', '10 minutes'))
  from (values ('journal_entry_tags', 'et 3'), ('tags', 'tag 3')) v (tbl, name);
select pg_temp.days_pass(20);
select is(pg_temp.parent('journal_entry_tags', 'et 3'), '', 'Tag taken off: also kept while the tag is only in the trash');
select pg_temp.days_pass(20);
select is(pg_temp.parent('journal_entry_tags', 'et 3'), 'gone', 'Tag taken off: gone when the tag is gone');
select is(pg_temp.parent('journal_entry_tags', 'et 4'), '', 'Tag taken off: another tag of that entry is not touched');
select tests.push(pg_temp.trash('journal_entries', 'entry 3'));
select pg_temp.days_pass(30);
select is(pg_temp.parent('journal_entry_tags', 'et 4'), 'gone', 'Tag taken off: gone when the entry is gone');

select tests.push(tests.change('categories', 'area', '{"name": "Music", "icon": "music", "color": "mental"}', '100 days'),
  tests.change('goals', 'g2', pg_temp.link('category_id', 'area'), '95 days'),
  tests.change('tasks', 'in area', pg_temp.link('category_id', 'area') || '{"title": "Task"}', '95 days'),
  tests.change('habits', 'in area', pg_temp.link('category_id', 'area') || '{"name": "Habit"}', '95 days'),
  pg_temp.trash('categories', 'area'));
select pg_temp.days_pass(30);
select is(tests.row('goals', 'g2') ->> 'category_id', tests.id('area')::text,
  'Life area: its goals stay in it, so they keep its colour');
select is(tests.row('goals', 'g2') ->> 'title', 'Other goal', 'Life area: and are otherwise untouched');
select is(tests.row('tasks', 'in area') ->> 'category_id', tests.id('area')::text,
  'Life area: a standalone task too');
select is(tests.row('habits', 'in area') ->> 'category_id', tests.id('area')::text,
  'Life area: and a standalone habit');
select is(tests.row('categories', 'area') ->> 'color', 'mental', 'Life area: the deleted area keeps its colour');
select is(tests.push_code(tests.change('tasks', 'in area 2', pg_temp.link('category_id', 'area') || '{"title": "Task"}')),
  'ok', 'Life area: a late task for a deleted area is accepted');

-- Journal copies outlive their original
select tests.push(tests.change('journal_entries', 'j', '{"day": "2026-09-01", "title": null, "body": {}, "plain_text": "Phone"}', '99 days', 'j1'));
select tests.push(tests.change('journal_entries', 'j', '{"title": null, "body": {}, "plain_text": "Laptop"}', '98 days', 'j2'));
select tests.push(pg_temp.trash('journal_entries', 'j'));
select pg_temp.days_pass(30);
select results_eq('select plain_text, conflict_of from journal_entries where plain_text is not null',
  $$ values ('Phone', null::uuid) $$, 'Other version: stays as an ordinary entry when the original is purged');

-- Purging touches nobody else, and leaves no broken links
select tests.logout();
select lives_ok('set constraints all immediate', 'No link points nowhere');
select is(tests.fingerprint('b'), (select f from b_before), 'Purging A''s trash changes nothing of B''s');
select is((select count(*) from private.applied_changes where user_id = tests.id('a')) > 0, true, 'Handled changes are remembered');
update private.applied_changes set applied_at = now() - interval '201 days' where user_id = tests.id('a');
select public.purge_trash();
select is((select count(*) from private.applied_changes where user_id = tests.id('a')), 0::bigint, 'until 200 days have passed');

-- Deleting the account
select tests.login('a');
select public.apply_changes(tests.all_samples('a'));
select lives_ok('select public.delete_account()', 'A deletes their account');
select throws_ok('select public.pull_changes()', '28000', 'account_gone', 'A''s old login can no longer pull');
select throws_ok(format('select public.apply_changes(%L)', tests.all_samples('a')), '28000', 'account_gone', 'or write');
select tests.logout();
select lives_ok('set constraints all immediate', 'No link points nowhere after it');
select is((xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %s where user_id = %L', t, tests.id('a')),
    false, true, '')))[1]::text, '0', 'Nothing of A is left in ' || t)
  from (select format('%I.%I', table_schema, table_name) as t from information_schema.columns
    where column_name = 'user_id' and table_schema in ('public', 'private') and table_name <> 'synced_row' order by 1) x;
select is((select count(*) from auth.users where id = tests.id('a')), 0::bigint, 'The login is gone');
select is(tests.fingerprint('b'), (select f from b_before), 'B is untouched');

select * from finish();
rollback;
