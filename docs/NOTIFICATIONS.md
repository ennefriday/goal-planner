# Notifications

What reminds the user, when, what it says, and what can go wrong. The Android phone does the everyday part itself: offline
and on time. So does a Windows computer, with the same plan and words. "The phone" below means both, unless it is about
Android. What is different on Windows is in `DEVICES.md`. Push, near the end, adds what a phone can't do alone.

## Types

| Type | When | Buttons |
|---|---|---|
| Habit with set times | At each time | Done, Snooze 10 min |
| Routine with a time | At that time, once for everything in it | Snooze 10 min |
| Follow-up of those two | 15 and 45 minutes after the set time, while still open | As the first one |
| Open habits | Once a day, 20:00: the habits without a time that are still open | Snooze 10 min |
| Task | At its due time, or when "Remind me" on it says: 10 minutes, 1 hour or 1 day before, or a chosen moment | Done, Snooze 10 min |
| Morning | 8:00: the tasks due that day without a time, and then also how many are late | Snooze 10 min |
| Deadlines | With the morning one: a goal 7 days and 1 day before and on the day, a milestone 1 day before and on the day | Snooze 10 min |
| Evening check-in | 20:00, unless that day has one | Snooze 10 min |
| Weekly review | 18:00 on the last day of the week, if there is something to look back on and it wasn't looked at yet | Snooze 10 min |
| The last one | On the last evening that is covered, day 7 or day 21, if anything would come after it | None |
| Test | From Settings, after 1, 5 or 30 minutes, or through the server after 2. Also in quiet hours | Done, Snooze 10 min |

- All types are on at first. Each has its own switch and, where the table names an hour, its own time. The main switch turns
  off everything. Routines and open habits go with the switch of habits.
- Each type is a category of its own in Android's settings, so its sound can be chosen there. One switched off there
  doesn't silence the others: what stands for several types then uses the next one.
- The number of follow-ups (0, 1 or 2, default 2) has one general setting. A habit time can have its own.
- A task has no follow-ups. It stays on Today as overdue. Whether its goal is on hold makes no difference, as on Today.
- With nothing to say in the morning, or with Morning off, deadlines come alone at the same time.
- The morning one leaves out a task whose "Remind me" is off, or that has a moment of its own.
- Late tasks alone bring no morning one. It would say the same every day, and Today shows them.
- "Late" on a day ahead is what will be late then if nothing changes. The plan is made again when something does.
- Never sent: "your streak is in danger", "we miss you", or anything else that makes someone feel guilty. Never in a
  notification: what the user wrote in the journal or a check-in.

## Fewer, not more

- The app's own ones (open habits, morning, deadlines, evening, review) that fall on the same minute come as one.
- A habit, routine or task with its own time stays apart, also at the same minute, so that each can be ticked from its own.
- What was one comes back from Snooze as one.
- **After some time away** nothing is left to send. So the last one says that reminders are paused. It stands in for the
  app's own ones at that minute, and nothing comes after it. Each opening of the app moves it on. With push that is after
  three weeks, and after one when the phone is on its own (see "Push").

## Quiet hours

- Off at first. When on, 22:00 to 7:00 until changed.
- Nothing at all comes in that time: no set times, follow-ups or snoozes. What is still open comes at its end, each thing
  once.
- One thing alone keeps its own words and buttons. Several become one, together with the app's own ones at that minute.
- Last night's habit is still ticked for last night, and the text says "from yesterday".
- A check-in can't be answered once its day is over, so it isn't asked for in the morning. A morning one that was held back
  speaks of the day it comes on.
- A follow-up less than 15 minutes after a first one that was held back is left out.
- A habit, routine or task with a time inside them says so in its form: "In your quiet hours".

## What a tap opens

| Tapped | Opens |
|---|---|
| Habit, open habits | Today. After quiet hours, the day before if all of it is from then |
| Routine | The routine, on the day the reminder was for |
| Task | The task, over the list of tasks |
| Morning, and anything that stands for several types | Today |
| One goal or milestone, or several | Its page, or the goals |
| Evening | Today with the check-in, also before five and when it was put away |
| Weekly review | The review, also before five |

Done ticks a habit on the day the reminder was for, and a task on the day of the tap. If the thing was deleted, or its day
or week is over, the app says so quietly.

## The words

Names in *italics* are the user's own. Up to three are named, then "and 2 more". Times look as the phone writes them.

| What | Title | Text |
|---|---|---|
| Habit, routine | *Pray* | It’s time. |
| Follow-up | *Pray* | Still open today. |
| Snoozed habit, routine, task | *Pray* | Snoozed earlier. Still open. |
| Held back, same day | *Pray* | Set for 6:00. Still open. |
| Held back overnight | *Pray* | Still open from yesterday. (Or: from Monday.) |
| Open habits, one | *Read* | Still open today. |
| Open habits, several | 2 habits still open. (Or: 2 habits open from yesterday) | *Read* and *Walk*. |
| Task at its time | *Call Ada* | It’s time. |
| Task before it | *Call Ada* | Due tomorrow at 9:00. |
| Task held back | *Call Ada* | Was due today at 6:00. |
| Task without a date | *Call Ada* | You set this reminder. |
| Morning, one task | *Buy milk* | Due today. And 1 from an earlier day. |
| Morning, several | 2 tasks due today | *Buy milk* and *Post the letter*. And 2 from earlier days. |
| One deadline | *Run 10 km* | Your goal is due in 7 days. (Or: Your milestone is due tomorrow.) |
| Several deadlines | 3 dates coming up | *Paint* and *Exam* today, *Run 10 km* in 7 days. |
| Evening | How was today? | One tap on a face is enough. |
| Weekly review | Your week | Take a short look back. |
| After quiet hours, several | After your quiet hours | Open from yesterday: *Stretch*. Still open: *Pray* and *Fly*. |
| The last one | Reminders are paused | Until you open Goalwren. |

When several come as one, the first keeps its title and text, in the order open habits, morning, deadlines, evening, review.
The others follow as sentences: "Due today: *Buy milk*.", "Goal dates: *Exam*
tomorrow.", "How was today?", "Your week is ready to look back on."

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
- The task is done, cancelled or deleted. Moved to another day, its reminder moves too.
- The goal is completed, on hold, cancelled or archived, or the milestone's plan rests.
- The type or the main switch is off.

Unticking brings back the reminders that are still ahead. One on the screen goes when the app opens and nothing in it is
open any more.

## Timing rules

- Times are clock times: 6:00 means 6:00 wherever the user is. Reminders move when the app is next opened there. Only a
  task's chosen moment stays the same moment.
- A time before "My day ends at" belongs to the day before. With the day ending at 3:00, 0:30 on Friday is
  Thursday's reminder, and Done ticks Thursday. A task's date and time are what the calendar and clock say.
- Follow-ups stop at the habit's next set time and at the end of the user's day. A snooze doesn't: it was asked for.
- A snooze replaces the remaining follow-ups of that set time. Later set times still come.
- When clocks go forward and skip a time, it comes as much later as was skipped: 2:30 comes at 3:30. When a time
  happens twice, only the first one counts.

## How it works

```
what is stored → data.reminders() → planReminders() → toReminder() → applyReminders() → Android or Windows
                 packages/data      packages/domain   words.ts       packages/platform
```

- The phone sets seven days, at most 250 reminders, nearest first. Android refuses an app's 501st alarm. If there are more,
  the last one comes on the first evening after the cut, or the server goes on from there.
- It is made again when anything it goes by changes (also by sync), when the app comes to the front, when the day rolls over
  and when the time zone changes. Changes within 0.3 seconds share one pass, and only one pass runs at a time.
- A pass compares the plan with what the phone holds and changes only what differs. The first pass after the app
  starts sets everything again, because Android can drop alarms without telling the app.
- The same reminder always has the same number, so setting it twice can't show it twice.
- Each notification keeps on the phone what it is about: a list of slots, each with a type, an id, a day and a time. The one
  slot that versions before Phase 7 kept is still read.
- Android gives a tap to the app only after opening it. The tap is kept on the phone until the user's data is open.
  Android can hand over an old tap again when it rebuilds the app, so answered reminders are remembered and ignored.
- On Windows, what each reminder says and is about is kept beside it on the computer, under a random key. Windows itself
  keeps them safely, so only what differs is ever set.
- Settings are in `notification_settings`, one row for each type, and `all` for the main switch and the quiet hours.
  Snoozes, taps and the week that was looked back on last stay on the phone and are not synced.
- Of tasks only the open ones are read. The indexes tell the thousands of finished ones apart.

| In the app | Call it |
|---|---|
| `offerReminders()` in `reminders/replan.ts` | After saving something with a time to remind at. The phone asks the first time only |
| `putAway()` in `reminders/replan.ts` | As the app is put away. Finishes the plan and leaves the later days with the server |
| `removeReminders()` in `reminders/replan.ts` | When signing out. Removes every reminder of this user |
| `reminderAccess()` in `platform/reminders.ts` | What the phone allows. `silenced` names the types that are off in its settings |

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

## What Windows does

| Event | What happens |
|---|---|
| Goalwren closed, or the computer started again | The reminders stay and come at their time |
| Computer off or asleep at the time | It comes up to five minutes late, then it is dropped |
| Do not disturb, or a full-screen app | It goes to the notification centre without a sound |
| Goalwren blocked in Windows' settings | Nothing comes. Settings in Goalwren says so |
| Not answered | It stays in the notification centre for three days |
| App update | The reminders stay |

There is no choice of sound for each type, as Android has.

## Known gaps

- **Ticked elsewhere, on a computer:** it hears of it only while Goalwren is open there, because pushes go to phones.

- **Phone off at the time:** the reminder is lost. Later follow-ups still come.
- **Exact time not allowed:** Android may send one late, and so also a little way into the quiet hours.
- **Ticked on another device:** the phone hears of it within about a minute, if it has a connection and is awake. Asleep,
  or without Google Play services, it may still remind once more.
- **Changed on another device,** such as a new time, a moved task or a type switched off: the phone hears of it only when
  Goalwren is opened there. The same goes for a week that was looked back on elsewhere.
- **Travelling:** until the app is opened, reminders come at the old zone's time, and quiet hours are the old zone's.
- **Several at once:** a habit's first reminder and its follow-ups stay side by side on the screen until one is
  answered.
- **Done opens the app** for a moment. Doing it in the background needs our own Android code.

## The bell in the app

A bell on Today with a dot when there is something new. It opens a list of the last 30 days: badges earned, deadlines
that are near or have passed, goals and milestones completed, weekly reviews, and two versions of a journal entry that
need a look. Habits and tasks of today aren't in it, because Today shows them. A tap opens the item.

The list is worked out from what is stored, so nothing is saved twice. Only the moment it was last opened is kept, and it
syncs.

A thing is new if it came after that moment. A deadline, known only by day, comes when the user's day begins ("My day ends
at"), and the week's look back at 17:00 on its last day. Before the first opening, only today's and yesterday's are new.

## Push

It does two things that a phone can't do alone. There is nothing to choose, and nothing new is asked.

1. **Reminders after more than a week away.** The phone sets seven days itself and leaves days 8 to 21 with the server.
2. **Ticked on another device:** the phone takes its reminder away within about a minute.

An iPhone can't set a reminder itself, so there the server sends all of them: see "On an iPhone" below.

```
app plans → save_push_plan() → Supabase ← take_pushes() ← Worker, every minute → Firebase → our Android service shows it
```

### One plan, two halves

- The app does the planning, never the server. `shareReminders()` makes the same plan as `planReminders()`, for 21 days, and
  gives each half its part. The border is a moment: the phone has everything up to it, the server everything after it.
- The phone knows that border while the app is closed too. A push that was planned for earlier is ignored, so an older
  list on the server can never double or bring back what the phone has set itself since.
- **The server covers its days** while the last list it took still says what the plan says now. The phone keeps a short
  record of that list and compares it at every pass. Days later the list is still right, if nothing in it changed.
- If it isn't, the phone is on its own: "Reminders are paused" moves back to day 7, and it ignores what the server still
  sends. That is so before the first save, after a change or a journey that the server hasn't heard of yet, and without
  Google Play services.

### Saving the list

- As the app is put away, if the list changed or a day has passed, and at most once an hour. With a new address at any
  time. Nothing in the app waits for it. If it fails, the next time is soon enough.
- At most 199 notifications and 170 KB. What is too much goes from the far end, and the last one stands there.
- **Main switch off, or notifications not allowed:** the list is empty. The phone stays known, so it still hears what was
  done elsewhere.
- What the server refuses isn't sent again until it is different. When it says "too often", the phone waits an hour.
- The device's id is made on the device and stays through updates. After signing out there is a new one.

### Telling other phones

- After each sync, a device looks at what it has just sent: habits, routines, tasks, check-ins, goals, plans, milestones.
  `whatStopped()` says which reminders are over because of it, by the same rules as the plan. Only what is over is told: a
  type, an id and a day, and no names.
- Computers and browsers tell too. It is only done if the account has an Android phone, or a browser that could be an
  iPhone, that was used in the last 22 days.
  For that, each device writes once a day to the synced table `devices` that it is in use.
- A call that fails is let go. The phone finds out when it is opened.

### On the phone

- Every push is data only, and our own service handles it, also with the app closed (`apps/app/android`, folder `push`).
- It first checks that the account it is for is signed in. Then it goes through the same plugin as the phone's own
  reminders: same categories, buttons and numbers, so a tap does the same.
- The same one never shows twice, even if it was answered in between.
- What is over is taken from the screen and from what is still set. One that stands for several things stays until all of
  them are over, and its text is put right when the app is next opened.
- Force-stopped in Android's settings, an app gets no pushes until it is opened again.
- The service calls parts of `@capacitor/local-notifications` that are public but not promised. Tests run it with the
  real plugin on an imitated Android, and another one fails as soon as an update changes those files.

### On an iPhone

- The server has everything for 21 days, from the first minute on, with the same plan, words and quiet hours. Nothing is
  set on the phone, so each reminder needs an internet connection.
- **The list is saved a few seconds after each change**, and at once as the app is put away. After 15 times in an hour it
  waits two minutes between them, so an iPhone never sends more than 45 an hour of the 60 that the server takes. It also
  goes once a day without a change, to move the end on. Without a connection it goes when there is one again.
- 199 notifications fit in a list. Someone with 30 a day is covered for a week, and then "Reminders are paused" comes.
- **Buttons:** iPhones show none for a web app, so there is no Done and no Snooze. A tap opens the right place.
- **Each push must show something**, or the iPhone takes push away from the app. So nothing is ever sent just to take a
  reminder back. What is on the screen and no longer needed goes when Goalwren opens.
- The service worker checks that the account is signed in. That is kept in a small database of its own (`goalwren-push`),
  and signing out removes it first, also without a connection. If a push still comes for someone who left, nothing shows
  and the phone gives its address back.
- The question for permission only comes from a tap on "Remind me at …" in the welcome or on "Allow notifications" in
  Settings. The iPhone would ignore any other.
- **Known gap:** ticked on the iPhone without a connection, or while the list is on its way, a reminder may still come.

### Signing out

The phone forgets the account first, which works offline, and ignores every push from then on. Then the row on the server
goes, then the address at Firebase. If there was no connection, the service gives the address back when the next push
arrives. Deleting the account does the same.

### Firebase

- We use only Cloud Messaging, on iPhones too. There is no Firebase plugin from Capacitor, because it doesn't handle data messages while
  the app is closed. Analytics isn't in the app, and a test makes sure. Data collection is switched off in the manifest.
- A phone's address is its **installation id**. Google is replacing registration tokens with it: they still work, are
  deprecated since June 2026, and will be removed at a date not yet named
  ([guide](https://firebase.google.com/docs/cloud-messaging/migrate/tokens-to-fids)). The Worker can send to both.
- On an iPhone, Firebase's own web library gets the address (`@firebase/messaging`, checked in the source of 0.13.4). It
  tells Google only once a week, and overlooks a new subscription in between. So we make it do so once a day, and whenever
  the subscription changed. It is in the web version only, and is fetched once notifications are allowed. Its service worker
  isn't used, because it shows nothing while the app is open.
- Firebase hears of a phone only once someone has signed in and allowed notifications.
- A push that can't be delivered within four hours is dropped. An address that Firebase calls invalid is removed, and
  comes back with the next save.
- The text of a push passes through Google. It holds names of habits, tasks and goals, never journal or check-in text.

### Keys and limits

The Worker never gets the secret Supabase key. It has a secret of its own that opens exactly two database
functions: take what is due, and report what was sent. Supabase keeps only its hash. If it ever leaked, it would show
coming reminders and nothing else. The Firebase key sits in the Worker too. Neither is in the app or the repo.

| Limit, checked on 2026-12-24 | Source |
|---|---|
| Free Workers: 10 ms of processor time and 50 outside requests each time it wakes. That is about 45 pushes a minute. The paid plan, from $5 a month, allows 10,000 | [Limits](https://developers.cloudflare.com/workers/platform/limits/), [prices](https://developers.cloudflare.com/workers/platform/pricing/) |
| A push that shows nothing may lose its priority with Google, so quiet ones are sent with normal priority | [Firebase](https://firebase.google.com/docs/cloud-messaging/android-message-priority) |
| iPhone: iOS 16.4 or newer, and only once Goalwren is on the home screen | [Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) |

Weekly emails wait for a domain (decision 21).

### Try it

You need the test app on your phone, and Goalwren on a second device with the same account, such as the Windows test app.
The Worker has to be running first (`setup/push.md`, part 2).

| # | Do this | Pass when |
|---|---|---|
| 1 | On the phone: **Settings**, **Notifications**, **Send a test**, **Test over the internet**. Swipe the app away | It comes 2 to 3 minutes later |
| 2 | Tap **Done** on it | The list in Settings says **Done at …** |
| 3 | On the phone, add a habit for 5 minutes from now. Go to the home screen. When it reminds, tick it on the second device | The reminder leaves the phone within about a minute, without you touching it |
| 4 | The same, but tick it on the second device before its time | It doesn't come at all |
| 5 | Sign out on the phone, then tick something on the second device | Nothing comes |

Is **Test over the internet** missing? Then this phone has no address yet: check that notifications are allowed and that
there is a connection, then open the app again. If it stays away, the phone has no Google Play services, and everything
else works as before. Does test 1 not arrive? Look at the Worker's log as in `setup/push.md`, step 7.

Leave the app closed for eight days, once, as the last proof. Reminders go on as if nothing happened.

## "Reminders not arriving?"

The steps in Settings come from these pages. Makers change their menus, so check them before each release.

| Phones | Source |
|---|---|
| Windows | [Do not disturb](https://support.microsoft.com/en-us/accessibility/windows/make-it-easier-to-focus-on-tasks) |
| Any | [Pixel Help](https://support.google.com/googlepixeltablet/answer/13555454) |
| Samsung | [Sleeping apps](https://www.samsung.com/us/support/answer/ANS10003442/) |
| Xiaomi, Redmi, POCO | [Xiaomi support](https://www.mi.com/global/support/faq/details/KA-517222/), [Xiaomi Community](https://new.c.mi.com/uk/post/10372) |
| Oppo, Realme | [Notifications](https://www.realme.com/in/support/kw/doc/2059670), [auto launch](https://www.realme.com/in/support/kw/doc/2082930) |
| Tecno, Infinix, itel | [Carlcare](https://www.carlcare.com/ke/tips-detail/speed-up-slow-tecno-phone/), their repair service |

Android's own rules: [alarms](https://developer.android.com/develop/background-work/services/alarms/schedule) and
[Doze](https://developer.android.com/training/monitoring-device-state/doze-standby).
