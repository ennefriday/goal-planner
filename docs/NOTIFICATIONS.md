# Notifications

What reminds the user, when, and what can go wrong. This covers habits and routines on Android. Tasks,
check-ins and quiet hours come with their own phases. Push for the web version comes in Phase 7.

## Types

| Reminder | When | Buttons |
|---|---|---|
| Habit with set times | At each time | Done, Snooze 10 min |
| Routine with a time | At that time, once for everything in it | Snooze 10 min |
| Follow-up | 15 and 45 minutes after the set time, while the habit or routine is still open | As the first one |
| Snoozed | 10 minutes after the tap | As the first one |
| General | Once a day, naming the habits without a time that are still open | Snooze 10 min |
| Test | From Settings, after 1, 5 or 30 minutes | Done, Snooze 10 min |

- The general reminder has no Done button, because it stands for several habits. Tapping it opens Today.
- It has no follow-ups. The default time is 20:00.
- A routine's reminder has no Done either, because it stands for several steps. Tapping it opens the routine, on the
  day the reminder was for.
- The number of follow-ups (0, 1 or 2, default 2) has one general setting. A habit time can have its own.

## Routines and the habits in them

- On the days a routine with a time is planned, the habits in it don't remind by themselves: not at their own times
  and not in the general reminder. This also holds once the routine is complete, so a habit that was skipped in it
  stays quiet for the day.
- Their own times come back on days the routine isn't planned, when its time is removed, and when it is deleted.
- A routine without a time doesn't remind, and changes nothing for its habits.
- A routine asked for "3 times a week" that had its three leaves its habits to their own times for the rest of the week.
- Habits that rest that day are left out of a routine. With nothing left in it, it doesn't remind.

## When nothing is sent

- The habit is done, paused, ended, archived or in the trash, or isn't scheduled that day.
- A weekly or monthly habit has reached its target for that week or month.
- The routine is complete: every step is done or skipped.
- Nothing without a time is open: no general reminder.
- The main switch is off.

Unticking brings back the reminders that are still ahead.

## Timing rules

- Times are clock times: 6:00 means 6:00 wherever the user is. Reminders move when the app is next opened there.
- A time before "My day ends at" belongs to the day before. With the day ending at 3:00, 0:30 on Friday is
  Thursday's reminder, and Done ticks Thursday.
- Follow-ups stop at the habit's next set time and at the end of the user's day. A snooze doesn't: it was asked for.
- A snooze replaces the remaining follow-ups of that set time. Later set times still come.
- When clocks go forward and skip a time, it comes as much later as was skipped: 2:30 comes at 3:30. When a time
  happens twice, only the first one counts.
- Two habits at the same time get a reminder each, so each can be ticked from its own.

## How it works

```
habits, times, logs, settings → data.reminders() → planReminders() → applyReminders() → Android
                                  packages/data     packages/domain   packages/platform
```

- The plan covers seven days, at most 250 reminders, nearest first. Android refuses an app's 501st alarm.
- It is made again when habits, routines, logs or settings change (also by sync), when the app comes to the front, when the
  day rolls over and when the time zone changes. Changes within 0.3 seconds share one pass, and only one pass runs
  at a time.
- A pass compares the plan with what the phone holds and changes only what differs. The first pass after the app
  starts sets everything again, because Android can drop alarms without telling the app.
- The same reminder always has the same number, so setting it twice can't show it twice.
- Android gives a tap to the app only after opening it. The tap is kept on the phone until the user's data is open,
  then ticks the day the reminder was for. Android can hand over an old tap again when it rebuilds the app, so
  answered reminders are remembered and ignored.
- Settings are in `notification_settings`: `all` (the switch) and `habits` (general time, follow-ups). Snoozes and
  taps stay on the phone and are not synced.

| In the app | Call it |
|---|---|
| `offerReminders()` in `reminders/replan.ts` | After saving a habit that has a time. The phone asks the first time only |
| `removeReminders()` in `reminders/replan.ts` | When signing out. Removes every reminder of this user |

## What Android does

Checked in the source of `@capacitor/local-notifications` 9.0.1 and of Android 11 and 14.

| Event | What happens |
|---|---|
| Restart | Android forgets all alarms. The plugin sets the future ones again once the phone is unlocked |
| Phone off, or still locked after a restart, at the time | That reminder is lost. The plugin skips one-time reminders whose time has passed |
| App update | Android keeps the alarms. The next opening sets them again |
| Force stop | No reminders until Goalwren is opened |
| Exact time not allowed | Android 12 and newer may be up to an hour late, or later with battery saver on |
| Exact time taken away | Android stops the app and cancels its exact alarms. Opening it sets inexact ones |
| Asleep (Doze), Android 11 and older | One reminder every nine minutes per app, so the second of two at the same time comes later |
| Asleep (Doze), Android 12 and newer | 72 an hour with exact time allowed, 7 without |

## Known gaps

- **Phone off at the time:** the reminder is lost. Later follow-ups still come.
- **Ticked on another device:** the phone hears of it only when Goalwren is opened there, so it may still remind.
  Push can solve this in Phase 7.
- **Travelling:** until the app is opened, reminders come at the old zone's time.
- **Not opened for a week:** reminders stop after seven days.
- **Several at once:** a habit's first reminder and its follow-ups stay side by side on the screen until one is
  answered.
- **Done opens the app** for a moment. Doing it in the background needs our own Android code.

## Phase 7 plan

Approved by the user on 2026-12-24, with push built right after part 1.

**Part 1 runs on the phone itself**, like the habit reminders: offline, on time, and without an account anywhere.
**Part 2 is push**, which needs a server. It is for what a phone can't do alone, above all reminders on iPhones.

### Part 1: every type, on the phone

| Type | When | At first |
|---|---|---|
| Habits and routines | As now | On |
| Tasks | At its due time. Or when "Remind me" on the task says: 10 minutes, 1 hour or 1 day before, or a chosen moment | On |
| Morning | 8:00: the tasks due today that have no time, and how many are late. Nothing due, nothing sent | On |
| Deadlines | In the morning one: a goal 7 days and 1 day before and on the day, a milestone 1 day before and on the day | On |
| Evening check-in | 20:00, unless today's is done | On |
| Weekly review | 18:00 on the last day of the week, if there is something to look back on | On |

- **Fewer, not more.** What falls on the same minute comes as one. At 20:00 the open habits and the check-in are one
  notification, and deadlines never come alone when there is a morning one.
- Each type has its own switch, and its own time where it has one. The main switch turns off everything.
- With Morning off, deadlines come by themselves at the same time.
- A task reminds once, with Done and Snooze 10 min. It has no follow-ups: it stays on Today as overdue.
- Done, cancelled, deleted or moved to another day: its reminder goes or moves too. So do those of a goal that is
  completed, on hold or archived.
- Each type is its own category in Android's settings, so its sound can be chosen there.
- **After a week away**, one last notification: "Reminders are paused until you open Goalwren." Without it they would
  stop in silence, because the phone holds seven days of them.
- Never sent: "your streak is in danger", "we miss you", or anything written to make someone feel guilty.

### Quiet hours

- Off at first. When on, 22:00 to 7:00 until changed.
- Nothing comes in that time. What would have is gathered into one at its end, if it is still open.
- A habit, routine or task with a time inside it says so in its form: "In your quiet hours".
- A snooze that would end inside it waits for the end too.

### In the app

A bell on Today with a dot when there is something new. It opens a list of the last 30 days: badges earned, deadlines
that are near or have passed, goals and milestones completed, weekly reviews, and two versions of a journal entry that
need a look. Habits and tasks of today aren't in it, because Today shows them. A tap opens the item.

The list is worked out from what is stored, so nothing is saved twice. Only the moment it was last opened is kept, and it
syncs.

A thing is new if it came after that moment. A deadline, known only by day, comes when the user's day begins ("My day ends
at"), and the week's look back at 17:00 on its last day. Before the first opening, only today's and yesterday's are new.

### Part 2: push

- **What it adds:** timed reminders on the iPhone web version, reminders after more than a week away, and a phone that
  hears at once when a habit was ticked on another device.
- **What it needs:** a Firebase project, a Cloudflare account, and the secret Supabase key as a secret of the Worker,
  never in the app or the repo.
- **How:** a small Worker wakes every minute, looks up what is due, and sends it through Firebase. It can read the
  database but not write to it.
- Signing out removes the device from push before anything else. A token Firebase calls invalid is removed.
- The text of a push passes through Google, and on iPhones Apple. So it carries names of habits and tasks, never journal
  or check-in text.

Checked on 2026-12-24, to check again before building:

| Limit | Source |
|---|---|
| Free Workers: 10 ms of processor time and 50 outside requests each time it wakes, 5 timers | [Cloudflare](https://developers.cloudflare.com/workers/platform/limits/) |
| iPhone: iOS 16.4 or newer, and only once Goalwren is on the home screen | [Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) |
| Android: a silent push doesn't reach the app when it is closed, unless we write our own Android code | [Capacitor](https://capacitorjs.com/docs/apis/push-notifications) |

Weekly emails wait for a domain (decision 21).

## "Reminders not arriving?"

The steps in Settings come from these pages. Makers change their menus, so check them before each release.

| Phones | Source |
|---|---|
| Any | [Pixel Help](https://support.google.com/googlepixeltablet/answer/13555454) |
| Samsung | [Sleeping apps](https://www.samsung.com/us/support/answer/ANS10003442/) |
| Xiaomi, Redmi, POCO | [Xiaomi support](https://www.mi.com/global/support/faq/details/KA-517222/), [Xiaomi Community](https://new.c.mi.com/uk/post/10372) |
| Oppo, Realme | [Notifications](https://www.realme.com/in/support/kw/doc/2059670), [auto launch](https://www.realme.com/in/support/kw/doc/2082930) |
| Tecno, Infinix, itel | [Carlcare](https://www.carlcare.com/ke/tips-detail/speed-up-slow-tecno-phone/), their repair service |

Android's own rules: [alarms](https://developer.android.com/develop/background-work/services/alarms/schedule) and
[Doze](https://developer.android.com/training/monitoring-device-state/doze-standby).
