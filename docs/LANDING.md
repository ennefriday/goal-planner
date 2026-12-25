# Landing page

Status: redesigned on 2026-12-25, after the user asked for something far better and more modern. Waiting for approval.
It is built for real in Phase 9, with Astro. Working prototype: `docs/design/landing/` (open it through a local server).

## The idea

Everyone has a sentence that starts "One day I'll…". The visitor finishes it at the top of the page, and their own words
and colour travel through the rest.

**One object carries the story: 365 blocks, one for each day.** They are pale until done, like everything in Goalwren. The
page never swaps them, it only moves them: a field, then seven towers of weekdays, and at the end a year. Up close that
year looks like nothing. From above it is a picture, even with 31 days missed.

**Everything else is the real app.** The screens are photographs of Goalwren with a made-up life in it, never drawings.
`apps/app/e2e/landing/shots.spec.ts` takes them again when the app changes.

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
| – | The end: "Tomorrow starts pale again." | The name in 365 tiles, which fill in on arrival | Colour the tiles, jump to a part, or choose a device |

The streak section uses the real rules from `DOMAIN-RULES.md`. The notifications use the app's real words.

## Words

- Plain, short and spoken to one person. No slogans about productivity.
- Never invent users, ratings, results or prices. We have none yet.
- Say the awkward things clearly: the streak does start again, the journal is not end-to-end encrypted,
  and iPhone reminders need the home screen app.

## Look and motion

- `DESIGN.md` applies, in both themes. Two exceptions, on this page only: headlines go up to 8.75rem, and the blocks are
  solid, with light and shadow. Phones and windows float with one soft shadow.
- The blocks are our own WebGL 2, about 17 KB and no library (`blocks.js`). They are drawn only while they can be seen and
  something changes, with fewer points on a phone, and less sharp when a device can't keep up.
- The page scrolls as any page does. Nothing holds the wheel or the finger.
- Reduced motion shows each scene finished. Without WebGL the words and screens are all still there.
- Studied on 21st.dev for structure only: Obsidian (the real product right under the promise), Knock (one object that
  carries the opening), Mollie (screens that slide sideways).

The footer has only links that lead somewhere. Privacy, contact and the source of the downloads join it in Phase 9.

**Still to prove in Phase 9:** 60 frames a second on a low-cost phone, and a still picture where WebGL is missing.

## Download flow

1. The page picks the visitor's device, and they can change it.
2. Android: download the APK, allow the install, sign up. Windows: installer. iPhone: add to home screen.
3. Files come from Cloudflare R2. The page shows version, size and date.
4. Until files exist, the page has no download button that does nothing.

## Search and sharing

- Title: "Goalwren: a goal and habit app that fills in your day".
- Description: "A goal and habit app where every part of your life has a colour, and each thing you do fills in today."
- All words are in the HTML when the page loads, so search engines can read them.
- Share image: the filled year wall with the headline.
- Contact form through Web3Forms, added in Phase 9.

## Done when

- A person on a phone gets from the page to a working app without help.
- It works at 360px wide, by keyboard, with a screen reader, and with motion turned off.
- The main content appears in under 2.5 seconds on a slow phone connection.
