-- Habits: schedules, times, pauses, logs, and routines.
-- Weekdays are numbered 1 (Monday) to 7 (Sunday).

create table public.habits (
  like private.synced_row including all,
  goal_id uuid,
  plan_id uuid,
  milestone_id uuid,
  task_id uuid,
  name text check (char_length(name) between 1 and 200),
  icon text check (icon ~ '^[a-z0-9-]{1,40}$'),
  color text check (color in ('health', 'education', 'career', 'business', 'financial',
    'relationships', 'spiritual', 'mental', 'personal', 'others')),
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
  depends => '{"ended_on": ["status", "ended"]}');

-- A schedule change adds a row that starts today. The newest starts_on up to a day applies to it.
create table public.habit_schedules (
  like private.synced_row including all,
  habit_id uuid,
  starts_on date,
  type text check (type in ('daily', 'weekdays', 'times_a_week', 'times_a_month', 'every_n_days')),
  weekdays smallint[] check (
    cardinality(weekdays) between 1 and 7 and weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  times_per_period smallint check (times_per_period between 1 and 31),
  every_n_days smallint check (every_n_days between 1 and 366),
  anchor_on date, -- the day an "every N days" cycle counts from
  target_amount numeric check (
    target_amount > 0 and target_amount < 1e15 and scale(target_amount) <= 20),
  week_start smallint default 1 check (week_start between 1 and 7),
  constraint habit_schedules_required check (
    purged_at is not null
    or (habit_id is not null and starts_on is not null and type is not null
      and week_start is not null)),
  constraint habit_schedules_anchor_on_required check (
    purged_at is not null or (type = 'every_n_days') = (anchor_on is not null))
);
select private.register_synced_table('habit_schedules',
  owners => '{"habit_id": "habits"}', depends => '{"anchor_on": ["type", "every_n_days"]}');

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
    check (type in ('daily', 'weekdays', 'times_a_week', 'times_a_month', 'every_n_days')),
  weekdays smallint[] check (
    cardinality(weekdays) between 1 and 7 and weekdays <@ '{1,2,3,4,5,6,7}'::smallint[]),
  times_per_period smallint check (times_per_period between 1 and 31),
  every_n_days smallint check (every_n_days between 1 and 366),
  week_start smallint default 1 check (week_start between 1 and 7),
  "time" time,
  sort double precision,
  constraint routines_required check (
    purged_at is not null
    or (name is not null and type is not null and week_start is not null))
);
select private.register_synced_table('routines', parents => '{"goal_id": "goals"}');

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
