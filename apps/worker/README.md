# The Worker

Wakes every minute on Cloudflare, takes from the database what is due, and sends it through Firebase. It decides nothing:
the app plans, the database keeps, this sends. Why and for what is in `docs/NOTIFICATIONS.md`, the database functions are
in `supabase/README.md`, and what the owner sets up is in `docs/setup/push.md`.

## What a phone receives

The Android app and the web version's service worker (`apps/app/web/worker`) are built from this section. Change them
together.

Every push is a Firebase **data message**, never one that Firebase shows by itself. All values are text.

**A notification to show.** High priority. It lives until four hours after its moment.

| Key | Holds |
|---|---|
| `v` | `1`. A phone ignores a version it doesn't know |
| `kind` | `show` |
| `user` | Id of the account it is for. Ignore it unless this account is signed in |
| `id` | The notification's number, 1 to 2147483647. The same number replaces, so one that comes twice shows once |
| `at` | The moment it was planned for, `2027-01-02T06:00:00.000Z` |
| `title` | At most 400 bytes |
| `body` | Can be empty |
| `category` | The Android channel, as the app gave it |
| `buttons` | The set of buttons, as the app gave it. Left out when there are none |
| `slots` | What it is about, as JSON: `[{"type":"habit","id":"<uuid>","day":"2027-01-02","time":"06:00"}]`. 1 to 30. `id` is left out where there is none |

**Reminders to take away**, because the thing was done on another device. Normal priority, so a sleeping phone may get it
later. It lives four hours.

| Key | Holds |
|---|---|
| `v` | `1` |
| `kind` | `clear` |
| `user` | As above |
| `slots` | JSON, 1 to 25: `[{"type":"habit","id":"<uuid>","day":"2027-01-02"}]` |

In a `clear`, a slot has `type` and at least one of `id` and `day`. **A field that is left out matches anything.** A
notification loses the slots that match, and goes when it has none left. That holds for those on the screen and for those
still planned on the phone.

- A slot of the type `test` is from the test in Settings. The phone shows it at any time. The other types it shows only when
  it didn't set them itself (`docs/NOTIFICATIONS.md`, "One plan, two halves").
- **An iPhone** gets only `show`, because a browser must show something for every push. It is the same message, with at
  most 200 bytes of `title`, 500 of `body` and 15 slots, and with `webpush` in place of `android`: `Urgency: high`.
- The order of the keys, of the slots' fields and of the messages means nothing. Ignore a key or a `kind` you don't know.
- All of it together is at most 4,000 bytes, because Firebase allows 4,096. A longer `title` or `body` is cut and ends
  with `…`. `slots` are never cut.

## What becomes of a push

| Firebase says | Then |
|---|---|
| Sent | It leaves the list |
| `UNREGISTERED`, or `INVALID_ARGUMENT` about the token | The device is removed. It comes back when the app next saves its plan |
| Any other `INVALID_ARGUMENT` | It leaves the list, because it would never work |
| `SENDER_ID_MISMATCH` | Tried again. The key is from another Firebase project, and the phones are fine |
| `THIRD_PARTY_AUTH_ERROR` | Tried again. Only iPhones are affected: the web push certificate in Firebase is missing or was replaced |
| 401 or 403 | Tried again, and the others still get theirs. If five accounts in a row are refused, or nothing at all gets through, it is the key: the run stops and says so in the log |
| Too many, an error of theirs, no answer | Tried again after 2 minutes, then 4, 8 and 16, until four hours after its moment |

If the Worker dies half way, the database hands the same out again after two minutes.

## Limits

- A run sends at most `SENDS_PER_RUN` (in `wrangler.jsonc`), now 40. With the rest that is 44 outside requests or fewer.
  The free plan allows 50. What is left over goes a minute later.
- When more is due than fits, accounts take turns, so one with very many reminders holds up nobody else.
- The free plan also allows 10 ms of processor time. Measured on this project's machine, the Worker's own code takes about
  3 ms for 40 pushes. Cloudflare counts a little of the sending too, so look at **CPU time** in its dashboard once there
  are many users, and lower the number if runs end with "Exceeded CPU".
- On the paid plan, set `SENDS_PER_RUN` to `2000`. No code changes.

## Secrets and logs

`PUSH_SECRET` opens `take_pushes` and `report_pushes`, and nothing else. `FCM_SERVICE_ACCOUNT` is the service account's
whole JSON file. Both are set in Cloudflare only. A deployment keeps them.

Logs hold a fixed sentence, counts and error codes. Everything goes through `src/log.ts`, and a test checks every line
that any test logs.

## Work on it

```bash
pnpm vitest run apps/worker               # with a made-up Supabase, Google and Firebase
pnpm --filter @goalwren/worker test:db    # with the real SQL, needs postgresql-16
pnpm --filter @goalwren/worker run build  # bundles it, sends nothing
```

GitHub deploys it from `main` after all checks pass (`.github/workflows/ci.yml`).
