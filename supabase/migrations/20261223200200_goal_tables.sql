-- Goals: life areas, goals, plans, milestones, tasks and checklists.
-- `sort` is a decimal so an item can be placed between two others without renumbering the rest.

create table public.categories (
  like private.synced_row including all,
  name text check (char_length(name) between 1 and 80),
  icon text check (icon ~ '^[a-z0-9-]{1,40}$'),
  color text check (color in ('health', 'education', 'career', 'business', 'financial',
    'relationships', 'spiritual', 'mental', 'personal', 'others')),
  sort double precision,
  is_default boolean default false,
  constraint categories_required check (
    purged_at is not null
    or (name is not null and icon is not null and color is not null and is_default is not null))
);
select private.register_synced_table('categories');

create table public.goals (
  like private.synced_row including all,
  title text check (char_length(title) between 1 and 300),
  why text check (char_length(why) <= 5000),
  notes text check (char_length(notes) <= 50000),
  category_id uuid,
  status text default 'not_started'
    check (status in ('not_started', 'in_progress', 'on_hold', 'completed', 'cancelled')),
  progress_mode text default 'steps' check (progress_mode in ('steps', 'number', 'manual')),
  number_start numeric check (abs(number_start) < 1e15 and scale(number_start) <= 20),
  number_target numeric check (abs(number_target) < 1e15 and scale(number_target) <= 20),
  number_unit text check (char_length(number_unit) <= 40),
  manual_progress numeric check (manual_progress between 0 and 100 and scale(manual_progress) <= 20),
  start_date date,
  target_date date,
  completed_at timestamptz,
  archived_at timestamptz,
  sort double precision,
  constraint goals_required check (
    purged_at is not null
    or (title is not null and status is not null and progress_mode is not null))
);
select private.register_synced_table('goals', links => '{"category_id": "categories"}');

create table public.goal_updates (
  like private.synced_row including all,
  goal_id uuid,
  value numeric check (abs(value) < 1e15 and scale(value) <= 20),
  day date,
  note text check (char_length(note) <= 2000),
  constraint goal_updates_required check (
    purged_at is not null or (goal_id is not null and value is not null and day is not null))
);
select private.register_synced_table('goal_updates', owners => '{"goal_id": "goals"}');

create table public.goal_progress_days (
  like private.synced_row including all,
  goal_id uuid,
  day date,
  percent numeric check (percent between 0 and 100 and scale(percent) <= 20),
  constraint goal_progress_days_required check (
    purged_at is not null or (goal_id is not null and day is not null and percent is not null)),
  constraint goal_progress_days_once unique (user_id, goal_id, day)
);
select private.register_synced_table('goal_progress_days',
  owners => '{"goal_id": "goals"}', fixed => '{goal_id,day}');

create table public.plans (
  like private.synced_row including all,
  goal_id uuid,
  title text check (char_length(title) between 1 and 300),
  notes text check (char_length(notes) <= 50000),
  status text default 'draft'
    check (status in ('draft', 'active', 'on_hold', 'completed', 'cancelled')),
  start_date date,
  end_date date,
  sort double precision,
  constraint plans_required check (
    purged_at is not null or (title is not null and status is not null))
);
select private.register_synced_table('plans', parents => '{"goal_id": "goals"}');

create table public.milestones (
  like private.synced_row including all,
  goal_id uuid,
  plan_id uuid,
  title text check (char_length(title) between 1 and 300),
  status text default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed', 'cancelled')),
  due_date date,
  manual_progress numeric check (manual_progress between 0 and 100 and scale(manual_progress) <= 20),
  completed_at timestamptz,
  sort double precision,
  constraint milestones_required check (
    purged_at is not null or (title is not null and status is not null)),
  constraint milestones_one_parent check (num_nonnulls(goal_id, plan_id) <= 1)
);
select private.register_synced_table('milestones',
  parents => '{"goal_id": "goals", "plan_id": "plans"}');

create table public.tasks (
  like private.synced_row including all,
  goal_id uuid,
  plan_id uuid,
  milestone_id uuid,
  category_id uuid, -- the life area of a standalone task. With a goal, the goal's area counts
  title text check (char_length(title) between 1 and 300),
  notes text check (char_length(notes) <= 50000),
  status text default 'todo' check (status in ('todo', 'done', 'cancelled')),
  priority smallint check (priority between 0 and 3), -- 0 none, 3 highest
  due_date date,
  due_time time,
  duration_min integer check (duration_min between 1 and 10080),
  reminder_at timestamptz,
  completed_at timestamptz,
  completed_day date,
  sort double precision,
  constraint tasks_required check (
    purged_at is not null or (title is not null and status is not null)),
  constraint tasks_one_parent check (num_nonnulls(goal_id, plan_id, milestone_id) <= 1)
);
select private.register_synced_table('tasks',
  parents => '{"goal_id": "goals", "plan_id": "plans", "milestone_id": "milestones"}',
  links => '{"category_id": "categories"}');

create table public.checklist_items (
  like private.synced_row including all,
  task_id uuid,
  title text check (char_length(title) between 1 and 500),
  done boolean default false,
  sort double precision,
  constraint checklist_items_required check (
    purged_at is not null or (task_id is not null and title is not null and done is not null))
);
select private.register_synced_table('checklist_items', owners => '{"task_id": "tasks"}');
