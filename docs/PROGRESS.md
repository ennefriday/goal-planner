# Progress

Last updated: 2026-12-24

## Now

Phases 0 to 6 are built. They are done once the user has used them on their phone (`ROADMAP.md`).

| Work | State |
|---|---|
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
| iPhone web version (Phase 8) | Built, tested in a browser with made-up Apple and Firebase answers. Needs the Cloudflare keys, the Firebase web values and a real iPhone |
| Push (Phase 7, part 2) | Built and tested without a real push. Needs the keys (`setup/push.md`, part 2) and the user's phone |
| Landing page (Phase 9, design approved by the user on 2026-12-25) | Built and tested in the browser. Goes online with the Cloudflare keys. Needs a try on real phones |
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
| Check that goalwren.app or goalwren.com is free, and buy one | Before the first APK is shared |
| Google Cloud project for sign-in: part 2 of `setup/sign-in.md` | Google sign-in |
| Two safe places to keep the Android signing key | Phase 0 |
| Cloudflare: two-factor on, then part 2 of `setup/push.md` | Push (Phase 7, part 2) and the iPhone version's address |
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
