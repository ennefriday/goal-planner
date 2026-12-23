# Database

Postgres on Supabase. The device keeps the same tables in Dexie.

## On every user table

| Column | Meaning |
|---|---|
| `id` uuid | Made on the device |
| `user_id` uuid | Owner. Filled in by the server from the login, never trusted from the app |
| `created_at`, `updated_at` | Exact times |
| `field_times` jsonb | When each field was last edited, used to settle conflicts |
| `deleted_at` | Set when in trash |
| `purged_at` | Set when removed for good. Contents are cleared, and an empty marker remains for other devices |
| `rev` bigint | The user's change number, set by the server |

Tables below list only their own columns.

## Tables

**Account**

| Table | Main columns |
|---|---|
| `profiles` | display_name, theme, week_start, day_ends_at, time_zone, onboarding_step, onboarding_done_at |
| `notification_settings` | one row per type: enabled, time, follow_ups, channels; plus quiet hours |
| `devices` | platform, push_token, app_version, last_seen_at |
| `user_sync` | rev (the user's latest change number). Not synced itself |

**Goals**

| Table | Main columns |
|---|---|
| `categories` | name, icon, color, sort, is_default |
| `goals` | title, why, notes, category_id, status, progress_mode, number_start, number_target, number_unit, manual_progress, start_date, target_date, completed_at, archived_at, sort |
| `goal_updates` | goal_id, value, day, note (for number goals) |
| `goal_progress_days` | goal_id, day, percent (one per goal per day) |
| `plans` | goal_id, title, notes, status, start_date, end_date, sort |
| `milestones` | goal_id or plan_id, title, status, due_date, manual_progress, completed_at, sort |
| `tasks` | goal_id, plan_id or milestone_id, title, notes, status, priority, due_date, due_time, duration_min, reminder_at, completed_at, completed_day, sort |
| `checklist_items` | task_id, title, done, sort |

**Habits**

| Table | Main columns |
|---|---|
| `habits` | goal_id, plan_id, milestone_id or task_id, name, icon, color, kind, unit, status, ended_on, archived_at, sort |
| `habit_schedules` | habit_id, starts_on, type, weekdays, times_per_period, every_n_days, anchor_on (where an every-N-days cycle counts from), target_amount, week_start |
| `habit_times` | habit_id, time, follow_ups |
| `habit_pauses` | habit_id, starts_on, ends_on |
| `habit_logs` | habit_id, day, amount, done, logged_at, time_zone |
| `routines` | goal_id, name, icon, schedule fields, time, sort |
| `routine_steps` | routine_id, habit_id or title, sort |
| `routine_runs` | routine_id, day, step_states, completed_at |

**Reflection**

| Table | Main columns |
|---|---|
| `check_ins` | day, mood, win, improve, top_task_ids, morning_at, evening_at |
| `journal_entries` | day, kind, title, body (Tiptap JSON), plain_text, mood, goal_id, conflict_of |
| `tags`, `journal_entry_tags` | name; entry_id, tag_id |

**History and rewards**

| Table | Main columns |
|---|---|
| `activity` | item_type, item_id, goal_id, action, detail, at. Added to, never edited |
| `badges_earned` | badge_key, earned_on, detail |
| `notifications` | type, title, item_type, item_id, read_at (the in-app list) |

## Links

- A row has at most one parent set. A database check enforces it.
- Links use the pair `(user_id, id)`, so an item can't be linked to another user's item even if the
  app has a bug.

## One row per day

`habit_logs`, `check_ins`, `routine_runs` and `goal_progress_days` build their `id` from the parent id
and the day. Two offline devices ticking the same habit on the same day create the same row, not two.

## History that stays true

- A schedule change adds a `habit_schedules` row. Old rows are not edited.
- `goal_progress_days` keeps past progress after later edits.
- `activity` keeps the item's name at that moment.

## Access rules

- Row Level Security is on for every table. A user can read and write only rows with their own `user_id`.
- People who are not signed in can reach nothing.
- The app uses only the public key. The secret service key exists only in the Worker.
- The app may read its rows directly, but can write only through `apply_changes`. This way every change gets
  a `rev`, and no device can miss it.
- `field_times`, `rev`, `purged_at` and `user_id` are set inside database functions. The app sends an edit time,
  and the function checks it first (see `SYNC.md`).
- pgTAP tests run in CI for every table: user B can't read, add, change, delete or link to user A's rows.
  CI fails if a new table has no such test.

## Database functions

| Function | Job |
|---|---|
| `apply_changes(changes)` | Applies a batch in one step: all of it or none |
| `pull_changes(since, limit)` | Returns the user's rows changed after a number |
| `purge_trash()` | Daily: applies the 30-day rules in `DOMAIN-RULES.md` |
| `delete_account()` | Removes everything for the signed-in user |

## Changing the database

Installed apps can be old, so changes only add: new tables, new optional columns. Removing or renaming
waits until no supported version uses the old one. The app checks a minimum version and asks to update.
