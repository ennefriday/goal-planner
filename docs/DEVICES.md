# iPhone and Windows

The plan for Phase 8, approved by the user on 2026-12-24. The user can test on a Windows computer and on an iPhone.

The screens are the same everywhere. This is about what differs: getting the app, opening it offline, reminders, updates,
and on a computer the keyboard.

## Part 1: Windows

Built. Not yet proven on a real computer: that a reminder comes while Goalwren is closed, that a click on it opens the
right place, and an update from one version to the next. "Try it on Windows" below is the list for that.

### Reminders on the computer

- Windows itself keeps the reminders of the next seven days, as Android does. They come at their time **even when
  Goalwren is closed**. So there is no icon by the clock and nothing that starts with the computer.
- The same plan, words and quiet hours as on the phone. A click opens the right place, and Done and Snooze work. Both open
  Goalwren for a moment.
- What is done, moved or deleted also leaves the notification centre, and signing out takes away everything.
- **"Remind me on this computer"** in Settings, Notifications is for this computer only and isn't synced. Until someone
  uses it, it goes by itself: off while the account has an Android phone that was used in the last 22 days, on otherwise
  from the first habit, routine or task with a time. So nothing reminds twice.
- Windows asks for no permission. If notifications are blocked in its settings, the page says so and opens them.
- A computer that was off or asleep at the time shows a reminder only up to five minutes later. After that it is dropped,
  and Today shows it.

How it works:

```
applyReminders() → computer-reminders.ts → our commands (src-tauri/src/reminders.rs) → src-tauri/reminders → Windows
click → goalwren://reminder/done/<key> → the installed app → the one that already runs, if any → taps.ts → answer.ts
```

- Notifications belong to the app whose id the shortcut in the Start menu carries. Our installer sets it, and also registers
  the address. The test app has its own of both, so the two never mix. **Without that shortcut nothing is shown.**
- The shortcut also names a "toast activator" (`src-tauri/installer.nsh`), an id behind which there is nothing. Microsoft
  calls it a stub CLSID. **Without it a reminder is gone as soon as its banner is**: it isn't in the notification centre,
  so whoever was away never sees it, and the app can't take it away. It allows only clicks that open an address, as ours
  do. An update adds it to an older installation, and uninstalling removes it with the shortcut.
- The address holds what was clicked and a random key, and nothing else. What the key stands for is on this computer
  only. Any website could open such an address, but only a key of a reminder that was really set does anything, and only
  what a click on that reminder would. Anything that doesn't look exactly like it is dropped before the page hears of it.
- The page may use eight commands of ours and set the title bar's theme, each allowed by name
  (`src-tauri/capabilities/main.json`). It can't reach files or start programs. The security policy is as before.

### Keyboard

| Key | Does |
|---|---|
| `Ctrl` + `K` (`Cmd` + `K` on a Mac) | Opens search over the screen there is. It also finds the app's screens, and "Add a task", "Add a habit", "New entry" |
| `N` | Adds a task, over the screen there is |
| `T` | Goes to Today |
| `1` to `8` | Opens a place in the sidebar: Today, Goals, Habits, Routines, Calendar, Journal, Progress, Settings |
| `?` | Shows this list |

- Single keys do nothing while typing, while a sheet, dialog or menu is open, while the journal's PIN is asked, with
  `Ctrl`, `Alt` or `Cmd` held, or on a screen without the menu (welcome, sign-in, a routine that runs, the weekly review).
  A held key counts once. They work in any browser on a computer too, and on a phone with a real keyboard.
- `Ctrl` + `K` does nothing in the welcome, on the sign-in screen or while a sheet is open, so that nothing half written
  is left behind.
- Letters follow what is printed on the key. A keyboard without Latin letters goes by where the key sits.
- The list has one switch, "Keyboard shortcuts", for the single keys, kept on this device. On a computer the list is also
  in Settings, About, and tooltips name the keys. Phones show none of this.

### The window

- Opens where and as large as it was left, or where Windows likes if that screen is gone. It stays hidden until the page
  has its theme, so it doesn't flash white.
- A second start brings the open window to the front.
- Its title bar follows the theme.

### Updates

- Goalwren looks for a new version when it opens and once a day, and downloads it quietly. Then one line in Settings, About
  and in News says "A new version is ready" with "Restart now". The bell gets no dot for it.
- **Otherwise it is put in place when the window is closed**, so the next start is the new version. Not when the computer is
  shut down: then it is downloaded again another time.
- Each update is signed with a key of our own. **Losing it means everyone must install again by hand**, as with the Android
  key, so it is kept the same way. The owner makes it: `setup/windows.md`.
- Nothing is looked for while the address of the updates isn't set. It is one setting, `endpoints` in `tauri.conf.json`.
- The test app never updates itself. It would become the real one.
- Windows still warns at the first install, because a certificate costs money every year. Decide at the release.

### What checks it

| Where | What |
|---|---|
| Everywhere | The plan, the switch, clicks and the update line, on an imitated Windows (`e2e/windows`) |
| GitHub's Windows machine | Really sets, lists and removes reminders. Installs the test app silently, then checks the shortcut, the address, **that a reminder comes while the app is closed and stays**, that an address opens the app, one window only, the update over it and the uninstalling (`apps/app/scripts/installed.ps1`) |
| Your computer | What needs a hand and an eye: below |

### Try it on Windows

About 15 minutes. The installer is on GitHub: **Actions**, the newest green run, at the bottom under **Artifacts**:
`goalwren-dev-windows`. Unpack it and open the installer. Windows warns, because there is no paid certificate: **More
info**, **Run anyway**. If you have installed the test app before, install this one over it.

| # | Do this | Pass when |
|---|---|---|
| 1 | Sign in. Open **Settings**, **Notifications** | **Remind me on this computer** is there. It is off if you use the Android app |
| 2 | Switch it on. **Send a test**, **Send a test reminder**, then **close Goalwren** | It comes a minute later, with the name Goalwren Dev and its icon. Left alone, it is still in the notification centre later (`Windows` + `N`) |
| 3 | Press **Done** on it | Goalwren opens, and the list under **Send a test** says **Done at …** |
| 4 | Add a task for two minutes from now. Close Goalwren. Click the reminder itself, not a button | The task opens |
| 5 | The same again, but leave Goalwren open behind another window | The window comes to the front. There is only one |
| 6 | The same again. When it comes, tick the task in Goalwren instead | The reminder leaves the notification centre (`Windows` + `N`) |
| 7 | Move the window, make it smaller, close it and open it again | It is where it was |
| 8 | **Settings**, **Look**: choose dark, then light | The title bar changes too |
| 9 | Add a task for three minutes from now, sign out, and wait | Nothing comes |

If something doesn't arrive, first look at **Reminders not arriving?** in Settings, Notifications. Then say in chat which
number it was and what you saw.

## Part 2: the web version for iPhone

### Getting it

- On an iPhone, the address first shows one screen: "Put Goalwren on your home screen", with the two taps drawn as they
  look there. It comes **before** signing in, because an iPhone keeps a home screen app and Safari apart: whoever signs in
  first would have to do it again. "Use it here" is the small way past it.
- On an Android phone it points to the app first, with the same small way past it.
- It has its own icon and opening screen in both themes, and no browser bars. Nothing hides behind the notch or the line at
  the bottom.

### Offline

- After the first visit it opens and works without a connection, like the others.
- A new version is fetched in the background and used the next time it opens.
- iPhones can clear the storage of a site that isn't used, but not of an app on the home screen. We also ask to keep it, and
  everything is in the account anyway.

### Reminders

- An iPhone can't set its own. The server sends all of them, for 21 days ahead, through the same Worker. So they need an
  internet connection, and the keys of `docs/setup/push.md`.
- The list goes to the server soon after every change, because a tick has to take its reminder back.
- iPhones ask for permission only after a tap, so a button in the welcome and in Settings does. It works from iOS 16.4 on,
  and only from the home screen. Anywhere else one line says so.
- A tap opens the right place. Buttons such as Done may not exist there: we will see on a real iPhone.

### Hosting

- The files are on Cloudflare, put there by GitHub from `main`, like the Worker.
- **The address matters.** Everything on an iPhone belongs to it. If it changes later, people have to sign in and add
  Goalwren to the home screen again. Until there is a domain, only the owner should use it.
- Strict security headers, as strict as in the Windows app.

## Tried first, before building on it

1. Windows: a reminder set by the installed app comes with the app closed (GitHub tries it with each build), and a click opens the right
   place (needs the owner's computer).
2. iPhone: a push arrives on the home screen app while it is closed.

If the first fails, reminders come while Goalwren runs, with an icon by the clock. If the second fails, iPhones get no
reminders until there is a real iPhone app, and the welcome says so.

## Tests

- Browser tests also run in WebKit, the engine of Safari, on GitHub: opening, signing in, offline, storage, the journal.
- The Windows installer and its update are tried on GitHub's Windows machine as far as it goes.
- What only real devices prove is on a short list for the owner, in simple steps.

## Not in this phase

Android updates and the signing keys (Phase 10), Google sign-in on Windows, a paid Windows certificate, Mac.

| Checked on 2026-12-24 | Source |
|---|---|
| Windows shows scheduled notifications while the app is closed, at most 4,096, and drops them after five minutes | [Microsoft](https://learn.microsoft.com/en-us/windows/apps/design/shell/tiles-and-notifications/scheduled-toast) |
| Notifications of an app without a package stay in the notification centre only with a CLSID on that shortcut. It may be a stub, and then only addresses can be opened | [Microsoft](https://github.com/MicrosoftDocs/windows-dev-docs/blob/0444d723df84bdeb4acb8d146167d28bad3c0197/hub/apps/develop/notifications/app-notifications/toast-desktop-apps.md), a page taken down on 2026-04-09 in favour of the Windows App SDK |
| A desktop app needs a shortcut in the Start menu with its id before it can show notifications | [Microsoft](https://learn.microsoft.com/en-us/windows/win32/shell/enable-desktop-toast-with-appusermodelid) |
| Updates of a Tauri app have to be signed, and need only a file on a web address | [Tauri](https://v2.tauri.app/plugin/updater/) |
| Files up to 25 MB can be hosted for free | [Cloudflare](https://developers.cloudflare.com/workers/platform/limits/) |
| Push on iPhone: iOS 16.4, home screen only, asked for by a tap, and each one must show something | [Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers), [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) |
| Home screen apps keep their storage | [WebKit](https://webkit.org/tracking-prevention/) |
