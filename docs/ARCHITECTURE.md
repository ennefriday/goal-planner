# Architecture

## The idea in one paragraph

The app reads and writes to a database on the device, so it is instant and works offline. A sync
engine sends changes to Supabase and brings back changes from the user's other devices. Supabase
keeps each user's data private. A small Cloudflare Worker does jobs that need secret keys. It never gets Supabase's.

```
Screen → storage layer → Dexie (on device) → outbox → Supabase
   ↑                          ↑                          │
   └── updates live ──────────┴──── pull new changes ◄───┘
                                          ▲
                     Realtime says "something changed"
```

## Folders

```
apps/
  app/            React app: screens, routes, components
    android/      Capacitor project, and our own code for push
    src-tauri/    Windows project: the window, updates, and in reminders/ what talks to Windows' notifications
    web/          What only the web version has: icons, headers, service worker
  landing/        Astro landing page: `docs/LANDING.md`
  worker/         Cloudflare Worker: sends push. It wakes by the clock and has no web address
packages/
  domain/         Pure logic: dates, schedules, streaks, progress, badges. No React, no storage.
  data/           Storage layer: Dexie, sync, search, and the hooks screens use
  platform/       One file each: login, reminders, push, secure storage, haptics
  ui/             Design tokens and components shared by the app and the landing page
supabase/
  migrations/     Database changes, in order
  tests/          pgTAP access tests
docs/
```

Imports go one way: `app → data → domain`. `domain` imports nothing from the project. A CI check
fails the build if a screen imports Dexie or Supabase.

## Who does what

| Service | Job | Never does |
|---|---|---|
| Dexie | Holds the user's data on the device | – |
| Supabase Auth | Google and email login, password reset | – |
| Supabase Postgres | Main copy of the data, access rules, applying changes | Decide streaks or show logic |
| Supabase Realtime | Tells other devices to fetch | Carry the data itself |
| Cloudflare Worker | Push sending, scheduled jobs, emails, version check | Serve everyday reads or writes |
| Cloudflare R2 | APK | Hold user files |
| A second, private GitHub repo | Locked copies of the database, one a night (`apps/backup`) | Hold anything that isn't locked, or anything else at all |
| Cloudflare static hosting | Landing page and web version | – |
| Firebase Cloud Messaging | Delivers push to Android and the iPhone web version | – |
| Gmail, later Resend | Sends login emails through Supabase | – |
| Web3Forms | Landing page contact form | Login emails (it can't) |
| Sentry, once it is set up | Crash reports that the user agreed to | Get anything the user wrote, or collect anything by itself |

## One app, three packages

| | Android | Windows | iPhone and browser |
|---|---|---|---|
| Built with | Capacitor | Tauri | Vite build on Cloudflare |
| Installed from | APK on the landing page | Installer on the landing page | Web address, add to home screen |
| Offline | Yes | Yes | Yes, after the first visit |
| Timed reminders | On the device, offline | On the device, offline, also with the app closed | Push from the server, needs internet |
| Login storage | Encrypted with a key in the phone's Keystore | Browser storage in the app's private folder | Browser storage |

Only the web version uses a service worker. It is a build of its own, `pnpm web` in `apps/app`, which adds what is in
`apps/app/web`. The plain build, for Android and Windows, has none of it.

## Web version

```
apps/app/web/static          manifest, icons, opening screens and `_headers`, which gets its security policy from `policy.ts`
apps/app/web/plugin.ts       the tags in the page, and the list of files for the service worker
apps/app/web/worker          the service worker: files.ts keeps the app, push.ts shows reminders
apps/app/src/web             registering it, and the screen about the home screen
packages/platform/src        browser.ts: which phone and browser. web-push.ts: push on an iPhone
apps/app/wrangler.jsonc      the Cloudflare Worker `goalwren-web`, which has only files and no code
```

How it opens offline, changes versions and reminds is in `docs/DEVICES.md`, part 2. The tests are in `apps/app/e2e/web`, with
their own configuration (`pnpm --filter @goalwren/app e2e:web`).

## Login

- Google: Google blocks its sign-in page inside app web views. Android uses the native Google account
  picker. Windows opens the normal browser and returns to the app. Web uses the usual redirect.
- Email and password: Supabase sends confirmation and reset emails through a Gmail account made for
  Goalwren. When there is a domain, Resend replaces it in Supabase's settings, with no app change.
- After the first sign-in the app opens offline. If a session expires offline, the user keeps working
  and signs in again when back online. Nothing is lost.
- Two things are kept apart. The **account** (whose things are on this device) is known at once and only goes
  away by signing out. The **session** (the right to reach the server) can end at any time. While it is over,
  the app keeps working and asks to sign in again. Only the same account can: another one has to sign out first.
- The server's address, public key and Google client id are in `packages/platform/src/config.ts`. The security
  policy names the same address, and a test compares the two.
- The security policy says what a page may run, load and reach. Its source is `src-tauri/tauri.conf.json`. `policy.ts` makes
  Android's (a tag in the page) and the web's (a header) from it.
- Signing out is noted first (`session/leave.ts`). If the app is closed in the middle, the next start finishes it before
  anything of the account opens. The journal's lock goes last, after the account.
- What the owner sets up in Supabase and Google is in `docs/setup/sign-in.md`.

## Journal lock

- `packages/platform/src/journal-lock.ts` holds all of it: the PIN, wrong tries, waiting and locking when away. It is
  set for each account on each device, and never synced.
- Only a salted, slow hash of the PIN is kept (PBKDF2), in the same place as the login session.
- After five wrong tries it waits: 30 seconds, then 1, 2, 5, 10 and 15 minutes. The wait only counts down while the
  app is open, by a clock that can't be set, so neither a restart, another date nor more tabs make it shorter.
- It locks after the chosen time out of sight, and also after that time without a key, a click or a touch (a minute for "at
  once"). The second is for a computer, where the window stays on the screen. `lock.used()` hears of each of them.
- Forgotten: signing in again with the password, or with a code from the email, takes the lock off.
- On Android, a fingerprint can stand in for the PIN, and every screen that shows words of the journal stays out of recent
  apps and screenshots.
- It hides the journal from someone who picks up an unlocked device. The entries themselves are not encrypted, so it
  doesn't stop someone who can read the device's storage, and developer tools in a browser can.
- Everything that shows journal or check-in text outside the Journal tab asks `useJournalLock()` first. While the text is
  there it calls `useKeepPrivate()` and has `data-private` on it.

## Reminders

- **Android** schedules reminders on the phone for a rolling 7 days, and refills when the app opens or syncs.
  Follow-ups (up to 2 by default) are cancelled as soon as the item is done.
- Android limits exact alarms. The user is asked for permission with a clear reason. If they refuse,
  reminders still come but may be up to an hour late.
- Some low-cost phones stop background apps. Settings includes a "Reminders not arriving?" check.
- **Windows** keeps them itself for the same 7 days (`docs/DEVICES.md`).
- **Push** adds what a phone can't do alone: reminders for days 8 to 21, and taking away what was ticked on another
  device. The app plans, Supabase keeps, the Worker sends, and our own Android service shows it, also while the app is
  closed.

```
packages/domain    what is planned for the phone and for the server, and what is over
packages/data      calls the three push functions, and knows the account's devices
packages/platform  push.ts, the only file that talks to our Android plugin
apps/app/src/push  when to save, whether the server still has the right list, telling others, signing out
apps/app/android   PushService: checks the account, then goes through the reminder plugin
```

- **On an iPhone** the server sends every reminder, and the web version's service worker shows it.
- Timing, limits and known gaps are in `docs/NOTIFICATIONS.md`.

## Crash reports

```
crash → packages/domain/src/crash.ts      cut down to known words, and when to ask
      → apps/app/src/crashes/book.ts      kept on the device
      → Today asks, or Settings says so
      → packages/platform/src/crash-reports.ts → Sentry
```

- **Our own small sender instead of Sentry's library.** Theirs is 57 to 90 KB of script more at every start, and collects taps,
  addresses and the console by itself. Ours is 10 KB at the start and 7 KB when there is something to send. It can only send what
  is written down in it.
- **What counts:** an error that took the place of a screen, one that nobody caught, and a read from the device's database that
  failed. Not: a lost connection, something that was stopped on purpose, an error of a browser extension.
- **The page can't see the app itself end.** On Android, `crashes/` in our own code notes the kind of a Java error and its places,
  and from Android 11 on the phone tells of hanging and of crashes below Java. On Windows, `src-tauri/src/crash.rs` notes the
  line of a panic. Both are asked three seconds after the next start.
- **One line switches it on:** `OUR_CRASH_REPORTS` in `packages/platform/src/known.ts`. While it is empty there is no question, no
  setting, and the security policies allow no address for it.
- How the owner sets it up, and how the lines in a report are read: `docs/setup/crash-reports.md`.

## Android signing key

Made once by the owner (`docs/setup/android.md`). Google sign-in and every future update depend on it, so losing it means
users must uninstall and start again. It is kept as a secret of GitHub's environment `release`, which only opens after the
owner's approval, with two private copies held by the user. It is never in the repo, a cache or an artifact. Until the first
release, test APKs come from GitHub Actions. How a release is made is in `docs/RELEASE.md`.

## Built to grow

- Everyday reads happen on the device, so server load comes only from changes.
- Every table is indexed by user and change number, so pulls stay fast at any size.
- The Worker processes users in batches through a queue-shaped job, not one long loop.
- Growing means a larger Supabase plan, not new code.

## Keeping the Expo move small

`domain` and the types and sync rules in `data` move as they are. Screens and `platform` are replaced,
and Dexie is swapped for a native database behind the same storage layer. `docs/MIGRATION-EXPO.md`
will list each step.

## To prove first (Phase 0 and 1)

These are the risky parts. Each gets a small real test on a phone before we build on it:

1. Native Google sign-in inside Capacitor, with Supabase.
2. A reminder that arrives on time on a low-cost Android phone with the app closed.
3. Marking a habit done from the notification itself.
4. Offline edits on two devices that settle correctly.
5. Google sign-in on Windows returning to the app.
