# Decisions

Newest at the bottom. "Asked" means the user chose it. "Our call" can be changed by the user at any time.

## 2026-12-23: before coding

| # | Decision | Why | Who |
|---|---|---|---|
| 1 | One React app: Capacitor for Android, Tauri for Windows. Next.js is removed. | One codebase for every device | Asked |
| 2 | Login with Google and with email. A Gmail account made for Goalwren sends login emails. | Supabase's built-in email is for testing only. Web3Forms can't send login emails. | Asked |
| 3 | Resend replaces Gmail when there is a domain. | Better delivery and a proper address | Asked |
| 4 | iPhone users get a web version for the home screen, with push. Android and Windows stay real installed apps. | An APK can't run on iPhone | Asked |
| 5 | Account first, then onboarding. | The user's choice | Asked |
| 6 | Timed habits remind once, then follow up to 2 times until done or snoozed. Adjustable per habit. | Firm without driving people to turn it off | Asked |
| 7 | Each goal is measured by tasks and milestones, by a number, or by hand. | Not every goal splits into tasks | Asked |
| 8 | The journal has a lock, not full encryption. | A forgotten password must not destroy a journal | Asked |
| 9 | No grace days. This replaces rule 24 of the first brief. | The user's choice | Asked |
| 10 | Streak marks and badges. No points or levels. | Reward consistency, not box-ticking | Asked |
| 11 | Package name `app.goalwren.mobile`. It can't change once people install the app. | Same pattern the user chose, with the final name (see 31) | Asked |
| 12 | Habits and Today are built first, after login and sync. | Daily use tests everything early | Asked |
| 13 | The repo is public for now. The user will make it private at the end. | The user's choice. No secrets or private details may be committed. | Asked |
| 14 | An item stores only its nearest parent. | Moving a plan moves everything under it | Our call |
| 15 | Each milestone counts equally towards a goal. Loose tasks count together as one. | One milestone with many small tasks shouldn't outweigh the rest | Our call |
| 16 | No repeating tasks. | A repeating task is a habit. One idea, not two | Our call |
| 17 | Ticks can be added for today and the two days before. | Allows honest corrections, keeps streaks meaningful | Our call |
| 18 | Tasks and habits stay usable while their goal is in trash. | Deleting a goal shouldn't break today | Our call |
| 19 | Latest edit wins for each field, not the whole item. | Two different edits both survive | Our call |
| 20 | No single productivity score. | It would need explaining and wouldn't help anyone act | Our call |
| 21 | Weekly summary emails wait for a domain. Until then, in the app and by push. | Gmail is only for login emails | Our call |
| 22 | Root holds AGENTS, PRODUCT, DESIGN and README. The rest are in `docs/`. | Tools look for those four at the root | Our call |
| 23 | The Android signing key is made in Phase 0, not at release. | Google sign-in and app updates depend on it from the first test APK | Our call |
| 24 | The app writes to the server only through `apply_changes`. | Every change is numbered, so no device misses one | Our call |
| 25 | The look is Mosaic: one colour per life area, and tiles fill in when done. | The user's choice from eight looks | Asked |
| 26 | Ten area colours, tested for contrast and red-green colour blindness. Icons and names always go with them. | The default categories need ten colours that stay easy to tell apart | Our call |
| 27 | Red is never used for errors. | Coral already means Health | Our call |
| 28 | The first name, Achieva, was dropped. | Similar goal apps and several organisations use it | Asked |
| 29 | The landing page is one story: the visitor's own "One day I'll…" carried through a day, a missed day and a year. | The user asked for unique and story-driven. It also shows the real product rules | Our call |
| 30 | The taste skills are the author's light build, without its automatic script. | 2 MB instead of 122 MB in the repo, and nothing runs by itself | Our call |
| 31 | The product is called Goalwren. | The user's choice. Two web searches found nobody using it | Asked |
| 32 | Android 8 and newer (API 26). | It is the lowest version Capacitor 9 supports | Our call |
| 33 | Node 24. | Capacitor 9 requires it | Our call |
| 34 | Test builds are a separate app, "Goalwren Dev" (`app.goalwren.mobile.dev`). | They never touch the permanent package name, and can sit beside the real app | Our call |
| 35 | Android's automatic backup is off. | It would copy private data to Google and restore broken logins. Our own sync does this job | Our call |
| 36 | The app icon is four coloured tiles for now. | It keeps the Android app recognisable until there is a real logo | Our call |
| 37 | Snooze is 10 minutes. | Long enough to finish something, short enough to remember | Our call |
| 38 | Done and Snooze on a notification open the app, for now. | The reminder plugin can't do it in the background. Decide after the phone test whether to write our own Android code for it | Our call |
| 39 | The Windows app can open only its own files, and has no access to files or commands on the computer. | The least access that works. Each new need is added on purpose | Our call |
| 40 | Pausing can't rescue a week or month that was already lost. | Paused days count as "could have been done", so pausing at 0 of 3 on the last day still breaks the streak | Our call |
| 41 | A completed milestone is 100%, even with unfinished tasks. | The user said it's done | Our call |
| 42 | Only goals and habits can be archived. | Smaller items already have Cancelled. One idea, not two | Our call |
| 43 | A new user's life areas and profile are made on first sync, not when the login is created. | An error at that moment would block sign-up itself | Our call |
| 44 | The background Worker can read the database but not write to it. | A direct write would get no change number, so devices would miss it | Our call |
| 45 | A standalone habit or task can have its own life area. | It needs a colour even without a goal | Our call |
| 46 | Radix Dialog sits under the pop-up sheets. Everything else uses the browser's own buttons and inputs. | Keyboard and screen-reader behaviour of dialogs is hard to get right. The rest needs no library, which keeps the app small | Our call |
| 47 | Extra design tokens: an outline colour for inputs, a dimmer behind sheets, lighter sheets in the dark theme. | The first design didn't cover them, and inputs need a visible edge | Our call |
| 48 | Tapping a paused habit offers to resume it. | A button that does nothing would confuse people | Our call |
| 49 | Reopening an ended habit counts the gap as paused. | Coming back should not start with a broken streak | Our call |
| 50 | Badges are given only once a device has all the data. | A half-loaded device could give wrong ones | Our call |
| 51 | Done tiles stay in place on Today. | A list that jumps while you tap causes wrong taps | Our call |
| 52 | Emails contain a code to type, not a link. | A link can open in the wrong browser or be used up by an email scanner. A code works the same on Android, Windows and iPhone | Our call |
| 53 | Finished, fully tested work is merged into `main`, and only `main` updates the Supabase database. | Half-done work never reaches the real database | User |
| 54 | Follow-ups come 15 and 45 minutes after the set time, and stop at the next set time or the end of the day. | Older Android allows one reminder every nine minutes while asleep | Our call |
| 55 | Habits without a time share one reminder at 20:00, which the user can change. It only comes when something is still open. | One nudge, not one per habit | Our call |
| 56 | At most 250 reminders are set at once, for the next seven days. | Android refuses more than 500 | Our call |
| 57 | The app never says that an email already has an account. The code screen says instead that such an address gets no code. | Otherwise anyone could check who uses Goalwren | Our call |
| 58 | When a session ends, only the same account can sign in again. To switch, sign out first. | Two people's data can't mix, and unsent changes are never dropped unseen | Our call |
| 59 | On Android the session is encrypted with a Keystore key, through `capacitor-secure-storage-plugin`. | Of the two maintained plugins it is the one made for Capacitor 9. Limit: on a phone whose Keystore is broken it falls back to the app's private storage, unencrypted | Our call |
| 60 | On Windows the session stays in the app's own browser storage, not in Credential Manager. | Credential Manager hides nothing from other programs of the same user, and takes 2,560 bytes, less than a session | Our call |
| 61 | Passwords need 8 characters and nothing else. | Length helps most, and it is the server's setting too | Our call |
| 62 | Supabase's library is loaded after the app has opened. | Opening offline must not wait for it | Our call |
| 63 | Resend without a domain sends the sign-in emails while the user is the only one. Before others join: a domain, or Gmail. | Quick to set up. It only reaches the user's own address | User |
| 64 | Every email ends with Goalwren's signature: tiles, name, one line. | Recognisable, and it needs no pictures | User |
| 65 | A pause until a date keeps the habit's status active. Only the pause row has the end date. | It ends by itself on every device, also on older versions of the app, without anyone changing a status | Our call |
| 66 | A "3 times a week" habit that has had its three counts as done on Today. | A rest day shouldn't stand in the way of "All done today" | Our call |
| 67 | A tap on a habit that has reached its amount keeps adding. | Starting over would throw away the day's count. Press and hold corrects it | Our call |
| 68 | A tick habit can't become a counting habit later, or the other way round. | Its past days have no amounts. A new habit is clearer | Our call |
| 69 | Ending and archiving happen at once, with Undo. Only deleting asks first, and offers to archive instead. | Both can be reversed at any time. Deleting can't after 30 days | Our call |
| 70 | The user can add a life area while adding a habit: a name and one of the ten colours with its icon. | There is no other screen for it yet | Our call |
| 71 | Each counting habit can set how much one tap adds, such as 5 minutes. The default is 1. | 20 taps for "Read 20 minutes" is not one tap | Our call, suggested to the user |
| 72 | Phase 3 is built from the plan in `SCREENS.md`. | The user said to continue on 2026-12-24, after being asked to approve it | User |
| 73 | Search forgives one slip in words of 4 or 5 letters and two in longer ones. Every word typed has to match. | Short words have too many neighbours | Our call |
| 74 | A habit linked to a goal gets its life area from the goal, so the form hides the area. | Two colours for one thing would confuse | Our call |
| 75 | An existing task saves every change by itself. Only a new task has a button. | Nothing to confirm, nothing to lose | Our call |
| 76 | A ticked task keeps its place and its words for about 2.5 seconds, then leaves the list. | A list that jumps while you tap causes wrong taps | Our call |
| 77 | An earlier day on Today shows the tasks done on it, not those missed. Missed ones are overdue today. | One place for what still has to be done | Our call |
| 78 | Tasks are dragged with `@dnd-kit/core` 6.3.1. A finger holds for a quarter of a second first. | The list must still scroll. The newer version of the library is not finished | Our call |
| 79 | A copied goal keeps the order of everything in it, by writing the order down. | Everything in a copy is made in one moment, so its age can't order it | Our call |
| 80 | The phone's bottom bar ends with a three-dot "More" menu: Routines, Progress and Settings. | Routines needed a place, and the bar was full. Six items would be too narrow, so Progress moves into it | Asked. That Progress moves is our call |
| 81 | The journal's search and lock are for each device. The PIN never leaves it. | A lock protects the screen in someone's hand, not the account | Our call |
| 82 | The morning and the evening check-in cards are put away each on their own, on that device, with Undo. | They ask different things | Asked |
| 83 | In the check-in every tap saves. "Done" with nothing chosen is an answer too. | Nothing to lose, and no pressure to choose | Our call |
| 84 | While the journal is locked, saved win and improve lines are hidden, but new ones can be written. | They are as private as the journal, and writing must stay quick | Our call |
| 85 | In "2 of 6 done" a routine's habits count as habits, and its simple steps together as one more thing. | Nothing is counted twice | Our call |
| 86 | In a running routine Back only looks. "Not done" takes an answer back. | Looking back must never untick a habit | Our call |
| 87 | A routine run belongs to the day it was started on, also after midnight. The two days before can still be finished. | An evening routine often ends after midnight | Our call |
| 88 | On days a routine with a time is planned, the habits in it don't remind by themselves. | One reminder for one thing | Approved with the Phase 4 plan |
| 89 | Fingerprints use `@aparajita/capacitor-biometric-auth` 11.0.0, and only sensors Android calls strong. | It only answers yes or no, and keeps nothing | Our call |
| 90 | The journal lock starts at 1 minute away. Closing the app always locks. Waits after wrong tries only count while the app is open. | Neither a restart nor a changed clock shortens them | Our call |
| 91 | A forgotten PIN is removed with the password or an emailed code, not with Google. | Closing Google's window looks the same as success to someone who is still signed in | Our call |
| 92 | With a lock set, the Journal tab is kept out of Android's recent apps, and so out of screenshots. | Android can't do the first without the second | Our call |
| 93 | Links in journal text are plain text. | Nothing in an entry can be opened by accident | Our call |
| 94 | Android's back button goes one step back, and leaves the app when there is nothing left. | People expect it | Our call |
| 95 | Today's icon is a calendar with a check, not a sun. | The sun looked like a theme switch | Your call |
| 96 | Menu icons each do one small thing of their own when tapped, and every control gives a little when pressed. | Lively without getting in the way. Off with reduced motion | You asked for micro-interactions |
| 97 | The screen for the sign-up code has "No code? Reset password". | An email that already has an account gets no code, and the user got stuck there | Our call |
| 98 | A deleted life area is never purged. What is in it keeps its colour. | Only the area knows that colour, and old goals should look as they did | Approved with the Phase 5 plan |
| 99 | The ten default areas are fixed. Only the user's own can be renamed, reordered or deleted. | Suggestions and colours rely on them | Our call |
| 100 | The export is one JSON file with its own version number, and the journal as Markdown. It holds no login, PIN or theme, and asks for the PIN each time there is a lock. | Readable without Goalwren, and safe | Our call |
| 101 | A shared export is removed from the phone when leaving "Your data" or at the next start, not at once. | The app that receives it may still be reading | Our call |
| 102 | Windows saves an export as a normal download, without a plugin. | No extra permission | Our call |
| 103 | A badge keeps the name its habit, goal or milestone had on the day it was earned. | It is a memory of that day | Our call |
| 104 | The badge card waits for a second without a touch, and until sheets, messages and routines are out of the way. | It must never steal a tap | Our call |
| 105 | Lists glide with our own small code, not a library. More than three new or gone items at once don't fly in. | Light on a cheap phone, and calm | Our call |
| 106 | Streaks have a small flame that flickers once when they grow. | The plan's streak flame | Approved with the Phase 5 plan |
| 107 | Typed words of the welcome stay on the device. The account only remembers the step, the areas and that it is over. | Half-typed things are nobody else's business | Our call |
| 108 | Anyone with any item, even in the trash, is quietly marked as past the welcome and gets no hints. | It is for new people only | Approved with the Phase 5 plan |
| 109 | "Start anyway" without a connection is only for an account made on this device just now. | Others may have things still on their way | Our call |
| 110 | After "Later today" the last screen stays pale. | Solid colour is earned | Our call |
| 111 | Morning, afternoon and evening in the welcome mean 7:00, 13:00 and 20:00. | Common times, easy to change later | Our call |
| 112 | Life areas on Progress are a wall of tiles, each as large as its share, not a donut. | Ten thin slices are hard to compare | Asked |
| 113 | No single productivity score, and no average mood. | Neither would mean anything | Our call |
| 114 | What an address holds is checked, and a value that makes no sense becomes undefined. | The router passes on what is only left out | Our call |
| 115 | A habit of "3 times a week" or a month counts in a day's share only on days it was done. | It asks for a week, not for that day | Our call |
| 116 | Today has no shade in the calendar. | What is still open is not missing | Our call |
| 117 | A task is on its due date in the calendar, done or not. One without a date is on the day it was finished. | It never jumps to another day when ticked | Our call |
| 118 | More than two days back the calendar shows only routines that were finished. | Routines don't keep their old days | Our call |
| 119 | A task can be dragged only to today or later. Any other date goes through its sheet. | A day that has passed would make it overdue | Our call |
| 120 | Habits in the calendar are lines like tasks, not tiles. | In one mixed list a tap always does the same | Our call |
| 121 | The year wall folds into two lines on a phone, and three on a very small one. | The whole year shows without scrolling sideways | Our call |
| 122 | Life areas too small to read share a tile called "3 more", which opens a list. | Every name on the wall can be read | Our call |
| 123 | What has no area counts under Others on Progress. | The forms put it there too | Our call |
| 124 | Progress compares only with a week, month or year that lies wholly after the first day of use. | Less would flatter | Our call |
| 125 | A weekly or monthly habit counts where its week or month ends. Monthly ones are left out of the week view. | None is counted twice or lost | Our call |
| 126 | Goal lines use the progress that was saved each day. When it drops because steps were added, the line says so. | A drop without a reason looks like a mistake | Our call |
| 127 | "On time" uses the due date a task has now. | Earlier dates are not kept | Our call |
| 128 | The weekly review shows from 17:00 on the last day of the week until two days later. On Today it goes once it is finished or put away, and on Progress it stays. | Late ticks count for as long | Our call |
| 129 | With 3 or fewer things done and nothing completed, the review names them and counts nothing. | A quiet week should not feel like a bad mark | Our call |
| 130 | The best habit of a week was done at least twice and at least half as often as planned. | Less is not worth naming | Our call |
| 131 | Phase 7 has two parts: everything on the phone first, then push. | The phone can do most of it offline, without a server | Approved with the plan |
| 132 | Push is built right after part 1, before the iPhone version. | The user wants it now | Asked |
| 133 | Quiet hours are off at first. When on, nothing comes in them, also not at times the user set. It is gathered into one at the end. | Quiet means quiet | Asked |
| 134 | Things that fall on the same minute come as one notification. | Fewer, not more | Approved with the plan |
| 135 | The in-app list is worked out from what is stored. Only when it was last opened is saved. | Nothing is kept twice | Approved with the plan |
| 136 | Late tasks are only counted in a morning notification that has something due. Alone they send nothing. | A daily nag is not calm | Our call, from the approved plan |
| 137 | Habits, routines and tasks with a time of their own stay apart, also at the same minute. Only the app's own ones become one. | Each has its own Done | Our call |
| 138 | A notification for several types uses the next category when its first is silenced on the phone. | Silencing one type should not silence another | Our call |
| 139 | Tasks of a goal on hold still remind. | Today still shows them | Our call |
| 140 | Quiet hours: a check-in whose day is over is not asked for, and last night's habit still counts for last night. | What it says has to be true when it comes | Our call |
| 141 | The list behind the bell is called News. A deadline is news from the start of the user's day. | One that comes in the night is new to someone who looked in the evening | Our call |
| 142 | Before the list was ever opened, only today's and yesterday's things count as new. | An update should not greet everyone with a month of old things | Our call |
| 143 | The app plans pushes and the server only sends them. | One set of rules, and almost no work for the server | Our call |
| 144 | The Worker gets a secret that opens two database functions, never the secret Supabase key. Replaces decision 44. | If it leaks, only coming reminders are exposed | Our call |
| 145 | Every push is data only, and our own Android service shows it. | It can check who is signed in, and take reminders away | Our call |
| 146 | Push covers days 8 to 21 after the app was last opened. | After three weeks, silence is kinder | Our call |
| 147 | A chosen reminder moves by as many days as its task. | It was meant for that distance | Our call |
| 148 | A reminder goes back to the usual one when its task loses its time, or when a new date would leave only the reminder in the past. | No choice should be left that makes no sense | Our call |
| 149 | With Morning off, the line of Deadlines shows and changes the time they share. | Otherwise it could not be changed | Our call |
| 150 | Adding a task with only a date also asks for permission the first time. | The morning notification would name it | Our call |
| 151 | A device's list of pushes may hold 200 items and 200 KB, and an account keeps ten devices. | Two hundred ordinary reminders come to over 100 KB | Our call |
| 152 | A failed push is tried again after 2, 4, 8 and 16 minutes, for up to four hours. | A late reminder is worth less than none | Our call |
| 153 | The Firebase key is the standard one of the project. | The project holds nothing but push, and a narrower key takes many more clicks | Our call |
| 154 | Push on Android is our own small plugin, not Capacitor's. | Capacitor's can't show anything while the app is closed | Our call |
| 155 | A phone's address is Firebase's installation id, not the older token. | Google is replacing the tokens | Our call |
| 156 | A push that comes twice is ignored. | The first may already have been answered | Our call |
| 157 | Other phones hear what was done or put away, not every edit. The rest is right again when the app opens there. | Few cases, and each would cost a push | Our call |
| 158 | On Windows, reminders stay off until switched on for anyone who also uses the Android app. | Nothing should remind twice | Asked |
| 159 | Windows itself keeps the reminders, so there is no icon by the clock and nothing starts with the computer. | They come even when Goalwren is closed | Approved with the plan |
| 160 | On an iPhone, adding Goalwren to the home screen comes before signing in. | A home screen app and Safari don't share what they store | Approved with the plan |
| 161 | The web version, the Windows installer and its update file are hosted on Cloudflare, not in R2 or GitHub releases. | Free, and it still works when the repo becomes private | Approved with the plan |
| 162 | A click on a Windows reminder carries only a random key. What the key stands for is kept on that computer. | Any website or program can open such an address, so a made-up one must do nothing | Claude |
| 163 | "Remind me on this computer" follows the phone until someone chooses: off while an Android phone was seen in the last 22 days. | Nothing should come twice | Claude, from the user's choice |
| 164 | A Windows update goes in when the user closes the window, or with "Restart now". Never while the computer shuts down. | An installer cut short could break the app | Claude |
| 165 | The bell gets no dot for a new version. It stands in About and at the top of News. | The dot is for the user's own things | Claude |
| 166 | One search for the whole app, over whatever screen is there. It also opens screens and adds things. Its own page is gone. | One place to look, on the phone and with Ctrl+K | Claude |
| 167 | Ctrl+K does nothing while a sheet is open. Single keys are also off in a running routine, the weekly review and the welcome. | Nothing half written gets lost | Claude |
| 168 | "Opened last" keeps only ids and addresses, on the device. The journal is never in this search. | Private words stay where they are | Claude |
| 169 | The Start menu shortcut on Windows names a "toast activator" with nothing behind it. | Without it a reminder is gone as soon as its banner is. Proven on GitHub's Windows | Claude, from Microsoft's guide |
| 170 | The web version has our own small service worker instead of Workbox. A new version is used the next time the app opens. | An iPhone may end the app before a waiting version gets its turn | Claude |
| 171 | Push to iPhones goes through Firebase too, only from the home screen app. An iPad counts as an iPhone. | One way of sending, and the owner copies only public values | Claude |
| 172 | An iPhone sets no reminders itself, so the server has all 21 days and gets each change after about 3 seconds. | A web app can't set its own, and a tick has to take its reminder back | Claude |
| 173 | A phone with Android is shown "Get the app" on the web address only once there is a download. | Nobody should be sent to something that isn't there | Claude |
| 174 | On an iPhone the export opens the share menu. | An app on the home screen has no downloads to look at | Claude |
| 175 | The landing page was redesigned: 365 solid blocks that rearrange from a field to a week to a year, and real screens instead of drawings. | The user asked for a far better and more modern page. The first one never showed the app | Claude, at the user's wish |
| 176 | On the landing page only, blocks may have light and shadow, and headlines may be larger than in `DESIGN.md`. | One object that carries the page needs weight | Claude |
| 177 | The logo is four tiles in two corals over two violets. On a dark ground the violets are lighter. It replaces number 36. | The first colours looked like Microsoft's logo | User, out of four |
| 178 | A goal can have a colour of its own, one of the ten. Everything in it follows, and the areas keep theirs. | Asked for on 2026-12-25 | User |
| 179 | The landing page design is approved, with the footer that spells the name in 365 tiles. | – | User, 2026-12-25 |
| 180 | The database empties the trash itself, once an hour, with `pg_cron`. The Worker doesn't do it. | Nothing called the clean-up before. This needs no key and works before Cloudflare is set up | Claude |
| 181 | The landing page is Astro with plain TypeScript, without React or an animation library. | The approved design needs neither, and the page stays at about 21 KB of script | Claude |
| 182 | Until a device has a file in `apps/landing/src/config.ts`, the page says it opens at launch and shows no button. The contact form appears with its key. | Never a button that leads nowhere | Claude |
| 183 | Large text and low screens get the landing page's plain layout with still pictures. | Words must never lie on top of each other | Claude |
| 184 | The landing page goes online by itself from `main`, without waiting for the app's builds. | It doesn't depend on them | Claude |
| 185 | A goal without a colour of its own follows its area, also when the area changes. Choosing one of the ten pins it. | The default stays what it was | Claude, from the user's wish |
| 186 | While a goal is in the trash, its tasks and habits show their area's colour. Restoring it brings its colour back. | Nothing changes by itself when the 30 days are over | Claude |
| 187 | A goal's colour never touches the numbers or the wall about life areas. | They are about the areas | Claude |
| 188 | Backups go to a second, private GitHub repo, locked with a key only the owner has. | Supabase's free plan makes none, and this repo is public | The user |
| 189 | After a crash the app asks before it sends a report. | Nothing leaves the device by itself | The user |
| 190 | Only the owner uses Goalwren until there is a domain. | Resend without one sends to its own account only | The user |
| 191 | The database keeps no statistics about anything people write or choose. | Found by the security review: Postgres's guesses show through the API and cover everybody's rows | Claude |
| 192 | The owner approves a release before it is signed, not after. | The approval is what unlocks the signing keys | Claude, from the security review |
| 193 | The repo stays public. | GitHub offers the owner's approval before a release only there without paying, and no secret is in it | The user |
| 194 | When something is erased after 30 days, its name goes from the history too. | The privacy page promises it | The user |
| 195 | The privacy page names Emmanuel Enne as responsible. | People should know who holds their data | The user |
| 196 | When more pushes are due than fit into a minute, accounts take turns, one push each. | One account can't hold up the others | Claude, from the security review |
| 197 | Firebase's key counts as refused after five accounts in a row, or when nothing gets through. | One odd device must not stop everybody's reminders | Claude, from the security review |
| 198 | Browsers keep `/assets/` for an hour, not a year. | A file that is missing for a moment gets the same rule | Claude, from the security review |
| 199 | Deleting an account needs a sign-in from the last ten minutes, by password or emailed code, and the database checks it. | An open phone in someone's hand is not enough | Approved with the plan |
| 200 | An account may hold 25 MB, trash and markers included. From 80% the app says so and offers "Empty trash". | The free plan has 500 MB for everybody. Heavy daily use needs about 5 years for it | Approved with the plan |
| 201 | In a full account deleting always works. Everything that doesn't fit waits on the device, with one notice. | Nobody may get stuck or lose anything | Claude |
| 202 | Backups keep the last 14 nights and the first copy of each of the last three months. Nights are counted, not days. | A week of failed nights costs no copy, and what someone deleted is gone from all copies within three months | Claude |
| 203 | The nightly job reads with a login of its own that can change nothing. | The main password would open everything | Claude, from the security review |
| 204 | After a restore, each device sends again whatever is newer than the backup, with its real times. | Nothing that is still on a phone may be lost | Claude |
| 205 | Commits in the backup repo carry the owner's name with GitHub's no-reply address. | The owner's email stays out of a public workflow | Claude |
| 206 | Released apps are kept as GitHub Releases, and served from the landing page's address. | Every version stays, and no deployment can lose the downloads | Claude |
| 207 | The Android app asks our own page once a day for a newer version, and tells of each one once on Today. | An app from outside a store doesn't update itself | Approved with the plan |
| 208 | One version number for all apps, in `apps/app/package.json`. Android's is counted from it. | They can't drift apart | Approved with the plan |
| 209 | `cargo audit` stops a release, but not `main`. | A new entry in a public list must not block an urgent fix | Claude |
| 210 | A commit goes to `main` only after "All checks" passed on exactly that commit. | Found by the security review: the database updates from `main` without waiting | Claude, from the security review |
| 211 | With a lock on the journal, nobody touching anything counts as being away: after the chosen time, or a minute for "At once". | A computer stays on long after someone has left it | Claude, from the security review |
| 212 | Signing out is noted first and finished at the next start. The lock comes off last. | Closing the app halfway used to open the journal | Claude, from the security review |
| 213 | One security policy for all apps, made from the Windows one, with named differences. | They can't drift apart | Claude, from the security review |
| 214 | No secret key in the taps of Android's reminders. | Reminders already on their way have none, so taps without one would have to be accepted anyway | Claude |
| 215 | With every change GitHub opens the test app on an emulated Android 14, and `main` waits for it. | Only there the real WebView, Keystore, alarms and Back button are tried | Claude |
| 216 | Crash reports go out through our own small sender, not Sentry's library. | Theirs adds 57 to 90 KB to every start and collects taps, addresses and the console by itself. Ours can only send what is written down in it | Claude |
| 217 | An error's own words are never sent, only one of the sentences we know. | A database error can quote anything that someone wrote | Claude |
| 218 | A failed read from the device's database counts as a crash. | The screen only says that it couldn't open, and nobody would hear why | Claude |
| 219 | Crash reports stay switched off, without question or setting, until there is an address for them. | No question whose answer goes nowhere | Claude |

## To recheck before release

- **Android installs from outside the Play Store.** Google began requiring verified developers in four
  countries on 30 September 2026, with wider rollout planned for 2027. Direct APK installs were reported as
  not blocked yet. Register for verification before sharing widely.
- **Play Store.** New personal developer accounts must run a closed test with at least 12 testers for
  14 days in a row before release.
- **The name.** Web searches found no other Goalwren. Trademark records and domains still need checking,
  best done before the first APK is shared.
