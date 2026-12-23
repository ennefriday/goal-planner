-- History and rewards. item_type holds the table name of the item, so item_id can be checked.

-- Added to, never edited: every column is fixed and rows can't be deleted by the app.
create table public.activity (
  like private.synced_row including all,
  item_type text check (item_type in ('goals', 'plans', 'milestones', 'tasks', 'habits', 'routines',
    'check_ins', 'journal_entries', 'badges_earned')),
  item_id uuid,
  goal_id uuid,
  action text check (action ~ '^[a-z][a-z0-9_]{0,59}$'),
  detail jsonb check (octet_length(detail::text) <= 8000),
  at timestamptz,
  constraint activity_required check (
    purged_at is not null
    or (item_type is not null and item_id is not null and action is not null and at is not null))
);
select private.register_synced_table('activity',
  links => '{"goal_id": "goals"}', fixed => '{item_type,item_id,goal_id,action,detail,at}',
  has_item => true, can_delete => false);

create table public.badges_earned (
  like private.synced_row including all,
  badge_key text check (badge_key ~ '^[a-z][a-z0-9_]{0,59}$'),
  earned_on date,
  detail jsonb check (octet_length(detail::text) <= 8000),
  constraint badges_earned_required check (
    purged_at is not null or (badge_key is not null and earned_on is not null)),
  constraint badges_earned_once unique (user_id, badge_key)
);
select private.register_synced_table('badges_earned', fixed => '{badge_key}', can_delete => false);

create table public.notifications (
  like private.synced_row including all,
  type text check (type ~ '^[a-z][a-z0-9_]{0,59}$'),
  title text check (char_length(title) between 1 and 300),
  item_type text check (item_type in ('goals', 'plans', 'milestones', 'tasks', 'habits', 'routines',
    'check_ins', 'journal_entries', 'badges_earned')),
  item_id uuid,
  read_at timestamptz,
  constraint notifications_required check (
    purged_at is not null or (type is not null and title is not null)),
  constraint notifications_item check ((item_id is null) or (item_type is not null))
);
select private.register_synced_table('notifications', has_item => true);
