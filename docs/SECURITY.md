# Security

What Goalwren protects, how, and where that ends. Checked on 2026-12-30 by four reviews (`RELEASE.md`, "2. Security review").

## What is protected

| What | How |
|---|---|
| An account's things on the server | Only the signed-in owner can read or change them. The database itself checks every row, not only the app |
| The way there | Always encrypted. The app can reach its own server and nothing else, besides Sentry once crash reports are set up. The Android app also asks our own page for a new version, and an iPhone reaches Google's push service |
| An account's things on a device | They stay in the app's own storage. On Android no other app can read it, and nothing goes into a backup or over a cable to another phone |
| The sign-in on Android | Encrypted with a key that stays in the phone's own safe, the Keystore |
| The journal, from someone who holds the unlocked device | A PIN or a fingerprint. More below |
| The app, from foreign code | A security policy lets it run only its own files. Android, Windows and the web have the same one, from one place, with a few named differences (`apps/app/policy.ts`) |
| What broke, in a crash report | Only with a yes, and without a word that the user wrote. More below |
| What people write | It is always shown as plain text or cleaned first. It can't run anything or load a picture from elsewhere |
| The account, from someone who holds the signed-in device | Deleting it takes the password or a code from the email, and the database checks that too |
| Windows updates, once they are switched on | Installed only with our signature, and never an older version |

## The journal lock

- Locked, no words of the journal show anywhere: no entries, titles or tags, and no win or "do better" lines.
- It locks when the app closes, after the chosen time away, and after the same time without a key, a click or a touch.
- With a lock set, every screen with words of the journal stays out of Android's recent apps and screenshots.
- After five wrong PINs it waits, up to 15 minutes. A restart, another date or more tabs don't shorten that.
- Only a scrambled check of the PIN is kept. A new PIN can't be set while the journal is locked.
- An export asks for the PIN or the finger every time.
- Signing out clears the device first and takes the lock off last. If the app is closed in the middle, the next start
  finishes it before anything shows.

## Crash reports

Off until there is an address for them (`setup/crash-reports.md`).

- **Nothing goes out without a yes,** for one report or for all. The user can read each one word for word before.
- **The text of an error is never sent.** It is compared with about 35 sentences we know, such as "is not a function", and the known
  sentence goes in. Of a kind of error only a known name, and of a place in the code only one in our own files. The names of
  functions are left out on the page, because one can be called like something the user wrote.
- **Not in it either:** email, account or row ids, the screens' addresses, taps, the console, the time of the crash, pictures.
- **Sentry sees the internet address** it comes from, as every server does. Each report tells it not to keep that, and the
  owner switches it off there as well.
- **On the device** the same shortened notes are kept, at most three, for five days. They have no private words, so signing out
  doesn't remove them.
- Tests put private words into every field an error has, in the page, in Java and in Rust, and look at everything that leaves.

## Known limits

These stay, and we know them.

- **The lock hides, it doesn't encrypt.** Someone who can read the device's storage can read the journal.
- **On Windows and in a browser nothing is encrypted on the device.** Any program that the same person starts can read the
  sign-in and the data. The check of a 4-digit PIN can be guessed there in minutes, so don't reuse your phone's PIN.
- **"Forgot PIN?" works with a code from the email.** Someone who holds the unlocked phone, with the mailbox on it, can open
  the journal that way. Asking only for the password would shut out people who sign in with Google.
- **A fingerprint added to the phone later** opens the journal too, if the fingerprint is switched on. Adding one needs the
  phone's own code.
- **Deleting an account happens on the server first.** If the app is closed right after that, what was on the device stays
  there, behind the lock. Settings then offers "Clear this device".
- **Moods show while the journal is locked,** on Progress and in the calendar. The words don't.
- **Another Android app can send Goalwren a made-up tap on a reminder.** It can open a screen, and tick something only if it
  knows its long random id. It can't read anything, and the journal stays locked. A key in each tap would close this, but the
  reminders and pushes that are already on their way don't have one.
- **If a phone's Keystore fails,** the sign-in is kept without encryption, in the app's own storage.
- **After signing out** the ids of up to four items opened from the search stay on the device, without any words.
- **Test apps are open for developers.** Someone with the unlocked phone and a cable can read everything in one. Remove it once
  the real app is there.
- **No end-to-end encryption.** Whoever runs Goalwren and its database could read what is in it. The privacy page says so.

## Results of the reviews

| Review | Found | State |
|---|---|---|
| Database | 2: 1 medium, 1 low | Fixed, each with a test: no statistics about what people write, and a limit for each account |
| App | 11: 1 high, 3 medium, 7 low | All fixed, each with a test. What needs a real device is below |
| Servers and the way to a release | 15: 3 high, 4 medium, 8 low | Fixed in the code. Three need the owner's settings on GitHub, `setup/github.md`: the Cloudflare keys in their own place, the approval before signing, and the rule for `main`. Two stay as known limits: the test app's key is worth nothing, and mail through the contact form can pretend to be from anyone |

### App: still to try on real devices

| Where | What |
|---|---|
| Android | With crash reports set up: end the app with `adb shell am crash app.goalwren.mobile`. Three seconds after the next start Today asks, and after Send the report is at Sentry, without an internet address |
| Android | The export and a fingerprint work with the security policy. That the app opens, signs in, goes back and reminds with the app closed is tried on an emulated Android 14 with every change |
| Android | A tap on a reminder opens Goalwren once, also when it is already open |
| Android | Today with yesterday's line, with a lock set: recent apps show an empty picture |
| Android 12 and up | Copying to a new phone brings Goalwren without its data |
| Windows | With "At once": minimise and restore, then Windows + L. The journal is locked both times, or at the latest after a minute |

## Reporting a problem

Write through the contact form on Goalwren's website. Say what you did, what happened, and on which device. Please leave out
passwords and other people's data, and don't open a public issue on GitHub before it is fixed.

## If a key leaks

Replace it first, look for the reason after that. Never send the key itself to anyone, also not in chat.

| Key | What to do |
|---|---|
| Worker's secret, Firebase key, Cloudflare token | `setup/push.md`, "If a key ever gets out" |
| Windows signing key or its password | `setup/windows.md`, "If something happens" |
| Android signing key or its password | `setup/android.md`, "If something happens" |
| Anything of the backups | `RELEASE.md`, "If a key gets out" |
| Gmail app password, Resend key, Google client secret | `setup/sign-in.md`: make a new one in the same step, then delete the old one |
| Supabase secret key or database password | Replace it in Supabase under the project's settings. The app and the Worker don't use them. If the backups were set up with the password, also do their step 5 again |
| A user's password, or a lost phone | Change the password on another device. That ends the sign-in on the lost one, but what is already on it stays there |

The Supabase address and publishable key, the address for crash reports, the Firebase web values, the Google client ID and the Web3Forms key are public. They
stand in the app, and nobody can do harm with them alone.
