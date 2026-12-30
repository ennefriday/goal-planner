# Goalwren database

The rules are in `docs/DATABASE.md`, `docs/SYNC.md` and `docs/DOMAIN-RULES.md`. This file covers the
format the app uses and how to work on the database.

## apply_changes(changes)

`changes` is a list of outbox entries, oldest first. At most 500 entries and 4 MB a call.

```json
[{
  "id": "change id, a uuid made once and never reused",
  "table": "tasks",
  "row_id": "uuid",
  "edited_at": "2026-12-23T10:00:00.000Z",
  "fields": { "title": "Buy shoes", "due_date": "2027-01-05" },
  "base": "journal text only, see below"
}]
```

- `fields` holds only what changed. A new row needs its required fields. Anything the server sets
  (`user_id`, `rev`, `created_at` and so on) is refused.
- Delete: `{"deleted_at": "<any time>"}`. Restore: `{"deleted_at": null}`. The server uses the edit time.
- Dates are `2026-12-23`, times of day `06:00`, exact times ISO with `Z` or an offset.

**All saved:**

```json
{ "ok": true, "rev": 57, "server_time": "...",
  "results": [{ "index": 0, "change_id": "...", "status": "applied", "copy_id": "..." }] }
```

Every entry can leave the outbox, whatever its status:

| Status | Meaning |
|---|---|
| `applied` | Saved. `copy_id` is there when a journal "other version" was written |
| `outdated` | Later edits already exist for all its fields |
| `repeat` | Handled before |
| `gone` | The item was removed for good. The marker comes with the next pull |

**Nothing saved, because some changes are bad:**

```json
{ "ok": false, "rev": 56, "server_time": "...",
  "failed": [{ "index": 3, "change_id": "...", "table": "tasks", "row_id": "...",
               "code": "bad_value", "field": "status" }] }
```

Set aside every change in `failed` and send the rest again. All bad changes are named at once. Later
changes to a row whose creation was set aside must wait with it. The answer never repeats what the user
wrote, so it is safe in a crash report.

| Code | Meaning |
|---|---|
| `bad_change` | The entry itself is malformed |
| `unknown_table`, `unknown_field` | Not something the app may write |
| `bad_value` | Wrong kind, not allowed, or too long |
| `missing_field` | A required field is empty, or the row was never created |
| `missing_link` | It links to a row that doesn't exist |
| `two_parents` | More than one parent in one change |
| `fixed_field` | This field can't change after creation, such as the day of a log |
| `duplicate` | Another id already holds this habit and day, badge, type and so on (see "Fixed ids") |
| `incomplete_text` | Journal title, body and plain text must come together |
| `change_id_reused` | This change id was used for something else |
| `restored` | The database was put back from a backup, and the device doesn't know it yet. See below |
| `account_full` | The account holds 25 MB, and this change adds more than 100 bytes. The same change is accepted once there is room |

**Errors** (the call fails, nothing is saved): `not_signed_in`, `account_gone`, `batch_too_large`,
`bad_batch`. Keep the outbox. Retry any other error later.

### Rules for the app

- Once an entry has been sent, never alter it. Later edits become a new entry with a new id.
- One row a day only works if both devices make the same id. The same goes for schedules, badges and a few
  others. `docs/DATABASE.md` lists what each id is built from, under "Fixed ids".
- The parent columns (`goal_id`, `plan_id`, `milestone_id`, `task_id`) are one value. Send the new one.
  The server empties the others.
- A change of `status` to `ended`, or of a schedule's `type`, always brings the details it needs, even if they
  did not change (see "Complete schedules" in `docs/DATABASE.md`). Without them the answer is
  `missing_field` with the field's name. The server empties details that no longer apply. Empty them on the
  device too.
- Journal text: send `title`, `body` and `plain_text` together. `base` is the `text_change_id` the entry had
  before this edit. On the device, set `text_change_id` to the new change id after each text edit.
- Times come back in Postgres style: `06:00:00`, and `+00:00` instead of `Z`. Compare them as times, not
  as text.

## pull_changes(since, max_rows)

```json
{ "rows": [{ "table": "tasks", "row": { "id": "...", "rev": 57 } }],
  "rev": 57, "more": false, "reset": false, "server_time": "..." }
```

Save the rows and `rev` together, then ask again from `rev` while `more` is true. A row with `purged_at`
has nothing else in it: delete it on the device. A page has at most 1,000 rows (500 unless asked), and about 2 MB.

The answer also has `restores`, a list of moments, and `restored_rev`. They are empty and `null` in a database that was never
restored. `reset` means that the
server is behind this device. In both cases, see below.

## After a restore

`private.mark_restored()` is the last step of `apps/backup/restore/restore.sql`. The rules are in `docs/SYNC.md`, "After a
restore". Four optional keys of a change belong to it:

| Key | Meaning |
|---|---|
| `restored` | The last of `restores` the device knows of, or `null`. If there is a newer one, every change is refused with `restored`, and nothing is saved. Without the key nothing is checked, as for older apps |
| `again` | `true` for what the server had before it was restored. `{"deleted_at"}` for an unknown row then leaves its marker and answers `gone` |
| `text_id` | Only with `again` and journal text: the change that first wrote this text. The entry gets it back as `text_change_id` |
| `line` | Only with `text_id`: the last restore the device knew of when it had this text, or `null` |

After a restore done in any other way, run `select private.mark_restored();` in the SQL editor.

The first call by a new user makes the profile and the ten life areas. This is not done by a trigger on
`auth.users`, because an error there would block sign-up itself.

## Other functions

- `account_room()`: `{ "used": 1234567, "limit": 25000000 }`, in bytes.
- `empty_trash()`: purges everything in the trash now, except life areas. The markers come with the next pull.
- `delete_account()`: removes the signed-in user and everything they have. `sign_in_again` (HTTP 403) when this session
  didn't sign in within the last ten minutes. Then nothing was removed. An app from before this rule says "Something went
  wrong on our side". Signing out and in again helps there.
- `purge_trash()`: called by the database's own clock (`pg_cron`, the job `purge-trash`) once an hour, for up to 100
  accounts each time. Returns `{ "users", "failed", "more" }`. What each run did stands in `cron.job_run_details`.
- `private.recount_accounts()`: also once an hour (the job `recount-accounts`). Puts right how much is counted for up to 20
  accounts.

**For the owner**, in the SQL editor:

```sql
-- The fullest accounts, and the whole database, which may hold 500 MB on the free plan
select user_id, pg_size_pretty(bytes) as used from private.account_use order by bytes desc limit 10;
select pg_size_pretty(pg_database_size(current_database()));
-- More room for one account
update private.account_use set max_bytes = 50000000 where user_id = '...';
```

## Push

What the app sends is kept only until it is due. The plan is in `docs/NOTIFICATIONS.md`, and what a phone receives is in
`apps/worker/README.md`. None of this is synced, and nothing here can be read back.

**For the signed-in user:**

| Function | Job |
|---|---|
| `save_push_plan(device uuid, platform text, token text, items jsonb)` | Replaces this device's list. An empty list keeps the device, so it still hears what was done elsewhere |
| `drop_push_plan(device uuid)` | Removes the device. For signing out |
| `tell_devices(device uuid, done jsonb)` | Something was done on `device`. Returns how many other phones will hear it |

```json
{ "device": "uuid, made on the device", "platform": "android", "token": "from Firebase",
  "items": [{ "id": 123456, "at": "2027-01-02T06:00:00.000Z", "title": "Run", "body": "", "category": "reminders",
              "buttons": "reminder",
              "slots": [{ "type": "habit", "id": "uuid", "day": "2027-01-02", "time": "06:00" }] }] }
```

- `platform` is `android` or `web`. `token` has at most 4,096 characters. It belongs to one device of one account: saving
  it takes it away from any other.
- `buttons` may be left out, and so may a slot's `id`. Everything else is needed, except that `body` may be empty.
- At most 200 items and 200 KB. A title is cut at 200 characters, a body at 1,000 and `slots` at 30. Unknown fields are
  left out.
- An item whose moment has passed is left out, unless it was still waiting to be sent.
- `done` holds at most 100 slots with `type` and at least one of `id` and `day`: `[{ "type": "habit", "id": "uuid",
  "day": "2027-01-02" }]`. What is left out matches anything, so without `time` it means every reminder of that day.
  Matching reminders also leave the lists of all other devices. An item goes when all of its slots are done.
- `device` may be one that never saved a plan, such as a Windows computer.
- An account keeps ten devices. The one that was away the longest makes room.

| Error | Meaning |
|---|---|
| `not_signed_in`, `account_gone` | As above |
| `bad_device`, `bad_items`, `too_large` | Nothing was saved. Sending the same again won't help |
| `too_often` (HTTP 429) | More than 60 saves or 300 tellings in an hour, over all devices. Try again later |

**For the Worker**, with the publishable key and its own secret. A wrong secret always gets `not_allowed`:

| Function | Job |
|---|---|
| `take_pushes(secret, max_pushes, platforms)` | What is due now, 40 unless asked and at most 200. `platforms` is `{android}` unless asked |
| `report_pushes(secret, results)` | What came of it |

- Accounts take turns: each gets one push, then each a second one, until the turn is full. The oldest goes first, and
  whoever is alone gets the whole turn. One device gets at most 20 in a turn.
- What was taken is not handed out again until it is reported, or two minutes have passed. After failures it takes 4, 8
  and then 16 minutes.
- What was due more than four hours ago is dropped. So is what was done elsewhere, four hours after it was told.
- The exact format is written above each function in `migrations/20261224190000_push.sql`. `take_pushes` itself is now in
  `migrations/20261230140000_push_turns.sql`.

**For the owner**, only in the SQL editor: `select private.new_push_secret();` shows a new secret once, and ends the old
one.

## The nightly backup

Its code is in `apps/backup`, and the owner's steps are in `docs/RELEASE.md`. It signs in as `goalwren_backup`, a login that may
read everything and change nothing. `select private.new_backup_login();` makes it and shows its password once. Again, the new
password ends the old one.

Realtime: listen to `user_sync`. It carries only the change number.

## Changing the database

1. Add a migration. Never edit one that has been deployed.
2. New table: `create table public.x (like private.synced_row including all, ...)`, then
   `select private.register_synced_table('x', ...)`. That adds the owner key, links, indexes and access
   rules, and lets `apply_changes` accept it. New column: add it, then run the same call again.
   For a new table also `select private.count_table('x')`, so that it counts towards the account's limit.
3. Add the table to `tests/helpers/test_tools.sql` (a sample row) and `tests/access.test.sql`. The tests
   fail until you do.

## Tests

```
sudo apt-get install -y postgresql-16 postgresql-16-pgtap
supabase/tests/run.sh
```

It starts its own Postgres in a temporary folder and removes it afterwards. The files in `tests/helpers`
stand in for Supabase and must never run on a real project.
