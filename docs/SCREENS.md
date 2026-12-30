# Screens

Every screen with its states. Status: Phases 1 to 3 are built. Phase 4 is being built. Later phases are added when they start.

## Rules for every screen

- **Loading:** pale blocks in the final layout. Local data opens fast, so most screens never show them.
- **Empty:** one line and one button.
- **Error:** what went wrong and one way forward. Being offline is not an error: everything still works.
- **Saving** is instant and silent. Deleting, archiving and ending show a message with Undo.
- The phone's back button closes a sheet first, then goes back.

## Phase 1: account and sync

| Screen | What is on it | Special states |
|---|---|---|
| Welcome | The name, one line, "Continue with Google" once Google is set up, "Use email" | No internet: says signing in needs a connection |
| Email | One form: email and password, "Sign in" or "Create account" | Wrong email or password, weak or leaked password, too many tries. Each has its own message by the field. It never says that an email is already used |
| Check your email | Type the code from the email. "Send again" after 60 seconds, "Use another email". Says that an address with an account gets no code | Wrong or expired code: says so and offers a new one. Closing the app keeps this step for an hour |
| Reset password | Email, then the code and a new password | Never says whether an email has an account |
| Getting your things | Shown once on a new device: a real progress bar. Opens Today as soon as Today is ready | Connection lost: waits and goes on by itself |
| Sign in again | A notice under the title, then the password for the same account | The app keeps working meanwhile |
| Settings: account | Email, last sync, changes waiting, "Sync now", "Sign out" | Unsent changes: warns before signing out. A change that can't sync: Retry or Discard |
| Settings: delete account | A sheet: what goes, then the password or "Email me a code instead". Only then "Delete forever" | Wrong password or code, too many tries, no code: said by the field, with another way on. No connection after the check: it is tried again without asking twice. Closing the sheet means no |
| Settings: trash | Deleted items with days left, Restore. "Empty trash" only while the account is 80% full or more | Empty: "Nothing in the trash." No connection: it stays as it is |
| Settings: space | In Your data, only from 80% on: a bar, how full, and what helps | Full: also that new things stay on this device. Account shows one notice with "Make room" in place of a list |

A small mark under the title shows Offline, Syncing or Not syncing. It moves nothing. Nothing shows when all is well.

## Phase 2: habits and Today

### Today

- Title "Today", then "2 of 6 done". Arrows go back to yesterday and the day before, for late ticks.
- One list in time order. Habits without a time come last. Done tiles stay where they are, so nothing jumps.
- **Tap** ticks, tap again unticks. **Press and hold** opens the habit.
- **Amount habits** show "3 of 8 glasses". A tap adds one, and the tile fills at the target. Hold to type a number.
- Tiles, or rows when there are more than eight. The user can choose.
- With a mouse or keyboard, a small button on each tile does what press and hold does. Right-click works too.
- **Paused habits** are not shown here. They are on the Habits screen.

| State | What shows |
|---|---|
| No habits yet | "Start with one small habit." and "Add a habit" |
| Nothing scheduled today | "Nothing planned today." |
| All done | The title says "All done today", and the screen is full of colour |
| Two days ago or yesterday | The title is that day. Older days can't be opened here |

### Add or edit a habit

One sheet. Only the name is needed. Everything else is closed until opened:

1. **Name**
2. **How often:** every day (default), chosen days, times a week, times a month, every few days
3. **Time:** none (default), or one or more times. Each asks to allow reminders the first time only
4. **Goal amount:** off (default), or a number and unit, and how much one tap adds (1 by default)
5. **Life area:** Others by default, or a new one with a name and colour. From Phase 3 it can link to a goal instead, and suggests one

Closing with unsaved changes asks first. Changing the schedule says when it starts: today, or tomorrow if
today is already ticked.

### Habits

- All active habits with the last seven days as small squares, and the current streak.
- Filters: Active, Paused, Ended, Archived.
- The user's own order, changed with up and down buttons.
- On a wide window an open habit sits beside the list.
- Empty: "Start with one small habit."

### One habit

- Name, area, schedule in words ("Every Mon, Wed and Fri at 6:00 am").
- Current streak, best streak, consistency over 30 days.
- A month of squares, with arrows to older months. Today and the two days before can be tapped.
- Edit, Pause, Resume, End, Archive, Delete. Archive is offered before Delete.
- **Pause:** until a date, or until resumed.

### Settings: reminders

- One switch for all, one time for habits without their own time, how many follow-ups (0, 1 or 2).
- The phone's permission state, and what to do when it is blocked. The test reminder stays here.

## Phase 3: goals, plans, milestones and tasks

Links stay optional everywhere: a goal can hold tasks and habits directly, with no plan or
milestone in between.

### Goals

- A switch at the top: **Goals** or **Tasks**. Goals opens first. There is no extra tab.
- Each goal is a card in its area's colour, or in one of its own: name, progress as a filling bar, next deadline.
- Cards or a compact list. The user can choose, and the device remembers.
- Search, filter (status, life area, archived) and sort (own order, deadline, progress, newest).
- Empty: "What do you want to achieve?" and "Add a goal". Nothing found: says so, with "Clear filters".

### Add or edit a goal

One sheet. Only the name is needed. Closed until opened:

1. **Why it matters:** one line, shown at the top of the goal as a reminder
2. **Life area**
3. **Colour:** the same as its area, or one of the ten for this goal alone. Everything linked to it follows
4. **Dates:** start and deadline
5. **How to measure it:** its steps (default), a number with a start, target and unit, or by hand

Beside the name is the area's icon in the goal's colour, which changes with every choice.

After saving, the new goal opens and offers the first step: a task, a habit, a milestone or a plan.

### One goal

From top to bottom, and only what the goal really has:

- Name, why, area, deadline and status. Progress is large, and says how it is worked out ("37% · 1 of 3 parts done").
- For a number goal: "Update" to type the new number, with past updates listed.
- **Next:** the next three things to do, with their dates. Tasks can be ticked right here.
- **Steps:** plans with their milestones and tasks, then loose milestones and tasks. Each opens and closes.
- **Habits:** linked ones with their last seven days. They never change the goal's progress.
- **Timeline:** a line of saved daily progress. Shown once there are two days.
- **Notes**, then **History:** what happened and when.
- One Add button: Task, Habit, Milestone, Plan.
- Menu: Edit, Colour, Put on hold, Resume, Complete, Cancel, Duplicate, Archive, Delete.

**Colour** opens a small sheet: "Same as its area", then the ten. One tap does it, the page fades to its new colour, and
Undo takes it back.

At 100% the goal offers "Complete goal", with a short celebration. It never completes by itself. Putting a goal on
hold asks once whether its habits should pause too. Delete says exactly what goes and what stays.

### Plan and milestone

- **Plan:** name, a short strategy, status, dates, progress. Its milestones in three views: list, timeline by date,
  and progress bars. Its loose tasks below.
- **Milestone:** name, due date, progress from its tasks. With no tasks, a tick or a percentage set by hand.
- Both move to another goal from their menu, and take everything under them along.

### Tasks

- Groups: Overdue, Today, This week, Later, No date. Done tasks are behind "Done".
- A tick on the left, the name, then its goal and date. Overdue is said in words, not only in colour.
- **Quick add:** a line at the top. Type a name, press Enter, and it is there. The line stays ready for the next one.
- Drag to reorder inside a group. Up and down buttons do the same for keyboards and screen readers.

### One task

One sheet: name, tick, checklist, date and time, priority, "belongs to", notes. Checklist items are added one after
another, and dragged into order. Finishing the checklist doesn't finish the task: it offers to.

### Changes to Today and habits

- Tasks due today and overdue ones come below the habits, under "Tasks". They count in "2 of 6 done".
- The add button offers Habit or Task.
- The habit form gains "Belongs to": it suggests a goal, and can always be skipped.
- Reminders for tasks and deadlines come in Phase 7.

### Search

One search for goals, plans, milestones, tasks, habits and routines, the app's screens, and "Add a task", "Add a habit"
and "New entry". It lies over the screen it is opened from: the whole screen on a phone, near the top of a computer's
window. The search button on Goals and Tasks opens it, and so does `Ctrl` + `K` anywhere. It works offline and ignores
small typing mistakes. The journal is never in it.

| State | What shows |
|---|---|
| Nothing typed | The three actions, and the last four things opened from it |
| Typed | How many results, then actions, screens and what was found by kind, at most 20 of each |
| Nothing found | "Nothing found. Try fewer or shorter words." |
| Error | "Search couldn’t open" and "Try again". Actions and screens still work |

Arrows choose, Enter opens, Escape or Back closes. Back from something that was found brings the search back with its
words. A task opens in its sheet over the search.

## Phase 4: check-in, journal and routines

### Check-in

A small card at the top of Today. It is never in the way: one tap opens it, one tap puts it away. The morning
and the evening one go separately.

- **Morning** (until noon): "What matters today?" Shows yesterday's "improve" line, if there is one. Choose up to
  three tasks from today's, overdue and undated ones, or type a new one. Chosen tasks move to the top of Today's
  tasks and get a star.
- **Evening** (from 5 pm): five faces for the mood. One tap on a face is already a complete check-in. Below it, both
  optional: "One win" and "One thing to do better tomorrow". Then "Write more" starts a journal entry with the same mood.
- After it is done the card becomes one quiet line, and a tap changes it. Between noon and 5 pm there is no card,
  unless the morning one was started.
- Earlier check-ins are read in the journal, on their day.
- The user's own day counts: at 00:30, with a day that ends at 3:00, it is still yesterday evening.

### Journal

- The Journal tab: entries by day, newest first, with the first lines, mood, tags and goal. That day's check-in is
  shown with them.
- **New entry** opens the editor at once with the cursor in it. No form comes first.
- **The editor:** optional title, then text with bold, italic, headings, lists, checklists and quotes. A small bar
  above the keyboard. It saves by itself while typing, also offline, and says so quietly. An empty entry is not kept.
- Mood, tags, goal, date and kind (Daily or Reflection) are behind one button, all optional.
- **Search** by any word, with small mistakes and accents forgiven, and filters for tag, mood, kind and goal.
- **Two versions:** when a text was changed on two devices, a line says so and shows both. Keep one or both.
- Delete with Undo, then 30 days in the trash. In the trash a locked journal shows no text.
- Empty: "Your thoughts, kept private." and "Write something".

### Journal lock

- Off by default, offered once after the third entry. In Settings: turn on, change PIN, turn off, and when it locks: at
  once, or after 1 or 5 minutes away.
- Away is also a window left on the screen without a key, a click or a touch: 1 or 5 minutes, and 1 for "at once".
  Someone who is writing keeps it open.
- A PIN of 4 to 6 digits, or the fingerprint on Android where there is one.
- Locked, nothing of the journal shows: no entries, no search, no win or improve lines. Today and habits work as usual.
- Closing the app always locks it. "Lock now" is at the top of the journal.
- Wrong PIN: after five tries it waits, longer each time. The wait counts down while the app is open.
- Forgot it: signing in again removes the lock. That needs a connection, and no entry is lost.
- The lock is for each device. The PIN never leaves it and is kept only as a scrambled check. Settings says in one line
  that this protects the screen and is not full encryption.

### More

- The phone's bottom bar ends with **More**, three dots, in place of Progress: Today, Goals, Habits, Journal, More.
- It opens a small sheet with Routines, Progress and Settings. More is marked as current on any of those screens.
- The gear on Today goes, because Settings is one tap further on every screen now.
- The desktop's sidebar has room, so it lists them all: Today, Goals, Habits, Routines, Journal, Progress, Settings.

### Routines

- A routine card: name, time, number of steps, and "3 of 5" when started today.
- **Building one:** a name, then its steps: pick existing habits, or type simple steps one after another. Drag to
  reorder. Days, time and goal are optional. "Morning" and "Evening" are offered as starting points, and every step in
  them can be changed.
- **Running one:** full screen, one step at a time in large type, with Done, Skip and Back. A line shows how far it is.
  Leaving keeps the place for that day. Finishing shows a short, calm ending: the screen fills with its colour.
- The phone's back button goes through the steps seen, then leaves. Going back changes no answer.
- An amount habit asks how much. Left alone, Done means the whole target, and the button says so.
- A finished habit step ticks that habit. A habit ticked elsewhere shows as already done.
- On Today a routine is one row with its progress, at its time. Its habits stay on Today too, and are counted once.
  Its simple steps count together as one.
- A routine with a time reminds once, and the habits inside it don't remind separately that day.

## Phase 5: welcome, badges and settings

The welcome has its own page: `docs/ONBOARDING.md`.

### Badges

- **Where:** on Progress, above where the charts come in Phase 6. A mosaic of tiles, pale until earned, then filled
  with colour. Tapping one shows what it was for and when, or how to earn it.
- **When one is earned:** one card rises over the screen with its tile filling, a short vibration, and one button. It
  comes after the tick it belongs to, never in the way of the next tap. Several at once share one card.
- Streak marks at 7, 30, 100 and 365 days, or 4, 12, 26 and 52 weeks, name the habit. Badges never expire, and nothing
  says what was missed.
- Badges that arrive from another device don't celebrate again.

### Settings

On a phone a short list, each line opening its own page. On a desktop the list stays beside the page.

| Page | Holds |
|---|---|
| **Account** | Name, email, password, what waits to sync, sign out, delete the account |
| **Look** | Theme |
| **Your day** | First day of the week, and when a day ends, for people who stay up late |
| **Reminders** | As now |
| **Journal lock** | As now |
| **Areas** | The user's own areas: add, rename, change colour and icon, order, delete. Goals keep their colour |
| **Your data** | Export, and the trash |
| **About** | Version, privacy in three short lines, crash reports (Ask me, Always, Never), "See the welcome again" |

- **Export:** one file with everything in it, and the journal as readable text beside it. Made on the device, so it works
  offline. With a journal lock, the PIN is asked first. On Android it opens the share menu, elsewhere it downloads.

### Movement

- Icons in the main menu, every control when pressed, ticks, stars and faces already move.
- Added in this phase: numbers roll to their new value, a new item slides into its list and a removed one closes up, and
  the streak flame flickers once when it grows. Always under half a second, never while something waits for a tap, and
  nothing with reduced motion.

## Phase 6: calendar and progress

What each number means is in `docs/ANALYTICS.md`.

### Calendar

Its own screen, under "More" on a phone and in the sidebar on a desktop. A tap on the date on Today opens it too.

- **Month:** a mosaic of days. A day that has passed is shaded by how much of its plan was done, today has a ring, and
  days ahead are pale with up to three small marks in the colours of what is due. Below it, or beside it on a desktop,
  the chosen day as a list.
- **Week:** seven columns on a desktop. On a phone a strip of seven days with the chosen day below, swiped or stepped
  with arrows. Things with a time come first, in order, then the rest.
- **What it shows:** tasks by due date, milestones and goals on their dates, habits and routines on their planned days,
  and the mood of the check-in. Habits ahead are one quiet line, "4 habits", that opens on tap.
- **What it does:** a tap opens the item. "Add" on a day makes a task for that day. A task can be dragged to another day,
  or moved with "Date" in its sheet, which then says where it went, with Undo. Ticking works as on Today, for today and the two days before.
- **Empty:** "Nothing planned." with Add.

### Progress

From top to bottom, with one switch for all of it: Week, Month, Year, and arrows to earlier ones.

| Block | Shows |
|---|---|
| **Done** | One large number and how it compares, with a bar for each day, week or month |
| **The year** | The wall of 365 tiles. Tap a tile for that day. Choose one habit to see only that |
| **Habits** | Each habit with its consistency as a bar, and its streak. The best first. A tap opens the habit |
| **Goals** | Each goal in progress with its line over the period and how far it moved. What is due soonest |
| **Tasks** | Finished per day, week or month as bars. On time, open and overdue as three plain numbers |
| **Mood** | A row of faces over the days, with the check-ins counted |
| **Life areas** | One wall of tiles, each area as large as its share of what was done, with its name and number. Always in the areas' own colours |
| **Badges** | As now |

- A block with nothing in it yet is one line that says what fills it, never an empty chart.
- Every chart can be touched for the exact number, has a text version for a screen reader, and never relies on colour
  alone. Areas have their colour and name, totals are in ink.
- Charts draw themselves in once, by movement only. Nothing moves with reduced motion.
- It opens in under a second with three years of data on a cheap phone. Blocks further down are worked out as they come
  near.

## Phase 7: notifications

Approved by the user on 2026-12-24. What is sent and when is in `docs/NOTIFICATIONS.md`.

- **Settings > Notifications:** a panel with the main switch, and in it what this phone still needs, with one button.
  Then one line for each type with its switch. A type with a time shows it, and a tap changes it there. The habits
  have a small button for the rest: the time for habits without one, and the follow-ups. Then quiet hours, "Send a
  test" (closed at first) and "Reminders not arriving?". The main switch hides everything below it.
  - Deadlines come "With the morning one". With Morning off, they show its time themselves.
  - A type that is off in the phone's own settings says so. A time in the quiet hours says when it will come instead.
    From and to can't be the same.
- **Quiet hours in forms:** a habit, routine or task time inside them says "In your quiet hours. It will come at 7:00."
- **Bell on Today:** a dot when something is new, and it rings once as the dot appears. It is not shown on the two days
  before today. The list ("News") has a heading for each day, and opening it clears the dot. What was new stays marked
  for that visit. A tap opens the item, a badge in a sheet over the list. A deadline shows its latest moment only, none
  from before the item was made. With the journal locked, an entry is not named. Empty: "Nothing new."
- **Asking:** the phone asks for permission the first time something would remind, never on opening the app.
- **In a browser** the settings are there, with one line that says they come on the Android phone. Permission, the test and
  the help are only where reminders can be set.
- **On Windows** a second switch in the panel, "Remind me on this computer", with one line under it: "Also while Goalwren is
  closed", "Your phone already does" or "From your first reminder on". If Windows blocks them it says so, with a button to
  Windows' settings. The test and the help are there while it is on.
- **A new version** on Windows: one line in Settings, About and at the top of News, with "Restart now". On Android the same
  line has "Get it", which opens the landing page. Today also says it, in one quiet line above the day, once for each
  version: it goes with a tap on it or on its X. It waits while the check-in asks its question. The bell gets no dot.
  The phone asks the landing page once a day, says nothing about the person, and stays silent when it can't ask. The test
  app and the web version never ask.

### After a crash

Only once crash reports are set up (`docs/setup/crash-reports.md`).

- **The next time the app opens,** a card above the day asks "Send a crash report?", with Send, Always and Don't send. The day
  below stays free to use. It waits while the check-in asks its question. The weekly review and a new version wait for it. The
  journal and its lock never show it.
- **See what's in it:** a sheet with what broke, where in the code, the app's version and the kind of device. "Word for word"
  opens the text exactly as it is sent.
- **When Today itself can't open,** the card is under the words that say so.
- **Once for each crash:** the same one in the same version is never asked about again. After an answer, a day passes before
  another one is. A question that nobody answers goes after a day.
- **Without internet** a report waits, and the message says so. At most three are kept, for five days.

### Remind me, in the task sheet

A line right after the date. Closed, it says when the reminder really comes: "Tomorrow, 8:50".

| The task has | Choices |
|---|---|
| A date and time | At its time (by itself), 10 minutes before, 1 hour before, 1 day before, Pick a time, Off |
| Only a date | With the morning ones (by itself), Pick a time, Off |
| No date | Pick a time, Off (by itself) |

- What could only have come in the past isn't offered. A chosen moment in the past is refused in the form.
- A chosen moment moves with the task to another day. Without a time, "1 hour before" goes back to the usual one. So
  does a reminder that a new date would put in the past.
- When it is switched off in Settings, the line says so and links there.
- Rows and Today show nothing about reminders.
