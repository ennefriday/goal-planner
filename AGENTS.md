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
| `docs/LANDING.md` | Landing page story, words, download flow |

Written when their part starts: SCREENS, ONBOARDING, NOTIFICATIONS, ANALYTICS, TESTING,
SECURITY, RELEASE, MIGRATION-EXPO (all in `docs/`), and README.

## Skills

- Interface work: `impeccable`, then `web-design-guidelines` as a check.
- Landing page design: `design-taste-frontend` with `impeccable`. DESIGN.md wins where they disagree.
- Onboarding: `onboarding`. Landing page words: `copywriting` and `taste-copywriting`, then `humanizer`
  as a final pass.
- Logic, dates, streaks and sync: `test-driven-development`.
- Bugs: `systematic-debugging`. Before saying "done": `verification-before-completion`.

---

The block below belongs to the old Next.js starter. Phase 0 removes it together with Next.js.

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.
