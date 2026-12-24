-- When a task reminds. Empty means at its due time. 10m, 1h and 1d are that long before it. For 'chosen' it is
-- reminder_at. Like all rules between two columns, 'chosen' without a moment is left to the app: it doesn't remind.
alter table public.tasks add column remind text check (remind in ('off', '10m', '1h', '1d', 'chosen'));
select private.register_synced_table('tasks',
  parents => '{"goal_id": "goals", "plan_id": "plans", "milestone_id": "milestones"}',
  links => '{"category_id": "categories"}');

-- When the list behind the bell was last opened, on any device.
alter table public.profiles add column news_seen_at timestamptz;
select private.register_synced_table('profiles', can_delete => false);
