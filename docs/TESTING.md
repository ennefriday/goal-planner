# Testing

What must pass before a phase is done, and how to run it.

## Before a phase is done

1. "All checks" is green on GitHub, on exactly the commit that goes to `main`.
2. It works offline, syncs, and works in both themes.
3. The user has used it on their phone. What only a real device can show is in `SECURITY.md`, "Still to try on real devices",
   and in `DEVICES.md`.

A test that fails is never skipped or switched off to get to green. Either the app is wrong or the test is, and the commit says
which.

## The checks

| Check | Proves | Run it |
|---|---|---|
| Style and code rules | Formatting, common mistakes, and no database or server library in screens | `pnpm check` |
| Types | Everything fits together | `pnpm types` |
| Logic | Dates, streaks, progress, schedules, sync, reminders, colours and their contrast | `pnpm test` |
| Database | One user can't reach another's things, limits, deleting, erasing | `supabase/tests/run.sh` |
| Sync with a real database | Two devices settle, nothing arrives twice, a restore loses nothing | `pnpm --filter @goalwren/data test:db` |
| Push and backups with a real database | Who gets a push and when, a backup can be opened and restored | `pnpm --filter @goalwren/worker test:db`, `pnpm --filter @goalwren/backup test:db` |
| Screens | Whole tasks from start to end, on a phone and a computer screen, both themes, keyboard, screen readers, reduced motion | `pnpm e2e` |
| Web version | Home screen, offline, new versions, push, the security policy | `pnpm --filter @goalwren/app e2e:web` |
| Landing page | Every section, the form, the downloads, in Chrome's and Safari's engine | `pnpm --filter @goalwren/landing e2e` |
| Emulated phone | On Android 14: opens, signs in, goes back, ticks, reminds with the app closed | `pnpm --filter @goalwren/app e2e:android` |
| Android's own code | Push, reminders and crash notes | `./gradlew :app:testDebugUnitTest` in `apps/app/android` |
| Windows | Its own code, the installer, and a reminder with the app closed | GitHub only |

The database checks need PostgreSQL 16 with pgTAP and pg_cron, and `age` for the backups. `.github/workflows/ci.yml` shows how
they are installed. The emulated phone needs a running Android emulator with the test app's APK.

For a part of the screens, name it: `pnpm --filter @goalwren/app e2e e2e/habits`. With another copy of the project running, set
`E2E_APP_PORT` and `E2E_GALLERY_PORT`.

## How tests are written

- **Logic first:** dates, streaks and sync get their test before the code.
- **By what a person sees:** a test looks for a button by its name, not by its place in the code.
- **No real service, ever:** `e2e/fake-supabase.ts` stands in for the server and `e2e/fake-push.ts` for Firebase. No test needs a
  key.
- **A fixed clock** wherever a day matters, and several time zones for the date rules.
- **A bug gets a test** that fails before the fix.
- **Row Level Security:** a new user table without a test for a second user fails the database check.

## Speed

`SPEED=7 pnpm --filter @goalwren/app e2e --project=phone --workers=1 e2e/speed.spec.ts` measures the app with three years of
history on a processor slowed down seven times. It measures and never fails by itself. The limits are in `RELEASE.md`, and the last
result is in `PROGRESS.md`. Run it alone, because anything beside it makes the numbers worse.
