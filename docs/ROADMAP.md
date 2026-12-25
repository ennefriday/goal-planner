# Roadmap

Each phase ends with something you can use on your phone. Every phase also needs: works offline, syncs,
both themes, tests pass, and you have used it.

## Phase 0: Foundation

Remove Next.js. Set up the workspace, design tokens, base components, checks and GitHub Actions.
Create the Android signing key and back it up. Build an empty Goalwren app for Android and Windows. Test the
risky parts listed in `ARCHITECTURE.md`.

**Done when:** an APK built by GitHub opens on your phone, a test reminder arrives with the app closed,
native Google sign-in works, and you hold two private copies of the signing key.

## Phase 1: Accounts, storage and sync

Google and email login, password reset, the database with access rules, the storage layer, sync, trash.

**Done when:** you sign in on two devices, change things offline on both, and they settle as `SYNC.md` says.
All access tests pass.

## Phase 2: Habits and Today

Habits, schedules, streaks, history, one-tap Today, reminders with follow-ups on Android, basic Settings.

**Done when:** you have used only Goalwren for your habits for 7 days, and reminders came on time.

## Phase 3: Goals, plans, milestones and tasks

All goal features, three ways to measure progress, list and card views, milestone list, timeline and
progress views, checklists, drag to reorder, linking, search, archive, goal history.

**Done when:** you have built one real goal your own way, and its progress is right by hand calculation.

## Phase 4: Check-in, journal and routines

Morning and evening check-in, journal with search, tags and lock, routine builder and step-by-step mode.

**Done when:** you finish an evening check-in in under a minute, and find an old entry by one word, offline.

## Phase 5: Onboarding, badges and settings

Guided onboarding built on the finished features, streak marks, badges, full settings, data export.

**Done when:** someone who has never seen Goalwren finishes onboarding without help. Closing it halfway
and reopening returns to the same step.

## Phase 6: Calendar and progress

Month and week calendar, charts and heatmap from real data, weekly review.

**Done when:** every number on the page matches a hand count from the data.

## Phase 7: All notifications

Two parts, see the plan in `NOTIFICATIONS.md`. Part 1, on the phone itself: every reminder type, quiet hours and the
in-app list. Part 2, with a server: push. Signing out must remove the phone from push, so the next person using it
never gets someone else's reminders.

**Done when:** each type can be turned off by itself, and quiet hours hold.

## Phase 8: iPhone web version and Windows

Home-screen install, offline and push on iPhone. Reminders, keyboard shortcuts and updates on Windows. The plan is in
`DEVICES.md`.

**Done when:** one iPhone and one Windows computer have been used for three days each.

## Phase 9: Landing page

Astro site in `apps/landing`, both themes, downloads, install help, privacy page, search basics, contact form.
The downloads and the form appear once their entries are in `src/config.ts` (`LANDING.md`, "At the launch").

**Done when:** a person on a phone gets from the page to a working app without asking you anything.

## Phase 10: Release to your first people

Security review, backups with a tested restore, account deletion, signing, versions, speed on a
low-cost phone, crash reports. The plan is in `RELEASE.md`.

Also decide a limit on how much one account can store, ask for a recent sign-in before deleting an account,
and write the steps for devices to follow after a restored backup.

**Done when:** a backup has been restored for real, and your invited people are using it.

## Later

Your own domain and Resend emails, Google developer verification, Play Store, languages, and the Expo app.

## Working faster without cutting corners

- Phases 0 and 1 carry the most risk, so they come first and stay small.
- Within a phase, logic and its tests come before screens, so screens go quickly.
- From Phase 2 you use the app daily, so problems show up early.
- Phases 6 and 9 don't depend on each other and can swap.
