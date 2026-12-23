-- Reflection: the daily check-in and the journal.

create table public.check_ins (
  like private.synced_row including all,
  day date,
  mood smallint check (mood between 1 and 5),
  win text check (char_length(win) <= 2000),
  improve text check (char_length(improve) <= 2000),
  top_task_ids uuid[] check (cardinality(top_task_ids) <= 3),
  morning_at timestamptz,
  evening_at timestamptz,
  constraint check_ins_required check (purged_at is not null or day is not null),
  constraint check_ins_once unique (user_id, day)
);
select private.register_synced_table('check_ins', fixed => '{day}');

-- title, body and plain_text are one text. text_change_id is the change that wrote it: a device sends
-- it back as `base` with its next edit, which shows whether another device changed the text since.
create table public.journal_entries (
  like private.synced_row including all,
  goal_id uuid,
  day date,
  kind text default 'daily' check (kind in ('daily', 'reflection')),
  title text check (char_length(title) <= 300),
  body jsonb check (octet_length(body::text) <= 500000),
  plain_text text check (char_length(plain_text) <= 100000),
  mood smallint check (mood between 1 and 5),
  conflict_of uuid,
  text_change_id uuid,
  constraint journal_entries_required check (
    purged_at is not null or (day is not null and kind is not null))
);
select private.register_synced_table('journal_entries',
  parents => '{"goal_id": "goals"}', links => '{"conflict_of": "journal_entries"}',
  server_only => '{conflict_of,text_change_id}');

create table public.tags (
  like private.synced_row including all,
  name text check (char_length(name) between 1 and 60),
  constraint tags_required check (purged_at is not null or name is not null)
);
select private.register_synced_table('tags');

create table public.journal_entry_tags (
  like private.synced_row including all,
  entry_id uuid,
  tag_id uuid,
  constraint journal_entry_tags_required check (
    purged_at is not null or (entry_id is not null and tag_id is not null)),
  constraint journal_entry_tags_once unique (user_id, entry_id, tag_id)
);
select private.register_synced_table('journal_entry_tags',
  owners => '{"entry_id": "journal_entries", "tag_id": "tags"}', fixed => '{entry_id,tag_id}');
