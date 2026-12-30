# Moving to Expo

What stays, what is swapped, and what must not go wrong when the phone apps move from Capacitor to Expo. Nothing here has been
started. The Expo parts named below are candidates: read their documents when the move begins.

**Why move at all:** a real iPhone app with its own reminders, and screens drawn by the phone itself. Until one of the two is
needed, the app as it is does the job. Windows and the web version can stay as they are, beside an Expo app.

## What stays

| Part | Size | State |
|---|---|---|
| `packages/domain` | Together about 14,000 lines | Moves as it is. No React, no storage, no browser |
| `packages/data` | | Rules, sync, inputs and words stay. Three places know a browser, below |
| `supabase` | | Stays. The Expo app speaks to the same functions |
| `apps/worker`, `apps/backup`, `apps/landing` | | Stay |
| `DESIGN.md` and the tokens | | The values stay. They need another form than CSS |

## What is swapped

| Now | Then | Notes |
|---|---|---|
| Dexie on IndexedDB, in `packages/data/src/db.ts` | A native database, such as `expo-sqlite` | The largest piece. The features read with Dexie's own questions (`where`, `between`), so either they get a small layer of their own first, or Dexie's calls are imitated |
| `useLive` in `packages/data/src/react.ts` | The same hook over the new database | It has to hear of every change, as now |
| `navigator.onLine` and `visibilitychange` in `sync/engine.ts` and `react.ts` | What Expo says about network and app state | Already handed in from outside in the engine, so tests do the same |
| `packages/platform`, one file each | The same names with Expo inside | Reminders, push, login, secure storage, fingerprint, haptics, sharing. The app only knows the names |
| Android's own code for push and crashes, in `apps/app/android` | An Expo module, or Expo's own notifications | Push must still check who is signed in before it shows anything |
| Screens in `apps/app/src`, about 24,000 lines | Written again with React Native | Words, order and states are in `SCREENS.md` |
| Tiptap in the journal | An editor for React Native | Entries are saved as Tiptap's JSON. The new editor must read and write exactly that, or old entries lose their form |
| `packages/ui`, TanStack Router, dnd-kit | React Native's own | |

## What must not go wrong

1. **The same app.** Package name `app.goalwren.mobile`, signed with the same key, and a higher version number. Otherwise phones
   refuse the update, and people would have two apps.
2. **Nothing may be lost.** The Expo app can't see what the old app keeps, because that is inside its web view. Everything that was
   synced comes back from the server. What still waits to be sent would be gone. So one or two versions before the move, the old app
   sends everything first and says so when something is stuck. Only then the new one is offered.
3. **People sign in once more,** unless the new app can read the old login from the Keystore. The journal's lock is only on the
   device and has to be set again: say so, because until then the journal is open.
4. **Old reminders.** The new app removes the ones that the old app set before it sets its own, or they come twice.
5. **The same rules for data.** IDs made on the device, latest edit wins field by field, both versions of a journal text. The tests
   of `packages/data` run against the new database too, before any screen is built.
6. **Older versions stay alive.** Both apps use the server at the same time for months.

## In which order

1. Put a layer between the features and Dexie, in the app as it is now. All tests stay green.
2. Write that layer for the native database, and run the same tests on it.
3. An Expo app with login, sync and Today only, tested on real phones beside the old one, under another package name.
4. The other files of `platform`, one at a time.
5. The other screens, in the order of `ROADMAP.md`.
6. The last version of the old app sends everything. Then the new one goes out as its update, to a few people first.

## Keeping it small until then

- Logic goes into `packages/`, never into a screen.
- Nothing new in `packages/domain` or `packages/data` may use `window`, `document` or `localStorage`.
- A new device feature is one new file in `packages/platform`.
