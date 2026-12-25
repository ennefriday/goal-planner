# Release

The plan for Phase 10. The user is reading it, and nothing is built before they approve it. Already chosen by them on
2026-12-25: where backups are kept, asking after a crash, and Gmail for the sign-up emails until there is a domain.

**Done when** a backup has been restored for real, and the invited people use Goalwren.

## What stands in the way today

| Gap | Why it matters |
|---|---|
| No backups | Supabase's free plan makes none. One mistake or a lost project would take everybody's goals and journals |
| Sign-up emails only reach the owner | Resend without a domain sends to its own account's address only, so nobody else can sign up |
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
  into two safe places and into GitHub's secrets. Claude never sees it.
- **One release button** on GitHub. It runs every check, builds and signs both apps, checks the signatures against the
  known ones, and then **waits for the owner to approve**. Only then do the files and the version go onto the landing page.
- **"A new version is ready"** on Android: a quiet line on Today, at most once for each version. A tap opens the download.
  Windows already updates by itself, and the web version as well.
- **From the test app to the real one:** they are two apps. Signing in brings everything over.
- A release that turns out bad is replaced by a new one with a higher number. Phones don't accept an older one.

## 6. Installing on Android

Google is starting to require that developers register, also for apps from outside its store. It began in Brazil,
Indonesia, Singapore and Thailand on 30 September 2026, and Google says it comes to all countries in 2027.

- **Free account for small groups:** up to 50 devices, no ID card, for students and hobbyists. Each device is invited.
  It needs a Google account with two-step sign-in and a Google payments profile.
- **Full account:** any number of devices, with proof of identity.
- **Plan:** the free one before the first invitations, the full one with the Play Store. Google's pages don't say whether
  an app can move from one to the other. That is asked **before** `app.goalwren.mobile` is registered.

## 7. Speed on a low-cost phone

Measured with three years of made-up history, on a slowed-down processor and then on the owner's phone.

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
4. **Version 1.0.0**, first for the owner alone, for three days. Then the invitations.

## What the owner does

| Step | Time | Needed for |
|---|---|---|
| A Gmail account only for Goalwren, set in Supabase in place of Resend: part 1 of `setup/sign-in.md` | 15 minutes | Anyone else signing up |
| Later: a domain, with Resend | 30 minutes, and a yearly price | An address of its own. iPhone users set up again when it changes |
| The two Cloudflare keys | 10 minutes | Everything that is online |
| The signing key and the backup key | 20 minutes, on a computer | The real app and the backups |
| The database's address with its password, into GitHub's secrets | 5 minutes | Backups |
| A free Sentry account | 5 minutes | Crash reports |
| A second, empty Supabase project | 5 minutes | The restore for real |
| Google's free developer account | 15 minutes | Installing on other people's phones |
| Making the repo private, or deciding that it stays public | 1 minute | The user wanted it private when done |

A private repo has a monthly limit on free build minutes, and our checks use many. Before the switch they are measured,
and made fewer if needed.

## Not in this phase

The Play Store, a paid Windows certificate (Windows goes on warning at the first install), payments, other languages, Mac.

## To check while building

- How many emails Gmail sends in a day, and that its emails don't land in spam.
- Whether Sentry keeps the data in Europe, and that this is chosen when the account is made.
- That a nightly copy is enough for Supabase not to pause the project. Free projects pause after a week without use.
