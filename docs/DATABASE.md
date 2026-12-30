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

Fixed values are the same words and numbers as in `packages/domain`: schedule types are `daily`, `weekdays`,
`weekly`, `monthly` and `every_n_days`, weeks start on `monday` or `sunday`, and weekdays run from 0 (Sunday)
to 6 (Saturday).

## Tables

**Account**

| Table | Main columns |
|---|---|
| `profiles` | display_name, theme, week_start, day_ends_at, time_zone, onboarding_step, onboarding_done_at, news_seen_at (when the bell was last opened) |
| `notification_settings` | one row per type: enabled, time, follow_ups, channels. The row of type `all` is the main switch and holds the quiet hours: quiet_from, quiet_to. The row `habits` holds the general habit reminder's time and the usual follow-ups |
| `devices` | platform, push_token, app_version, last_seen_at |
| `user_sync` | rev (the user's latest change number). Not synced itself |

**Goals**

| Table | Main columns |
|---|---|
| `categories` | name, icon, color, sort, is_default |
| `goals` | title, why, notes, category_id, color (its own, empty is its area's), status, progress_mode, number_start, number_target, number_unit, manual_progress, start_date, target_date, completed_at, archived_at, sort |
| `goal_updates` | goal_id, value, day, note (for number goals) |
| `goal_progress_days` | goal_id, day, percent (one per goal per day) |
| `plans` | goal_id, title, notes, status, start_date, end_date, sort |
| `milestones` | goal_id or plan_id, title, status, due_date, manual_progress, completed_at, sort |
| `tasks` | goal_id, plan_id or milestone_id, category_id, title, notes, status, priority, due_date, due_time, duration_min, remind (empty: at its time), reminder_at (for a chosen moment), completed_at, completed_day, sort |
| `checklist_items` | task_id, title, done, sort |

**Habits**

| Table | Main columns |
|---|---|
| `habits` | goal_id, plan_id, milestone_id or task_id, category_id, name, icon, kind, unit, step (what one tap adds, empty is 1), status, ended_on, archived_at, sort |
| `habit_schedules` | habit_id, starts_on, type, weekdays, times_per_period, every_n_days, anchor_on (where an every-N-days cycle counts from), target_amount, week_start |
| `habit_times` | habit_id, time, follow_ups |
| `habit_pauses` | habit_id, starts_on, ends_on |
| `habit_logs` | habit_id, day, amount, done, logged_at, time_zone |
| `routines` | goal_id, name, icon, starts_on, type, weekdays, times_per_period, every_n_days, anchor_on, week_start, time, sort |
| `routine_steps` | routine_id, habit_id or title, sort |
| `routine_runs` | routine_id, day, step_states, completed_at |

**Reflection**

| Table | Main columns |
|---|---|
| `check_ins` | day, mood, win, improve, top_task_ids, morning_at, evening_at |
| `journal_entries` | day, kind, title, body (Tiptap JSON), plain_text, mood, goal_id, conflict_of, text_change_id |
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
- `category_id` on a task or habit is the life area of a standalone item. When the item belongs to a goal,
  the goal's area is used and this one is ignored. The colour comes from the area, unless the goal has a `color` of its
  own. `placesIn` in `packages/data/src/tree.ts` is the one place that decides.
- A deleted life area is never purged (`purge_trash` skips `categories`), so what is in it keeps its colour. The app
  shows that colour and leaves the area out of every list.
- When a goal is removed for good, the tasks and habits that were anywhere under it and have no area of their own
  get the goal's area, so they stay where they were. A colour of the goal's own goes with it. An area the user chose always stays.

## Fixed ids

Some things may exist only once. Their `id` is built from what makes them unique, so two offline devices
create the same row, not two, and the latest edit wins. The database refuses a second one under another id.

| Table | Id is built from |
|---|---|
| `habit_logs` | habit and day |
| `habit_schedules` | habit and starts_on |
| `routine_runs` | routine and day |
| `goal_progress_days` | goal and day |
| `check_ins` | user and day |
| `notification_settings` | user and type |
| `badges_earned` | user and badge_key |
| `journal_entry_tags` | entry and tag |
| `profiles` | the user's id itself |

A tag taken off an entry keeps its `journal_entry_tags` row, marked as deleted, for as long as the entry and the tag
both exist. A purged row can't come back under the same id, so the tag could never be put on that entry again.

## Complete schedules

In `habit_schedules` and `routines`, each type has its own details, and only those. An incomplete schedule is
refused.

| Type | Needs |
|---|---|
| `daily` | nothing more |
| `weekdays` | weekdays: at least one, no repeats |
| `weekly`, `monthly` | times_per_period |
| `every_n_days` | every_n_days and anchor_on |

A change of type always sends its details with it, even if they are the same as before. The server empties the
details of the old type. That way two devices can both change a schedule offline and the result is still
complete. `ended_on` and the status `ended` of a habit work the same way.

## Journal text

`title`, `body` and `plain_text` are one text. `text_change_id` is the change that wrote it. A device sends it
back with its next edit, so the server can tell whether another device changed the text in between, and
keep both versions if so (see `SYNC.md`).

The other version is an entry whose `conflict_of` names the first one. "Keep both" clears `conflict_of`, and from then
on the two have nothing to do with each other.

## History that stays true

- A schedule change adds a `habit_schedules` row. Only a second change with the same start edits that row.
- `goal_progress_days` keeps past progress after later edits.
- `activity` keeps the item's name at that moment, until the item is purged: then the line stays without the name. A badge
  loses the name of a purged habit as well.

## Access rules

- Row Level Security is on for every table. A user can read only rows with their own `user_id`.
- People who are not signed in can reach nothing.
- The app uses only the public key, and so does the Worker. The secret service key is in neither.
- The Worker can't read or write any table. It has a secret of its own that opens `take_pushes` and `report_pushes`, and
  the database keeps only that secret's hash. No synced table is touched, so no device can miss a change.
- The app may read its rows directly, but can write only through `apply_changes`. This way every change gets
  a `rev`, and no device can miss it.
- `field_times`, `rev`, `purged_at` and `user_id` are set inside database functions. The app sends an edit time,
  and the function checks it first (see `SYNC.md`).
- Deleting the account needs a password, a code or Google from the last ten minutes. The database reads that from `amr`
  in the access token, which Supabase signs. A renewed session keeps its old time there, so a changed app can't fake it.
- pgTAP tests run in CI for every table: user B can't read, add, change, delete or link to user A's rows.
  CI fails if a new table has no such test.

## How much an account may hold

25 MB (25,000,000 bytes). The free plan holds 500 MB in all, so no single account may fill it. Someone who ticks eight
habits, finishes three tasks and writes a check-in and a journal entry every day needs about 5 MB a year.

- **What counts:** everything in a row as text, the names of its fields included, and 100 bytes for the row itself. Each
  handled change counts 140 bytes for the 200 days it is remembered. So nothing is free: not an empty value, not a row in
  the trash, not the marker of a purged one. What only the sync needs (`field_times`, `rev`) is left out. On the disk an
  account takes at most about twice what is counted.
- **How:** triggers on every synced table add what a write changes. The sum goes into `private.account_use` once per
  transaction, so `apply_changes` never adds up what is there. Once an hour, up to 20 accounts that were not counted for a
  day are added up anew.
- **At the limit** a change that adds more than 100 bytes is refused with `account_full`, that change alone. A new row
  always adds more. Finishing, moving, renaming, shortening, deleting and restoring still work.
- **2 MB further** only two things are left: making things shorter, and moving them to the trash, so that there is always a
  way out. Not even endless small changes fill the database.
- **Room comes back** when texts get shorter, when the trash is purged after 30 days, or at once with `empty_trash()`.

Measured on 2026-12-30 with a made-up account of 58,000 rows, twice the limit (medians):

| `apply_changes` with | Before | With the count |
|---|---|---|
| One tick | 0.97 ms | 1.16 ms |
| 500 edits | 278 ms | 358 ms |
| 500 new tasks | 259 ms | 324 ms |

Adding up that account takes about 400 ms, which is why it isn't done each time.

Not counted: the push plans, at most 200 KB for each of ten devices.

## The private schema

`private` holds the inner parts: helper functions, the list of tables and fields `apply_changes` accepts, and
`applied_changes`. The API never exposes it.

`applied_changes` keeps the id of every handled change for 200 days, a little longer than a device may stay
away. That is how a repeat is recognised when the first answer was lost.

`returned_texts` keeps, after a restore from a backup, the newest journal text that devices brought back for an entry (`SYNC.md`, "After
a restore").

`account_use` holds how much each account uses, its own limit, and when it was last added up.

Three tables there are for push (`NOTIFICATIONS.md`). They are not synced, and the API can't read them, not even for their
owner. Deleting the account empties them.

| Table | Holds |
|---|---|
| `push_devices` | One row per device: platform, token, the list of what to send, what was done elsewhere, and the next moment |
| `push_use` | How often an account saved in the last hour, to stop floods |
| `push_secret` | The hash of the Worker's secret. One row |

The synced table `devices` only says that a device is in use, and which kind it is. Each device writes to it once a day.
Its `push_token` stays empty: the address is nobody else's business.

## Database functions

| Function | Job |
|---|---|
| `apply_changes(changes)` | Applies a batch in one step: all of it or none |
| `pull_changes(since, limit)` | Returns the user's rows changed after a number |
| `purge_trash()` | Every hour, by the database's own clock: applies the 30-day rules in `DOMAIN-RULES.md` |
| `empty_trash()` | Purges the signed-in user's trash now |
| `account_room()` | How much the signed-in user's account holds, and how much it may |
| `private.recount_accounts()` | Every hour, by the database's own clock: puts the counts right |
| `delete_account()` | Removes everything for the signed-in user, if they signed in within the last ten minutes |
| `save_push_plan(device, platform, token, items)` | Keeps what this device wants sent, and when |
| `drop_push_plan(device)` | Forgets this device, when signing out |
| `tell_devices(device, done)` | Tells the user's other phones what was done here |
| `take_pushes(secret, max_pushes, platforms)` | For the Worker: what is due now |
| `report_pushes(secret, results)` | For the Worker: what was sent, and which tokens are no longer good |
| `private.new_push_secret()` | For the owner in the SQL editor: makes the Worker's secret and shows it once |

The profile and the ten life areas are made on the user's first sync. The exact format of each function is
in `supabase/README.md`.

## Changing the database

Installed apps can be old, so changes only add: new tables, new optional columns. Removing or renaming
waits until no supported version uses the old one. The app checks a minimum version and asks to update.

## Export

Settings, Your data makes two files on the device (`packages/data/src/features/export.ts`):
`goalwren-<date>.json` with everything, and `goalwren-journal-<date>.md` with the journal as text, oldest first.

The JSON file:

| Key | Holds |
|---|---|
| `format`, `version`, `exportedAt` | `goalwren-export`, the format's number (now 1), and when it was made |
| `account` | `email`, and `name` if there is one |
| `settings` | `weekStartsOn`, `dayEndsAt` as `02:00`, `timeZone`, `reminders` |
| `areas` | `name`, `icon`, `colour`, `builtIn` |
| `goals`, `goalUpdates`, `goalProgress`, `plans`, `milestones` | As the tables above, with camelCase names. A goal's own `color` is `colour`, as in `areas` |
| `tasks` | Each with its `checklist` |
| `habits` | Each with its `schedules`, `times`, `pauses` and `log` |
| `routines` | Each with its `steps` and `runs` |
| `checkIns` | One per day |
| `journal` | Each entry with `text`, `formatted` (the editor's document) and `tags` |
| `history`, `badges` | What happened when, and the badges earned |

- Items link to each other by `id`, `goalId`, `planId`, `milestoneId`, `taskId`, `categoryId`, `habitId`.
- Empty fields are left out. An item with `deletedAt` was in the trash.
- Never in it: sync numbers, what waits to be sent, devices, the login session or the journal PIN.
- With a journal lock, the PIN or fingerprint is asked every time.
- A renamed or removed key, or a changed meaning, raises `version`. A new key doesn't.
