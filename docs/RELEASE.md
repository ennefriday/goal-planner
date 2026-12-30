# Release

The plan for Phase 10. **Approved by the user on 2026-12-30.** Also chosen by them, on
2026-12-25: where backups are kept, asking after a crash, and that only they use Goalwren until they buy a domain.

**Done when** a backup has been restored for real, and the owner uses version 1.0.0. Inviting others follows once there is
a domain.

## What stands in the way today

| Gap | Why it matters |
|---|---|
| No backups | Supabase's free plan makes none. One mistake or a lost project would take everybody's goals and journals |
| Sign-up emails only reach the owner | Resend without a domain sends to its own account's address only, so nobody else can sign up. Fine for now: the user wants to be the only one until they have a domain |
| Test apps only | They are signed with a test key. The real app needs its own key, made once and never lost |
| Nobody hears about a new Android version | An app from outside a store doesn't update itself |
| Crashes stay unseen | We only know what someone tells us |

## 1. Backups

- **Every night** GitHub copies the whole database, sign-in accounts included.
- **The copy is locked before it is stored**, with a public key. Only the owner has the private key that opens it, in the
  same two safe places as the signing key. It is never on GitHub. This repo is public, so no copy, locked or not, goes
  into it or into its build files.
- **Kept in a second, private GitHub repo** that holds nothing else. The job gets a key that can only write there.
- **How long:** the last 14 nights and the last 3 months' first nights. Older ones are deleted, so a deleted account is gone
  from the backups after about 3 months at most. The privacy page says so.
- **Each copy is tried at once:** before it is locked, it is put into an empty throwaway database, and the rows of every
  table are counted on both sides. A copy that doesn't match counts as failed.
- **A failure is loud:** GitHub emails the owner. GitHub switches timed jobs in a public repo off after 60 days without a
  change, so the job also says when that is near.
- **One restore for real:** into a second, empty Supabase project, following written steps, with a phone that signs in
  there afterwards. The time it took is written down.

**Devices after a restore.** The server is then older than the phones. A phone notices, sends what it still has to send,
and downloads everything again. What it had sent *after* the backup was made is only on the phone by then, so it has to
send that again as well. This is built and tested before the real restore.

## 2. Security review

Four reviews that don't depend on each other, each by someone who didn't write the code:

1. **Database:** every table and function, tried as a stranger, as another user and with a changed app.
2. **App:** where sign-in is kept, the journal lock, links that open the app, what other apps can reach on Android, and
   what a hostile journal text could do.
3. **Servers:** the push program, the web version, the landing page and its form.
4. **The way to a release:** GitHub's jobs and keys, every library, and the whole history of the repo searched for secrets.

Each finding is proven, fixed and gets a test, or is written down with the reason it stays. `SECURITY.md` holds the
result, how to report a problem, and what to do if a key leaks.

## 3. Accounts

- **Deleting an account asks who you are again,** with the password or a code. The database checks it too, not only the
  app. Then everything goes at once, as today.
- **A limit for each account:** 25 MB of text, which is many years of daily use. At 80% Settings says so. When it is full,
  deleting still works, nothing on the device is lost, and the message says what to do. The free plan holds 500 MB in all.
- **Someone who tries passwords or codes again and again** is slowed down. Supabase does this. We check its settings.

## 4. Crash reports

With Sentry's free plan. A report has the error, the place in the code, the app's version, and the kind of device.

- **Never in it:** words the user wrote, names of goals or habits, the email, the IP address, what was tapped before, or
  pictures of the screen. The text of an error is cut down to known words, because it could quote something.
- **Nothing is sent by itself.** The next time the app opens after a crash, it asks "Send a crash report?", with Send, Always
  and Don't send. Settings shows the choice and can change it, and the privacy page explains it.
- Without internet, a report the user agreed to is kept and sent later.
- A test sends a made-up crash full of private words, and checks that none of them leaves the device.

## 5. The real apps

- **One version number** for Android, Windows and the web, starting at 1.0.0.
- **The Android signing key** is made by the owner, on their own computer, with the steps in `setup/android.md`. It goes
  into two safe places and into GitHub's environment `release`. Claude never sees it.
- **One release button** on GitHub. It runs every check and builds both apps, and then **waits for the owner to approve**.
  Only then are they signed, checked against the known fingerprints, and put onto the landing page with their version.
- **"A new version is ready"** on Android: a quiet line on Today, at most once for each version. A tap opens the download.
  Windows already updates by itself, and the web version as well.
- **From the test app to the real one:** they are two apps. Signing in brings everything over.
- A release that turns out bad is replaced by a new one with a higher number. Phones don't accept an older one.

### Making a release

For the owner. About an hour, of which you need five minutes. The first time, do these guides before:
[setup/github.md](setup/github.md), [setup/android.md](setup/android.md) and [setup/windows.md](setup/windows.md).

1. Ask in chat which version comes next. It is a number like `1.0.0`, and it has to be on `main` already.
2. Open the repository on GitHub, then **Actions**, and **Release** on the left.
3. Press **Run workflow** on the right. Leave **Branch: main**, type the version, and press the green **Run workflow**.
   **You should see** a new line, "Release 1.0.0", after a few seconds. Open it.
4. If it stops within a minute with a red cross, nothing has happened. Open **Is everything there?**: it says in plain words
   what is missing.
5. Otherwise wait about half an hour. GitHub sends you an email when it needs you.
   **You should see** "Review deployments" at the top, and further down the version and a long number for each app.
6. Do you want this version to go out, and did you press the button yourself? Then choose **Review deployments**, tick
   **release**, and press **Approve and deploy**. If anything looks strange, press **Reject**. Nothing has gone out until then.
7. After about ten minutes, **you should see** green ticks everywhere, and "Goalwren 1.0.0 is out".
8. Open the landing page on your phone and install it. That is the proof that counts.

| If it stops | What it means |
|---|---|
| Before you approved | Nothing went out. Send the red words in chat |
| At **Sign** | A key or a password in GitHub's environment `release` is missing or doesn't fit. The red words say which guide |
| At **Check the signatures** | The apps were signed with another key than the known one. Nothing went out. Don't try again: say so in chat at once |
| At **Put it online** or later | The version exists on GitHub, but may not be on the page. Press **Re-run jobs**, **Re-run failed jobs**. Still red: say so in chat |

A version that is bad is never taken back. The next one, with a higher number, replaces it.

### How it is built

```
button → ready → checks, android, windows → THE OWNER → sign → verify → keep → page → publish → compare
```

- `.github/workflows/release.yml` holds the jobs, and `apps/app/scripts/release` what they run. Only `sign` has the signing
  keys. It builds nothing and installs only Tauri's signing program.
- **One version**, in `apps/app/package.json`. Android's own number is counted from it: 1.10.2 is 11002. Cloudflare gets it as
  the note of each deployment.
- **What is known** is in the repo: `OUR_SITE` and `ANDROID_CERTIFICATE` in `packages/platform/src/known.ts`, `pubkey` and
  `endpoints` in `tauri.conf.json`. The owner also keeps both fingerprints outside the repo.
- **GitHub keeps every release**, with both files and `release.json`. Each deployment of the landing page fetches the newest
  one from there and checks it again. So the page never loses its downloads and never goes back to old values. If they can't
  be had, the page isn't deployed.
- On the page: `/download/Goalwren-1.0.0.apk`, `/download/latest.json` for the buttons and the Android app, and
  `/windows/` with the installer and Tauri's `latest.json`. No file may be over 25 MB, which is Cloudflare's limit.
- GitHub tries the whole way with throwaway keys at every change (`rehearse.ts`), and the lines of `setup/android.md` on a
  real Windows (`android-key.ps1`).

## 6. Installing on Android

Google is starting to require that developers register, also for apps from outside its store. It began in Brazil,
Indonesia, Singapore and Thailand on 30 September 2026, and Google says it comes to all countries in 2027.

- **Free account for small groups:** up to 50 devices, no ID card, for students and hobbyists. Each device is invited.
  It needs a Google account with two-step sign-in and a Google payments profile.
- **Full account:** any number of devices, with proof of identity.
- **Plan:** none while only the owner uses it, the free one before the first invitations, the full one with the Play Store. Google's pages don't say whether
  an app can move from one to the other. That is asked **before** `app.goalwren.mobile` is registered.

## 7. Speed on a low-cost phone

Measured with three years of made-up history, on a slowed-down processor and then on the owner's phone: a Samsung Galaxy
A04e with Android 14.

| What | At most |
|---|---|
| Opening the app until Today can be used | 2.5 seconds |
| A tick until it shows | 0.1 seconds |
| Going from one screen to another | 0.4 seconds |
| Opening the app straight on Progress (1.6 seconds today) | 1.5 seconds |

Also: the size of the app, the battery over a day, and long lists.

## 8. Documents

`SECURITY.md`, `TESTING.md` (what must pass, and the list to go through on real devices), this file with the steps of a
release and of a restore, `MIGRATION-EXPO.md`, and an up-to-date `README.md`.

## Order

1. **At the same time:** the four reviews, backups, accounts and limits, the way to a release with the update line.
2. **Then:** crash reports, speed, and fixing what the reviews found.
3. **With the owner:** the keys, the real restore, and an hour on the phone, the computer and the iPhone.
4. **Version 1.0.0**, for the owner alone. The invitations come after the domain.

## What the owner does

| Step | Time | Needed for |
|---|---|---|
| Later: a domain, with Resend | 30 minutes, and a yearly price | Anyone else signing up, and an address that stays the same for iPhones |
| The two Cloudflare keys | 10 minutes | Everything that is online |
| The signing key and the backup key | 20 minutes, on a computer | The real app and the backups |
| The database's address with its password, into GitHub's secrets | 5 minutes | Backups |
| A free Sentry account | 5 minutes | Crash reports |
| A second, empty Supabase project | 5 minutes | The restore for real |
| Later: Google's free developer account | 15 minutes | Installing on other people's phones |
| GitHub's settings, in `setup/github.md` | 20 minutes | Keys that no branch can read, and the approval before a release |

The repo stays public: decided by the user on 2026-12-30. No secret is in it, and GitHub offers the approval only there,
unless one pays.

## Not in this phase

The Play Store, a paid Windows certificate (Windows goes on warning at the first install), payments, other languages, Mac.

## To check while building

- Whether Sentry keeps the data in Europe, and that this is chosen when the account is made.
- That a nightly copy is enough for Supabase not to pause the project. Free projects pause after a week without use.
