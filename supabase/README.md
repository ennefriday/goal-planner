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
has nothing else in it: delete it on the device. `reset` means the server is behind this device (a
restored backup): send the outbox, then download again from 0. A page has at most 1,000 rows (500 unless
asked), and about 2 MB.

The first call by a new user makes the profile and the ten life areas. This is not done by a trigger on
`auth.users`, because an error there would block sign-up itself.

## Other functions

- `delete_account()`: removes the signed-in user and everything they have.
- `purge_trash()`: for the Worker, daily. Returns `{ "users", "failed", "more" }`. Call again while `more`
  is true. Report `failed` if it is not 0.

Realtime: listen to `user_sync`. It carries only the change number.

## Changing the database

1. Add a migration. Never edit one that has been deployed.
2. New table: `create table public.x (like private.synced_row including all, ...)`, then
   `select private.register_synced_table('x', ...)`. That adds the owner key, links, indexes and access
   rules, and lets `apply_changes` accept it. New column: add it, then run the same call again.
3. Add the table to `tests/helpers/test_tools.sql` (a sample row) and `tests/access.test.sql`. The tests
   fail until you do.

## Tests

```
sudo apt-get install -y postgresql-16 postgresql-16-pgtap
supabase/tests/run.sh
```

It starts its own Postgres in a temporary folder and removes it afterwards. The files in `tests/helpers`
stand in for Supabase and must never run on a real project.
