# Landing page

Status: built in `apps/landing`, with Astro, from the design that the user approved on 2026-12-25. Not on Cloudflare yet,
and never opened on a real phone.

## The idea

Everyone has a sentence that starts "One day I'll…". The visitor finishes it at the top of the page, and their own words
and colour travel through the rest.

**One object carries the story: 365 blocks, one for each day.** They are pale until done, like everything in Goalwren. The
page never swaps them, it only moves them: a field, then seven towers of weekdays, and at the end a year. Up close that
year looks like nothing. From above it is a picture, even with 31 days missed.

**Everything else is the real app.** The screens are photographs of Goalwren with a made-up life in it, never drawings.
How to take them again is under "New pictures".

**One visitor action:** get the app.

## Sections

| # | Section | What the visitor learns | What they can do |
|---|---|---|---|
| 1 | "One day I'll ____" | It's a goal and habit app where life has colours | Type or pick a goal, lift the blocks, fill the year |
| 2 | "There's no One Day on the calendar. There's Friday." | Start today. The real weekday, and that the next 365 days hold 53 of it | – |
| 3 | A day, 06:00 to 20:45 | Real screens: reminders, one tap, colours, offline, follow-ups, the check-in | Scroll |
| 4 | "Plan it all, or hardly at all." | Structure is optional | Switch between a habit, a task and milestones |
| 5 | "Then you miss a day." | How streaks really work | Tap days to miss them |
| 6 | "See how it's going." | Goal, year, habit, goals, calendar | Slide through real screens |
| 7 | "Write what you wouldn't post." | The journal has a lock | Take the tiles off a sample entry |
| 8 | "Tick it on your phone. It's ticked on your computer." | One account on every device | Open the real search |
| 9 | "Up close, one day looks like nothing." Then: "Step back. It's a year." | Small days add up, even with gaps | Scroll |
| 10 | "Put today in it." | How to install | Choose Android, Windows or iPhone |
| 11 | Questions | Offline, goals, privacy, deleting | Open the answers |
| – | The end: "Tomorrow starts pale again." | The name in 365 tiles, which fill in on arrival | Colour the tiles, jump to a part, choose a device or the theme |

Besides these there are `/privacy` and a page for addresses that don't exist.

The streak section uses the real rules from `DOMAIN-RULES.md`. The notifications use the app's real words.

## Words

- Plain, short and spoken to one person. No slogans about productivity.
- Never invent users, ratings, results or prices. We have none yet.
- Say the awkward things clearly: the streak does start again, the journal is not end-to-end encrypted,
  and iPhone reminders need the home screen app.

## Look and motion

- `DESIGN.md` applies, in both themes. Two exceptions, on this page only: headlines go up to 8.75rem, and the blocks are
  solid, with light and shadow. Phones and windows float with one soft shadow.
- The blocks are our own WebGL 2 and no library (`src/scripts/blocks`). They start once the words are there. They are
  drawn only while they can be seen and something changes, with fewer points on a phone, and less sharp when a device can't
  keep up.
- The page scrolls as any page does. Nothing holds the wheel or the finger.
- The theme follows the device. The three small buttons in the footer change it, and the browser remembers that.
- Reduced motion shows each scene finished.
- Without WebGL 2, or when the connection goes too early, there are photographs of the blocks.
- Without JavaScript all words and pictures are there, one after the other. The same happens on a low screen or with very
  large letters, where the words of a scene wouldn't fit (`src/scripts/room.ts`).
- Studied on 21st.dev for structure only: Obsidian (the real product right under the promise), Knock (one object that
  carries the opening), Mollie (screens that slide sideways).

## How it is built

```
src/config.ts        what changes at a launch: the address, downloads, the web version, the form's key
src/components       one file for each section: its words, its HTML and its styles
src/lib              what the HTML and the scripts share, with tests: goals, the thirty days, the day, devices, the year
src/scripts          one small file for each section. `story.ts` leads the blocks through the page
src/scripts/blocks   the 365 blocks
src/build            the app's colours without Tailwind, and _headers, robots.txt and sitemap.xml
tools                make the pictures
```

- Colours come from `packages/ui/src/tokens.css`, the logo from `apps/app/public/icon.svg` and the streak from
  `packages/domain`. None of them is written a second time.
- `pnpm --filter @goalwren/landing dev`, `build` and `e2e`. The tests build it twice: as it is, and as if everything was out.
- `_headers` is made by the build. It names each script and style that stands in the page, so nothing else can run, and
  nothing may be fetched from another server.
- Browsers keep the files in `/assets/` for an hour, not for good. Cloudflare puts the same rule on a file that is missing
  while a new page is on its way.

### New pictures

| When | Do this |
|---|---|
| The app looks different | In `apps/app`: `SHOTS=<folder> npx playwright test e2e/landing`. Then `pnpm --filter @goalwren/landing images <folder>` |
| The blocks, their colours or the logo changed | `pnpm --filter @goalwren/landing stills`, for the photographs and the picture for sharing |

### Speed

Measured on 2026-12-25 on a computer that imitates a phone: its processor four times slower, the connection as named.

| | Goal | Measured |
|---|---|---|
| Main words, 1.6 Mbit/s | under 2.5 s | 0.4 s |
| Main words, 400 kbit/s | – | 0.8 s |
| Layout shift, also while scrolling | almost none | under 0.001 |
| JavaScript, compressed | under 40 KB | 21 KB |
| Longest task of our own | under 100 ms | 54 ms, without the wait for the drawing |

**Still to prove on a real low-cost phone:** 60 frames a second. Without a graphics chip, the frames here say nothing.

## Download flow

1. The page picks the visitor's device, and they can change it.
2. Android: download the APK, allow the install, sign up. Windows: installer. iPhone: add to home screen. The steps name
   the warnings of Android and Windows.
3. Version, size and date stand beside the button.
4. While a device has no entry in `src/config.ts`, the page says that it opens at launch, and there is no button.

## At the launch

All of it is in `src/config.ts`, and each line can come by itself:

| Entry | What it does |
|---|---|
| `site` | The page's address, without a `/` at the end. Search engines may come, and sharing shows the picture |
| `android`, `windows` | Nothing by hand: the release fills them, and the buttons appear (`docs/RELEASE.md`, "How it is built") |
| `webApp` | The address of the web version. The iPhone button appears |
| `formKey` | The access key of Web3Forms. The contact form appears, and the privacy page names Web3Forms |

From the first release on, the web version sends phones with Android to this page as well. GitHub sets that
(`ANDROID_APP_URL`) when it builds the web version.

## Hosting

A Worker on Cloudflare, `goalwren-landing`, with files only (`apps/landing/wrangler.jsonc`). GitHub puts it there from
`main`, with the same two keys as the others.

## Privacy

`src/pages/privacy.astro` says only what the app does today. **Whoever changes one of these changes the page too:**

| It says | Because of |
|---|---|
| Who is responsible | `docs/DECISIONS.md`, 195 |
| What is kept, also the kind of device, app version and last use | `docs/DATABASE.md`, Tables. `packages/data/src/features/devices.ts` |
| The internet address and browser of each sign-in | Supabase's sign-in keeps both in `auth.sessions` |
| On the device first, then Supabase | `docs/ARCHITECTURE.md`, `docs/SYNC.md` |
| Cloudflare hosts the web version and this page, and sees internet addresses | `docs/DEVICES.md`, Hosting. `apps/app/wrangler.jsonc`, `apps/landing/wrangler.jsonc` |
| Other users can't read it. Whoever runs it could | Row Level Security with tests, `docs/DATABASE.md`. Nothing is encrypted end to end |
| The lock hides, it doesn't encrypt | `docs/ARCHITECTURE.md`, Journal lock. `apps/app/src/lock/section.tsx` |
| Reminders: up to three weeks on the server, Cloudflare, Firebase, Apple, and never journal or check-in text | `docs/NOTIFICATIONS.md`, Push |
| A code by email, through an outside service. Also for deleting the account | `packages/platform/src/auth.ts`, `docs/setup/sign-in.md` |
| What the export holds, and leaves out | `docs/DATABASE.md`, Export |
| 30 days in the trash, or emptying it. Deleting the account | `packages/data/src/features/trash.ts`, `apps/app/src/trash/empty.tsx`, `delete_account()`, `apps/app/src/account/delete-account.tsx` |
| The Android app asks this page once a day for a new version, and says nothing about the person | `packages/platform/src/updates.ts` |
| Crash reports: only with a yes, what is in one, Sentry, 30 days, the internet address isn't kept. Shown only once there is an address for them | `docs/SECURITY.md`, Crash reports. `packages/domain/src/crash.ts`, `packages/platform/src/crash-reports.ts`, `docs/setup/crash-reports.md` |
| No ads, analytics or trackers | No such library in the repo. Firebase's data collection is off in the Android manifest, and a test makes sure |
| This page: no cookies, only the theme is kept | `src/scripts/theme.ts`, and the policy in `_headers` |
| Web3Forms receives the email address, the message and the internet address | `src/components/Contact.astro`, `src/scripts/contact.ts`. Shown only while there is a form |

It doesn't say yet what happens to signing in with Google, because the app doesn't have it.

## Search and sharing

- Title: "Goalwren: a goal and habit app that fills in your day".
- Description: "A goal and habit app where every part of your life has a colour, and each thing you do fills in today."
- All words are in the HTML when the page loads, so search engines can read them.
- Share image: the filled year with the headline, `src/images/share.jpg`.
- For search engines the page also describes the app as data, without ratings or prices.

## Done when

- A person on a phone gets from the page to a working app without help.
- It works at 360px wide, by keyboard, with a screen reader, and with motion turned off.
- The main content appears in under 2.5 seconds on a slow phone connection.
