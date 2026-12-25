-- A goal's own colour, one of the ten the life areas have. Empty means the colour of its area.
alter table public.goals add column color text check (color in ('health', 'education', 'career', 'business',
  'financial', 'relationships', 'spiritual', 'mental', 'personal', 'others'));

select private.register_synced_table('goals', links => '{"category_id": "categories"}');
