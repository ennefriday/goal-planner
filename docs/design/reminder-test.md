# Reminder test on your phone

The question: does a reminder arrive on time when Goalwren is closed?

## Install

1. On GitHub, open **Actions**, pick the newest green **Checks** run and download `goalwren-dev-apk`.
2. Unzip it on your phone and open `app-debug.apk`. Allow installing from that app if asked.
3. If it says the app can't be installed, remove the old **Goalwren Dev** first.

## Allow

1. Open Goalwren Dev, then **Settings** (top of Today), then **Reminders**.
2. Tap **Allow notifications** and say yes.
3. If you see **Allow exact time**, tap it, switch it on, then go back.
4. The line should read: **On, at the exact time.**

## Test

Run one test at a time. Compare the time in the message ("Set for 14:35") with the time the
phone shows on the notification. Up to 1 minute late is a pass.

Leave the battery settings as they are for the first round, as most people would.

| # | Do this | Pass when | Result |
|---|---|---|---|
| 1 | Send a 1 min test and stay in the app | It drops down with sound or vibration | |
| 2 | Send 1 min, go to the home screen, tap **Done** on the notification | Settings shows **Done at …** | |
| 3 | Send 1 min, swipe Goalwren away from recent apps | It arrives on time | |
| 4 | Send 1 min, swipe the app away, then tap **Snooze 10 min** when it arrives | A second one arrives 10 minutes later | |
| 5 | Send 5 min, swipe the app away, turn the screen off | It arrives on time | |
| 6 | Send 30 min, swipe away, unplug, leave the phone still with the screen off | It arrives on time | |
| 7 | Send 5 min, restart the phone at once, unlock it, don't open Goalwren | It arrives on time | |
| 8 | Turn on battery saver, then repeat test 6 | It arrives on time | |

**Done** and **Snooze** open the app for a moment. That is expected in this version.

Two things will lose a reminder, and that is expected:

- **Force stop** in the phone's app settings.
- The phone being off, or not yet unlocked after a restart, at the reminder's time.

## If a test fails

Change these, then repeat the failed test. Write down that you needed to, since your users would
need to as well. All menu paths **may differ** between phone models and Android versions.

First, on any phone: **Settings > Apps > Goalwren Dev > Notifications**: all on, including
**Reminders**.

| Brand | Where to remove battery limits (may differ) |
|---|---|
| Samsung | Settings > Apps > Goalwren Dev > Battery > **Unrestricted**. Also Settings > Battery > Background usage limits: keep Goalwren out of the sleeping apps lists |
| Xiaomi, Redmi, POCO | Settings > Apps > Manage apps > Goalwren Dev: turn on **Autostart**, and set Battery saver to **No restrictions** |
| Tecno, Infinix, itel | Phone Master app > Toolbox or App management > **Auto-start management**: allow Goalwren. Also Settings > Battery: turn off any limit for it |
| Oppo, Realme | Settings > Apps > App management > Goalwren Dev > Battery usage: allow **background activity** and **auto launch** |
| Other | Settings > Apps > Goalwren Dev > Battery > Unrestricted, or "Don't optimise" |

## Send back

- The phone's brand, model and Android version. Reminder behaviour changes a lot between them.
- Which tests passed, how late any were, and which settings you had to change.
