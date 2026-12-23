-- Habits: schedules, times, pauses, logs, and routines.
-- Schedule types, weekday numbers (0 is Sunday, 6 is Saturday) and week_start are the values that
-- packages/domain uses. Each type has its own details (see the "_required" checks). apply_changes settles
-- them together with the type, so an offline merge can't leave a schedule incomplete.

create function private.are_weekdays(days smallint[]) returns boolean
language sql immutable strict parallel safe set search_path = ''
as $$
  select count(*) between 1 and 7 and count(*) = count(distinct d) and bool_and(d between 0 and 6)
  from unnest(days) d
$$;

create table public.habits (
  like private.synced_row including all,
  goal_id uuid,
  plan_id uuid,
  milestone_id uuid,
  task_id uuid,
  category_id uuid, -- the life area of a standalone habit. With a goal, the goal's area counts
  name text check (char_length(name) between 1 and 200),
  icon text check (icon ~ '^[a-z0-9-]{1,40}$'),
  kind text default 'tick' check (kind in ('tick', 'amount')),
  unit text check (char_length(unit) <= 40),
  status text default 'active' check (status in ('active', 'paused', 'ended')),
  ended_on date,
  archived_at timestamptz,
  sort double precision,
  constraint habits_required check (
    purged_at is not null or (name is not null and kind is not null and status is not null)),
  constraint habits_ended_on_required check (
    purged_at is not null or (status = 'ended') = (ended_on is not null)),
  constraint habits_one_parent check (num_nonnulls(goal_id, plan_id, milestone_id, task_id) <= 1)
);
select private.register_synced_table('habits',
  parents =>
    '{"goal_id": "goals", "plan_id": "plans", "milestone_id": "milestones", "task_id": "tasks"}',
  links => '{"category_id": "categories"}',
  depends => '{"ended_on": ["status", "ended"]}');

-- A schedule change adds a row. The newest starts_on up to a day applies to that day. One row per habit
-- and start, so two devices changing the schedule on one day meet in the same row.
create table public.habit_schedules (
  like private.synced_row including all,
  habit_id uuid,
  starts_on date,
  type text check (type in ('daily', 'weekdays', 'weekly', 'monthly', 'every_n_days')),
  weekdays smallint[] check (private.are_weekdays(weekdays)),
  times_per_period smallint check (times_per_period between 1 and 31),
  every_n_days smallint check (every_n_days between 1 and 366),
  anchor_on date, -- the day an "every N days" cycle counts from
  target_amount numeric check (
    target_amount > 0 and target_amount < 1e15 and scale(target_amount) <= 20),
  week_start text default 'monday' check (week_start in ('monday', 'sunday')),
  constraint habit_schedules_required check (
    purged_at is not null
    or (habit_id is not null and starts_on is not null and type is not null
      and week_start is not null)),
  constraint habit_schedules_times_per_period_required check (
    purged_at is not null or (type in ('weekly', 'monthly')) = (times_per_period is not null)),
  constraint habit_schedules_weekdays_required check (
    purged_at is not null or (type = 'weekdays') = (weekdays is not null)),
  constraint habit_schedules_every_n_days_required check (
    purged_at is not null or (type = 'every_n_days') = (every_n_days is not null)),
  constraint habit_schedules_anchor_on_required check (
    purged_at is not null or (type = 'every_n_days') = (anchor_on is not null)),
  constraint habit_schedules_once unique (user_id, habit_id, starts_on)
);
select private.register_synced_table('habit_schedules',
  owners => '{"habit_id": "habits"}', fixed => '{habit_id,starts_on}',
  depends => '{
    "times_per_period": ["type", "weekly", "monthly"],
    "weekdays": ["type", "weekdays"],
    "every_n_days": ["type", "every_n_days"],
    "anchor_on": ["type", "every_n_days"]}');

create table public.habit_times (
  like private.synced_row including all,
  habit_id uuid,
  "time" time,
  follow_ups smallint check (follow_ups between 0 and 10), -- empty means the user's usual setting
  constraint habit_times_required check (
    purged_at is not null or (habit_id is not null and "time" is not null))
);
select private.register_synced_table('habit_times', owners => '{"habit_id": "habits"}');

create table public.habit_pauses (
  like private.synced_row including all,
  habit_id uuid,
  starts_on date,
  ends_on date, -- empty while the pause is open
  constraint habit_pauses_required check (
    purged_at is not null or (habit_id is not null and starts_on is not null))
);
select private.register_synced_table('habit_pauses', owners => '{"habit_id": "habits"}');

create table public.habit_logs (
  like private.synced_row including all,
  habit_id uuid,
  day date,
  amount numeric check (abs(amount) < 1e15 and scale(amount) <= 20),
  done boolean default false,
  logged_at timestamptz,
  time_zone text check (time_zone ~ '^[A-Za-z0-9_+/-]{1,64}$'),
  constraint habit_logs_required check (
    purged_at is not null or (habit_id is not null and day is not null and done is not null)),
  constraint habit_logs_once unique (user_id, habit_id, day)
);
select private.register_synced_table('habit_logs',
  owners => '{"habit_id": "habits"}', fixed => '{habit_id,day}');

create table public.routines (
  like private.synced_row including all,
  goal_id uuid,
  name text check (char_length(name) between 1 and 200),
  icon text check (icon ~ '^[a-z0-9-]{1,40}$'),
  starts_on date,
  type text default 'daily'
    check (type in ('daily', 'weekdays', 'weekly', 'monthly', 'every_n_days')),
  weekdays smallint[] check (private.are_weekdays(weekdays)),
  times_per_period smallint check (times_per_period between 1 and 31),
  every_n_days smallint check (every_n_days between 1 and 366),
  anchor_on date,
  week_start text default 'monday' check (week_start in ('monday', 'sunday')),
  "time" time,
  sort double precision,
  constraint routines_required check (
    purged_at is not null
    or (name is not null and type is not null and week_start is not null)),
  constraint routines_times_per_period_required check (
    purged_at is not null or (type in ('weekly', 'monthly')) = (times_per_period is not null)),
  constraint routines_weekdays_required check (
    purged_at is not null or (type = 'weekdays') = (weekdays is not null)),
  constraint routines_every_n_days_required check (
    purged_at is not null or (type = 'every_n_days') = (every_n_days is not null)),
  constraint routines_anchor_on_required check (
    purged_at is not null or (type = 'every_n_days') = (anchor_on is not null))
);
select private.register_synced_table('routines',
  parents => '{"goal_id": "goals"}', depends => '{
    "times_per_period": ["type", "weekly", "monthly"],
    "weekdays": ["type", "weekdays"],
    "every_n_days": ["type", "every_n_days"],
    "anchor_on": ["type", "every_n_days"]}');

-- A step is one of the user's habits, or a simple step with a title.
create table public.routine_steps (
  like private.synced_row including all,
  routine_id uuid,
  habit_id uuid,
  title text check (char_length(title) between 1 and 200),
  sort double precision,
  constraint routine_steps_required check (
    purged_at is not null
    or (routine_id is not null and (habit_id is not null or title is not null)))
);
select private.register_synced_table('routine_steps',
  owners => '{"routine_id": "routines", "habit_id": "habits"}');

create table public.routine_runs (
  like private.synced_row including all,
  routine_id uuid,
  day date,
  step_states jsonb check (octet_length(step_states::text) <= 20000),
  completed_at timestamptz,
  constraint routine_runs_required check (
    purged_at is not null or (routine_id is not null and day is not null)),
  constraint routine_runs_once unique (user_id, routine_id, day)
);
select private.register_synced_table('routine_runs',
  owners => '{"routine_id": "routines"}', fixed => '{routine_id,day}');
