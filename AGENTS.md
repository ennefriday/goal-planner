# Goalwren: rules for every session

Goalwren is a personal goal and habit app for Android, Windows and iPhone (web version).
CLAUDE.md points here. The user's current message always wins over this file.

## Before each task

1. Read this file, `docs/PROGRESS.md`, and the docs for the area you are changing.
2. No product code until the user has approved the docs for that phase.
3. Check a library's official docs before using it. Pin exact versions.
4. Ask when a choice is the user's to make. Otherwise decide, and log it in `docs/DECISIONS.md`.

## While building

- Finish each feature fully: screen, storage, sync, errors, tests. No fake data, dead buttons or placeholder screens.
- Logic lives in `packages/`, never inside screens. This keeps the later move to Expo small.
- Screens use the storage layer in `packages/data`. They never import Dexie or Supabase.
- Reminders, push and login each live in one file in `packages/platform`.
- Save to the device first, then sync. Every daily action must work offline.
- Create IDs on the device. Sending the same change twice must not duplicate anything.
- The latest edit wins, field by field. Journal text is the exception: keep both versions.
- Every user table has Row Level Security and a test proving another user can't reach it.
- Never put a secret key in the app, the landing page or the repo. The repo is public.
- Store habit logs and check-ins by the user's local date.
- Database changes must keep working with older installed versions of the app.

## Commits

- Author and committer are both the owner's GitHub identity, `ennefriday`, never Claude. Check `git var GIT_AUTHOR_IDENT`
  and `git var GIT_COMMITTER_IDENT` before the first commit.
- No `Co-Authored-By: Claude` and no session link in the message.
- Claude's signing key isn't the owner's, so these commits aren't signed with it: `commit.gpgsign` is `false`.
- This is for new commits. Never rewrite existing ones for it.

## Working in parallel

- The user wants independent work split across several subagents, to go faster without losing quality.
- Opus for logic, data, security and design. Sonnet for well-defined setup, wiring and tests.
- Each works in its own worktree on its own files. The main session reviews, merges and runs every check.

## Product rules

- Links between goals, plans, milestones, tasks and habits are optional. Suggest, never force.
- Tasks and milestones move goal progress. Habits show consistency separately.
- Streaks count scheduled days only. There are no grace days.
- Deleted goals stay in trash for 30 days. Their tasks and habits always survive with their history.
- Daily actions take one tap. Keep on-screen text short.

## Design rules

- Follow `DESIGN.md`. Use its tokens, never one-off colours or sizes.
- Animate only movement (transform) and fading (opacity). Respect reduced motion.
- Phone uses bottom tabs. Desktop uses a sidebar.
- Every screen has empty, loading and error states, in both themes.
- Icons come from Lucide only.

## Finishing

- A phase is done only when it works offline, syncs, supports both themes, passes its tests,
  and the user has used it on their phone.
- Update `docs/PROGRESS.md` and `docs/DECISIONS.md` after each phase.
- Explain results to the user in simple terms, and list anything they must do outside the code.

## Documents

| File | Holds |
|---|---|
| `PRODUCT.md` | What Goalwren does, who it is for, what we won't build |
| `DESIGN.md` | Colours, type, spacing, motion, both themes |
| `docs/DOMAIN-RULES.md` | Links, progress, streaks, dates, deletion |
| `docs/ARCHITECTURE.md` | Folders, data flow, which service does what |
| `docs/DATABASE.md` | Tables, relationships, history, access rules |
| `docs/SYNC.md` | Offline changes and conflicts |
| `docs/ROADMAP.md` | Phases, each with a clear "done" |
| `docs/PROGRESS.md` | Finished, next, waiting on the user, known bugs |
| `docs/DECISIONS.md` | What we chose and why |
| `docs/SCREENS.md` | Every screen and its states, phase by phase |
| `docs/ONBOARDING.md` | The welcome: steps, skipping, saved progress |
| `docs/ANALYTICS.md` | How every number and chart is counted |
| `docs/NOTIFICATIONS.md` | Reminder types, timing and limits |
| `docs/DEVICES.md` | iPhone web version and Windows: install, offline, reminders, updates, keyboard |
| `docs/setup/sign-in.md` | What the owner sets up for sign-in: Gmail, Supabase, Google |
| `docs/setup/push.md` | What the owner sets up for push: Firebase and Cloudflare |
| `docs/setup/github.md` | What the owner sets up on GitHub: who may use which key, the approval, the rule for `main` |
| `docs/setup/android.md` | How the owner makes the Android signing key |
| `docs/setup/crash-reports.md` | What the owner sets up for crash reports: Sentry. How a report is read |
| `docs/setup/windows.md` | What the owner sets up for Windows updates: the signing key |
| `docs/LANDING.md` | Landing page story, words, download flow |
| `docs/RELEASE.md` | The release: how to make one, backups and a restore, security, signing, versions, crash reports, speed |
| `docs/SECURITY.md` | What is protected and how, known limits, results of the reviews, reporting a problem, leaked keys |
| `docs/TESTING.md` | What must pass before a phase is done, every check and how to run it |
| `docs/MIGRATION-EXPO.md` | What stays and what is swapped when the phone apps move to Expo |
| `README.md` | How to install and run the project |

## Skills

- Interface work: `impeccable`, then `web-design-guidelines` as a check.
- Landing page design: `design-taste-frontend` with `impeccable`. DESIGN.md wins where they disagree.
- Onboarding: `onboarding`. Landing page words: `copywriting` and `taste-copywriting`, then `humanizer`
  as a final pass.
- Logic, dates, streaks and sync: `test-driven-development`.
- Bugs: `systematic-debugging`. Before saying "done": `verification-before-completion`.
