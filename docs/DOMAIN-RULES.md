# Domain rules

How links, progress, streaks, dates and deletion work. This logic lives in `packages/domain`
as plain, tested functions.

## Links

An item stores only its **nearest** parent. Its goal is found by walking up.

| Item | Can sit under |
|---|---|
| Plan | a goal, or nothing |
| Milestone | a plan, a goal, or nothing |
| Task | a milestone, a plan, a goal, or nothing |
| Habit | a task, a milestone, a plan, a goal, or nothing |
| Routine | a goal, or nothing |
| Journal entry | a goal, or nothing |

- Moving a plan to another goal carries everything under it.
- When a habit or task has no link, the form offers a goal. It can always be skipped.

## Statuses

| Item | Statuses |
|---|---|
| Goal | Not started, In progress, On hold, Completed, Cancelled |
| Plan | Draft, Active, On hold, Completed, Cancelled |
| Milestone | Not started, In progress, Completed, Cancelled |
| Task | To do, Done, Cancelled |
| Habit | Active, Paused, Ended |

- "Overdue" is worked out from the due date. It is never a status.
- A goal moves from Not started to In progress when its first task, milestone or habit is done.
- Reaching 100% suggests completing the goal. It never completes by itself.
- Pausing a goal asks once whether to pause its habits too.
- Goals and habits can also be archived, separately from status. They leave the main lists and can be
  restored. Plans, milestones and tasks are cancelled instead.
- Duplicating a goal copies its plans, milestones, tasks and habits, reset to not done, with no history.

## Goal progress

Each goal uses one of three ways, and can switch at any time.

**1. Tasks and milestones (default).**
Each milestone counts equally. All tasks outside a milestone count together as one more.
Progress is the average.

- A milestone's progress is its done tasks divided by its tasks.
- A milestone with no tasks is 0% or 100%, or a value the user sets by hand.
- A milestone marked completed is 100%, whatever its tasks say.
- Cancelled and trashed items are left out. Checklist items don't count.
- Tasks of a trashed milestone or plan count as loose tasks straight away, so nothing jumps after 30 days.
- 100% shows only when nothing is left: 299 of 300 is 99%.
- With nothing to measure, show "No steps yet", not 0%.

Example: Mathematics 6 of 10 tasks, Physics 0 of 8, and 1 of 2 loose tasks done.
(60 + 0 + 50) ÷ 3 = 37%.

**2. A number.** Start, target and unit, such as 0 to 500,000 saved. Each update is kept, so the
timeline is real. Progress is (current − start) ÷ (target − start), held between 0% and 100%.
It also works for going down.

**3. By hand.** The user sets a percentage.

Plans use the first rule on their own contents. Habits never change goal progress. The goal page
shows their consistency beside it.

**History:** each day a goal's progress changes, that day's value is saved. Later edits don't
change saved days. Adding tasks can lower today's progress, and the timeline shows it honestly.

## Habits

**Kinds:** *Tick* is done or not done. *Amount* has a target and unit, such as 8 glasses, and is done
when the target is reached.

**Schedules:** every day; chosen weekdays (Weekdays and Weekends are shortcuts); X times a week;
X times a month; every N days.

**Time:** either set times, which get timed reminders, or no time, which uses the user's one general
habit reminder.

**Schedule changes** start today, or tomorrow if today is already ticked. Older days keep the schedule they
had, so past streaks and rates stay true. Changing only the target of an "every N days" habit keeps its cycle.

**Late ticks:** today and the two days before can be edited. Older days are locked.

**Pausing:** paused days are not scheduled, so they don't break a streak. A pause starts today, or tomorrow
if today is already ticked. It can't be backdated to rescue a missed day.

**Ending:** an ended habit keeps the streak it had on its last day.

## Streaks

| Schedule | Streak counts | Breaks when |
|---|---|---|
| Every day, weekdays, every N days | scheduled days done in a row | a scheduled day ends undone |
| X times a week | weeks in a row that reached X | a week ends below X |
| X times a month | months in a row that reached X | a month ends below X |

- Unscheduled days neither add nor break. Doing a habit on one is kept in history only.
- The current day, week or month is "still open" until it ends. It adds once done, and never shows
  as broken early.
- A first week or month that starts part-way adds if the target is met, and can't break the streak.
- There are no grace days.
- **Paused for part of a week or month:** paused days get the benefit of the doubt, and nothing more. If the target
  was met, it adds. If it could still have been met on the paused days, it is skipped. Otherwise it breaks.
  A fully paused week or month is always skipped.
- **Target changed part-way through a week or month:** it adds if either target was met. Otherwise it breaks.
- **Kind of schedule changed:** days, weeks and months are counted separately, so 30 days never become
  30 weeks. The new count starts at zero. The old one carries on if the user switches back without a miss.
  Days lost from an unfinished week or month count like paused days, so switching can't save a lost week.
- Streaks are always calculated from logs and schedules. They are never stored as the truth.

**Consistency** is scheduled days done ÷ scheduled days that have ended, over 7, 30 or 90 days.
For weekly and monthly targets it is times done (up to X) ÷ X, using whole weeks or months that have ended.
The window ends yesterday. Monthly habits have no 7-day figure.

## Routines

- An ordered list of steps. Each step is one of the user's habits or a simple step with a name.
- Running a routine shows one step at a time: Done, Skip, Back. It can be left and resumed that day.
- Finishing a habit step logs that habit. A habit ticked elsewhere shows as already done, and is passed over.
- Going back only looks. An answer changes when another one is given: "Not done" takes a tick back.
- A habit with an amount takes what was done now. The step is then done, even when the day's target isn't reached.
- Habits that rest on a day (paused, archived, ended or not scheduled) are left out of the routine that day.
- A routine is complete when every step is done or skipped. A skipped habit is not logged as done.
- A run belongs to the day it was opened on, so steps finished after midnight count for that evening. The two days
  before today can still be finished.
- In "2 of 6 done" the habits in a routine count as habits. Its simple steps count together as one more, like the loose
  tasks of a goal. A routine of habits alone adds nothing.
- The reminder of a routine with a time replaces the separate reminders of the habits inside it, on its days.

## Daily check-in

One per local day, in two optional halves:

- **Morning:** choose up to three tasks that matter today.
- **Evening:** mood (five steps), one win, one thing to improve tomorrow. Only mood is needed.

The next morning shows yesterday's "improve" line. A check-in can continue into a journal entry.

## Journal

- Any number of entries a day: Daily or Reflection. Optional title, tags, mood and goal link.
- Goals and plans have their own notes field. Those notes are not in the journal and not locked.
- The optional journal lock uses a PIN, or fingerprint where the device has one. While locked,
  entries, search results and previews are hidden. Forgetting the PIN means signing in again.
- The lock protects the screen. It is not full encryption, and Settings says so.

## Badges

Earned once and kept, even if the habit is later deleted: first habit done, first goal set,
first milestone, first goal completed; 7, 30, 100 and 365 day streaks; 4, 12, 26 and 52 week streaks;
7 and 30 check-ins; first full week with every scheduled habit done.

## Dates and time zones

- A day is a local calendar date such as `2026-12-23`, taken from the device at the moment of the tap.
- Each log also keeps the exact time and the time zone name.
- "My day ends at" can be set from midnight to 5:00. The default is midnight.
- Weeks start on Monday by default. The choice is saved with each schedule, so old weeks keep theirs.
- While travelling, the device's current zone decides "today". Two ticks on one local date are one tick.
- Due dates are plain dates. A due time is optional and follows the device's zone.
- Reminder times are wall-clock times: 6:00 means 6:00 wherever the user is.

## Life areas

- The ten that come with Goalwren can't be renamed or deleted.
- The user's own have a name of up to 40 characters, one of the ten colours and an icon. Two areas can't share a name,
  whatever the capitals.

## Colours

- A goal has the colour of its life area, also after the area changes colour. The user can give it one of the ten for
  itself. "Same as its area" takes that back.
- What belongs to the goal has the goal's colour everywhere: its plans, milestones, tasks, habits and routines. The icon
  and the name stay the area's, and so does what counts to it. Whatever is about the areas themselves keeps their colours.
- A standalone item has the colour of its own area.
- A goal in the trash gives nothing its colour: its tasks and habits have their area's straight away, so that nothing
  changes by itself after 30 days. Restoring the goal brings its colour back. An archived goal keeps it.

## Deletion

| Action | Straight away | After 30 days |
|---|---|---|
| Delete a goal | The goal, its plans and milestones go to trash. Tasks and habits stay usable. | Goal, plans and milestones are gone. Tasks and habits become standalone, with full history. |
| Delete a plan | The plan and its milestones go to trash. Tasks and habits stay usable. | Tasks and habits move up to the goal, or become standalone. |
| Delete a milestone | It goes to trash. Its tasks and habits stay usable. | They move up to the plan or goal, or become standalone. |
| Delete a task, habit, routine or entry | It goes to trash. | It is gone. A habit's logs go with it. |
| Delete a life area of your own | It leaves the lists. What is in it stays, and keeps its colour. Undo brings it back. | The same. The area is never purged, because its row holds the colour. |

- "Empty trash" does the same at once. It is offered when the account is getting full, and asks first.
- The delete message states exactly what happens. One extra choice also trashes the tasks and habits.
- Restoring within 30 days reconnects everything.
- When a goal is gone for good, its tasks and habits keep its life area, and with it their colour.
- Most people should archive a habit instead of deleting it, so that is offered first.
- Deleting the account removes everything. `docs/SECURITY.md` will cover the steps.
