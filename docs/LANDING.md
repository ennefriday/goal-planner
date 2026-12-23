# Landing page

Status: design made, waiting for approval. It is built for real in Phase 9, with Astro.
Working prototype: `docs/design/landing-prototype.html`. The product name in it is a placeholder.

## The idea

Everyone has a sentence that starts "One day I'll…". The visitor finishes it at the top of the page, and
their own words travel through the rest: one day, one missed day, then a whole year.

The page follows the product's one rule: things are pale until you do them, then they fill with colour.
It opens as a pale wall and ends as the same wall, filled in, showing a picture.

**One visitor action:** get the app.

## Sections

| # | Section | What the visitor learns | What they can do |
|---|---|---|---|
| 1 | "One day I'll ____" | It's a goal and habit app where life has colours | Type or pick a goal, colour the wall |
| 2 | "There's no One Day on the calendar. There's Wednesday." | Start today. The real date is shown | – |
| 3 | "Use as much plan as you need." | Structure is optional | Switch between a habit, a task and milestones |
| 4 | A day, 06:00 to 21:00 | Reminders, colours, goal links, offline, follow-ups, check-in | Scroll, or tap a tile to jump |
| 5 | "Then you miss a day." | How streaks really work | Tap days to miss them |
| 6 | "How far have you come?" | How progress is worked out | Move the milestones |
| 7 | "Write what you wouldn't post." | The journal has a lock | Unlock a sample entry |
| 8 | "This is a year." | Small days add up, even with gaps | Watch the picture appear |
| 9 | "Put today in it." | How to install | Choose Android, Windows or iPhone |
| 10 | Questions | Offline, goals, privacy, deleting | Open the answers |

The streak and progress sections use the real rules from `DOMAIN-RULES.md`.

## Words

- Plain, short and spoken to one person. No slogans about productivity.
- Never invent users, ratings, results or prices. We have none yet.
- Say the awkward things clearly: the streak does start again, the journal is not end-to-end encrypted,
  and iPhone reminders need the home screen app.

## Look and motion

- `DESIGN.md` applies, in both themes. Headlines may go larger here than in the app, up to 8.4rem at the opening.
- The day section keeps its own light: dark at 6 am, bright by day, dark at 9 pm.
- Tiles still waiting in the day section have a thin outline, because the background changes behind them.
- Reduced motion shows the finished picture with no scrolling effects.

## Download flow

1. The page picks the visitor's device, and they can change it.
2. Android: download the APK, allow the install, sign up. Windows: installer. iPhone: add to home screen.
3. Files come from Cloudflare R2. The page shows version, size and date.
4. Until files exist, the page has no download button that does nothing.

## Search and sharing

- Title: "[Name]: a goal and habit app that fills in your day".
- Description: "A goal and habit app where every part of your life has a colour, and each thing you do fills in today."
- All words are in the HTML when the page loads, so search engines can read them.
- Share image: the filled year wall with the headline.
- Contact form through Web3Forms, added in Phase 9.

## Done when

- A person on a phone gets from the page to a working app without help.
- It works at 360px wide, by keyboard, with a screen reader, and with motion turned off.
- The main content appears in under 2.5 seconds on a slow phone connection.
