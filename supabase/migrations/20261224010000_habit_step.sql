-- How much one tap adds to a habit with an amount, such as 5 minutes. Empty means 1.
alter table public.habits add column step numeric check (step > 0 and step < 1e15 and scale(step) <= 20);

select private.register_synced_table('habits',
  parents =>
    '{"goal_id": "goals", "plan_id": "plans", "milestone_id": "milestones", "task_id": "tasks"}',
  links => '{"category_id": "categories"}',
  depends => '{"ended_on": ["status", "ended"]}');
