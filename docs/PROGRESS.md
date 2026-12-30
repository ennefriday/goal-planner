# Progress

Last updated: 2026-12-30

## Now

Phases 0 to 9 are built, and most of Phase 10, the release. They are done once the user has used them on their phone
(`ROADMAP.md`). The user has a Samsung Galaxy A04e with Android 14, a Windows computer and an iPhone.

| Work | State |
|---|---|
| Release plan (Phase 10, `RELEASE.md`) | Approved by the user on 2026-12-30 |
| Security reviews of the database, the apps and the servers, with every fix (`SECURITY.md`) | Done, live since 2026-12-30. Some parts still need real devices, listed there |
| Password or code before an account is deleted, 25 MB for each account | Done, live |
| Nightly locked backups, and devices that send again after a restore | Built and tested. The first real backup needs the user's keys (`RELEASE.md`, "Setting up the backups") |
| Release button, signing, version 1.0.0, the line about a new version | Built, never pressed yet. Needs the user's keys (`setup/github.md`, `setup/android.md`, `setup/windows.md`) |
| Crash reports that ask first | Built and tested, switched off until there is a Sentry address (`setup/crash-reports.md`). No real report has been sent |
| Speed with three years of history | Measured on a slowed-down processor, see "Known bugs". Needs the user's phone |
| The app on an emulated Android 14 | Tried with every change: opens, signs in, goes back, ticks, and reminds with the app closed |
| Next.js removed, new workspace set up | Done |
| Design tokens in both themes, tested against `DESIGN.md` | Done |
| App shell: tabs, sidebar, theme setting | Done |
| Date rules (local day, late-night day end), tested in three time zones | Done |
| Automatic checks on GitHub | Done |
| Schedule, streak, consistency and goal progress logic (from Phases 2 and 3) | Done |
| Android project and test APK | Built by GitHub. The user runs it on their phone |
| Reminder test in Settings, with a checklist in `docs/design/reminder-test.md` | The user says it worked on their phone. Model and Android version not noted yet |
| Base components: buttons, tiles, rows, fields, sheets, toasts and more | Done. See them at `/dev/components` while developing |
| Database, access rules and sync functions (from Phase 1) | Installed on the real Supabase project on 2026-12-23, through `main`. The user created an account there on 2026-12-24 |
| Storage on the device and sync engine (from Phase 1) | Done, tested against the real database code |
| Sign-in, account, sync status and trash (Phase 1) | Built, tested against a copy of Supabase's login. Works with the real project: the user signed in on 2026-12-24, through a password reset |
| Google sign-in (Phase 1) | Built for Android and the web, hidden until there is a client id. Windows comes later |
| Screen plan for Phases 1 and 2 (`SCREENS.md`) | Built |
| Screen plan for Phase 4: check-in, journal, routines (`SCREENS.md`) | Approved by the user on 2026-12-24. Built |
| Every notification on the phone, its settings, and the bell (Phase 7, part 1, plan approved by the user on 2026-12-24) | Built and tested in the browser and on an imitated phone. Needs the user's phone |
| Windows: reminders, window, updates (Phase 8, plan approved by the user on 2026-12-24) | Built. On GitHub's Windows a reminder came with the app closed, and stayed. A click on one needs the user's computer. Updates need the web address and the signing key |
| Keyboard shortcuts and one search for the whole app (Phase 8) | Built and tested in the browser |
| iPhone web version (Phase 8) | Online since 2026-12-30: goalwren-web.ennefriday.workers.dev. Reminders need the Firebase web values. Needs a real iPhone |
| Push (Phase 7, part 2) | Built and tested without a real push. Needs the keys (`setup/push.md`, part 2) and the user's phone |
| Landing page (Phase 9, design approved by the user on 2026-12-25) | Online since 2026-12-30: goalwren-landing.ennefriday.workers.dev. Needs a try on real phones |
| A colour of its own for each goal, asked for by the user on 2026-12-25 | Built and tested in the browser. Needs the user's phone |
| New logo: two corals over two violets, chosen by the user on 2026-12-25 | In the apps, the web version, the emails and the landing page. The user has to paste the two emails into Supabase again |
| Calendar, progress charts and the weekly review (Phase 6, plan approved by the user on 2026-12-24) | Built and tested in the browser. Needs the user's phone |
| Welcome, badges, movement and settings (Phase 5) | Built and tested in the browser. Needs the user's phone |
| Check-in, journal with its lock, and routines (Phase 4) | Built and tested in the browser. Needs the user's phone |
| Goals, plans, milestones, tasks, search, habit links (Phase 3) | Built and tested in the browser. Needs the user's phone |
| Habit reminders with follow-ups (from Phase 2) | Built, see `NOTIFICATIONS.md`. The user says reminders arrive on time with the app closed |
| Today, Habits, one habit, add and edit (from Phase 2) | Built and tested in the browser. Needs the user's phone |
| Windows app and test installer | Built by GitHub, needs a try on a real computer |
| Android signing key | Needs the user |
| Test on a real phone: Google sign-in | Needs the user |

## Finished

- Planning docs approved by the user on 2026-12-23.
- Look chosen: Mosaic. Name chosen: Goalwren.
- Humanizer and taste design skills added.
- Landing page designed as a working prototype. See `LANDING.md`.

## Waiting on the user

| Needed | For |
|---|---|
| The backup key, the private repository and the database address: `RELEASE.md`, "Setting up the backups" | Nightly backups. There are none yet |
| GitHub settings: `setup/github.md`. Then the Android key: `setup/android.md` | Version 1.0.0 |
| Sentry account: `setup/crash-reports.md` | Crash reports |
| A domain, such as goalwren.app or goalwren.com | Before anyone else is invited. Until then only the user uses Goalwren |
| Google Cloud project for sign-in: part 2 of `setup/sign-in.md` | Google sign-in |
| Two safe places to keep the keys | Before the first key is made |
| Cloudflare: two-factor on, then part 2 of `setup/push.md` | Push (Phase 7, part 2) |
| Firebase web app and web push certificate: part 3 of `setup/push.md` | Reminders on an iPhone |
| Signing key for Windows updates: `setup/windows.md` | Updates on Windows, before others get the app |

Steps for each will be given when its phase starts. Never paste keys or passwords into chat or the repo.

## Next for the sync engine

- Try it on a real Supabase project, and in several browser tabs.

## Good to know

- Two devices agree on the time to within half the time a server answer takes. Edits closer together than that
  can settle either way, but always the same on every device.

## Known bugs

None known. With three years of history and a processor slowed down seven times (2026-12-30, `e2e/speed.spec.ts`): Today
opens in 1.5 seconds, a tick shows in 0.1, and Goals, Habits and Journal come in 0.2 to 0.3. Opening the app straight on
Progress takes about 2 seconds, over its limit of 1.5. From Today it takes 0.4.

Reminder limits, explained in `NOTIFICATIONS.md`:

- A reminder due while the phone is off is lost.
- On Android 11 and older, reminders set for the same time can arrive about nine minutes apart when the phone is asleep.
- If two offline devices answer the simple steps of one routine on one day, the later answers win. Habits are safe.
- A habit ticked on another device can still remind until Goalwren is opened on the phone.
- Reminders stop after seven days without opening the app.
