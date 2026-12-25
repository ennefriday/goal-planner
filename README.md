# Goalwren

A personal goal and habit app for Android, Windows and iPhone (web version).

**Status:** Phase 0. The app opens and has its look, navigation and themes. Features start in Phase 1.
See `docs/PROGRESS.md`.

## Run it

You need [Node 24](https://nodejs.org) and pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev        # opens on http://localhost:5173
```

## Check it

```bash
pnpm check      # formatting and code rules (pnpm fix repairs most)
pnpm build
pnpm types
pnpm test       # logic and design tokens
pnpm e2e        # full screens in a real browser
```

The first time, run `pnpm --filter @goalwren/app exec playwright install chromium` for the last one.

## Android

GitHub builds a test APK on every push: open the latest run under **Actions**, then download
`goalwren-dev-apk`. To build it yourself, install Android Studio and run:

```bash
pnpm --filter @goalwren/app run android
cd apps/app/android && ./gradlew assembleDebug
```

## Windows

GitHub builds a test installer when the app changes: open the latest run under **Actions**, then
download `goalwren-dev-windows`. It installs "Goalwren Dev" for your user only, with no admin prompt.
The installer is not signed yet, so Windows may warn you: choose **More info**, then **Run anyway**.

To build it yourself on Windows, install [Rust](https://rustup.rs) and the
[C++ build tools](https://v2.tauri.app/start/prerequisites/#windows), then run:

```bash
pnpm --filter @goalwren/app run desktop          # opens the app, reloads as you edit
pnpm --filter @goalwren/app run desktop:build    # makes the installer
```

## Where things are

| Folder | Holds |
|---|---|
| `apps/app` | The app: screens, routes, Android and Windows projects |
| `apps/landing` | The landing page |
| `apps/worker` | The small server part that sends push notifications |
| `packages/data` | Storage on the device and sync |
| `packages/domain` | Pure logic: dates, streaks, progress |
| `packages/platform` | One file for each device feature |
| `packages/ui` | Design tokens and life areas |
| `supabase` | Database, access rules and their tests (`supabase/tests/run.sh`) |
| `docs` | Product, design and technical documents |

`AGENTS.md` has the working rules.
