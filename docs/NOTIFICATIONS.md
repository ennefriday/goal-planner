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
