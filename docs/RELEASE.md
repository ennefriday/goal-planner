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
- **The job can only read the database**, with a login of its own instead of the main password. Its secrets are in a GitHub
  environment that only `main` may use.
- **How long:** the last 14 nights and the last 3 months' first nights. Older ones are deleted, so a deleted account is gone
  from the backups after about 3 months at most. The privacy page says so.
- **Each copy is tried at once:** before it is locked, it is put into an empty throwaway database, and the rows of every
  table are counted on both sides. A copy that doesn't match counts as failed. The log is public, so it only says which step
  failed.
- **A failure is loud:** GitHub emails the owner. GitHub switches timed jobs in a public repo off after 60 days without a
  change, so the job also says when that is near.
- **One restore for real:** into a second, empty Supabase project, following written steps, with a phone that signs in
  there afterwards. The time it took is written down.

**Devices after a restore.** The server is then older than the phones. A phone notices, sends what it still has to send,
and downloads everything again. What it had sent *after* the backup was made is only on the phone by then, so it has to
send that again as well. The rules are in `SYNC.md`, "After a restore". The steps are at the end of this file: "Setting up
the backups" and "Restoring a backup".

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
- At most three reports are kept, for five days. The same crash is asked about once.
- What the owner sets up, and how a report is read: `setup/crash-reports.md`.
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
| "Setting up the backups", below | 30 minutes, on a computer | Backups |
| A free Sentry account: `setup/crash-reports.md` | 10 minutes | Crash reports |
| A second, empty Supabase project | 5 minutes | The restore for real |
| Later: Google's free developer account | 15 minutes | Installing on other people's phones |
| GitHub's settings, in `setup/github.md` | 20 minutes | Keys that no branch can read, and the approval before a release |

The repo stays public: decided by the user on 2026-12-30. No secret is in it, and GitHub offers the approval only there,
unless one pays.

## Not in this phase

The Play Store, a paid Windows certificate (Windows goes on warning at the first install), payments, other languages, Mac.

## To check while building

- That a nightly copy is enough for Supabase not to pause the project. Its guide says that a few requests to the database each
  day are typically enough, and that it sends an email about a week before it pauses one. The copy makes dozens each night.

## Setting up the backups

For the owner. No coding needed. About 30 minutes on a Windows computer. Until it is done nothing breaks: the job stays green
and says what is missing.

You make one key pair of your own, a second private repo, and a login for the job that can only read. Do the steps in this
order. Keep a Notepad window open for the pieces in between, and close it **without saving** at the end.

### What you may share, and what never

| Fine to share, also in chat | Never share, not in chat, not in any repo |
|---|---|
| Your backup's **public** key (`age1…`) | The file `goalwren-backup-key.txt`. It opens every backup |
| The name of the private repo | The database's address with a password in it |
| The file `goalwren-deploy.pub` | The file `goalwren-deploy`, without `.pub` |

**If you lose `goalwren-backup-key.txt`, nobody can open the backups any more.** Not GitHub, not Supabase, and not Claude.

### 1. Your key pair

1. Open [this page](https://github.com/FiloSottile/age/releases/tag/v1.4.0). It belongs to `age`, a small program that locks
   files.
2. Under **Assets**, download `age-v1.4.0-windows-amd64.zip`.
3. In your **Downloads** folder, right-click it, choose **Extract all**, then **Extract**. Open the folder `age` in it, until
   you see `age.exe` and `age-keygen.exe`.
4. Right-click an empty spot there and choose **Open in Terminal**. On Windows 10, hold `Shift` while you right-click and
   choose the line with **PowerShell**.
5. Paste this line and press `Enter`:

   ```
   .\age-keygen.exe -pq=false -o goalwren-backup-key.txt
   ```
6. **You should see** `Public key: age1` and 58 more letters and numbers. There is a new file `goalwren-backup-key.txt` in
   the folder.
7. Put that **file** into two safe places, the same two as the signing key: for example your password manager and a USB stick
   that you keep somewhere else. Open it once from each place, to be sure that it is there. **You should see** a line that
   starts with `AGE-SECRET-KEY-`.
8. Copy the public key into Notepad: what stands behind `# public key: ` in the file. It starts with `age1`.

Leave the Terminal window open.

### 2. The private repo

1. Open [github.com/new](https://github.com/new).
2. Name: `goalwren-backups`. Choose **Private**. Leave everything else as it is, also without a README. Press
   **Create repository**.
3. **You should see** a nearly empty page, with the word **Private** next to the name.
4. Write into Notepad: `ennefriday/goalwren-backups`.

### 3. A key for that repo

With it the job can write into this one repo, and nowhere else.

1. In the Terminal window, paste this line and press `Enter`:

   ```
   ssh-keygen -t ed25519 -C goalwren-backup -f goalwren-deploy
   ```
2. It asks for a passphrase twice. Press `Enter` both times, without typing anything.
3. **You should see** a small picture made of signs, and two new files: `goalwren-deploy` and `goalwren-deploy.pub`.
4. On GitHub, open the repo `goalwren-backups`, then **Settings**, **Deploy keys**, **Add deploy key**.
5. Title: `Nightly backup`. Open `goalwren-deploy.pub` with Notepad, copy the one line in it, and paste it under **Key**.
6. Tick **Allow write access**. Press **Add key**.
7. **You should see** the key in the list, with **Read/write** next to it.

### 4. A login that can only read

1. Open your project on [supabase.com/dashboard](https://supabase.com/dashboard), then **SQL Editor** on the left.
2. Start a new query, paste this line and press **Run**:

   ```sql
   select private.new_backup_login();
   ```
3. **You should see** one row with 64 letters and numbers. That is the password. It is shown once. Copy only those into
   Notepad. If it says that the function does not exist, the database has not been updated yet. Say so in chat.
4. At the top of the page, press **Connect**, and choose **Session pooler**. GitHub can't use the direct address.
5. Copy the address into Notepad. It looks like this, with other letters and another place:

   ```
   postgresql://postgres.abcdefgh:[YOUR-PASSWORD]@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
   ```
6. Change two things in it. `postgres.` near the start becomes `goalwren_backup.`, with the dot. `[YOUR-PASSWORD]` becomes the
   64 letters and numbers, without the brackets. Then it looks like this:

   ```
   postgresql://goalwren_backup.abcdefgh:0a1b2c…@aws-0-eu-west-1.pooler.supabase.com:5432/postgres
   ```

If step 3 gives an error, or the job later says that the database doesn't accept the user: use the first address as it is, and
put your database password where `[YOUR-PASSWORD]` stands. That is your main password and can change everything, so tell us in
chat that you did, but never the password.

### 5. Give both to GitHub

1. Open the repo `goal-planner` on GitHub, then **Settings**, **Environments**.
2. If `backup` is in the list, open it. If not, press **New environment**, name it `backup` and press
   **Configure environment**.
3. Under **Deployment branches and tags**, choose **Selected branches and tags**, then **Add deployment branch or tag rule**.
   Type `main` and press **Add rule**.
4. **You should see** `main` in that list, and nothing else. This is what keeps your secrets away from every other branch.
5. Under **Environment secrets**, press **Add environment secret**. Add these two, one after the other:

   | Name | Value |
   |---|---|
   | `SUPABASE_DB_URL` | the whole address from step 4 |
   | `BACKUP_DEPLOY_KEY` | everything in the file `goalwren-deploy`, opened with Notepad, from `-----BEGIN` to `END OPENSSH PRIVATE KEY-----` |

6. Under **Environment variables**, press **Add environment variable**. Add these two:

   | Name | Value |
   |---|---|
   | `BACKUP_PUBLIC_KEY` | the public key, which starts with `age1` |
   | `BACKUP_REPO` | `ennefriday/goalwren-backups` |

7. **You should see** two names under secrets and two under variables. The names must be exactly these. Add nothing under
   **Settings**, **Secrets and variables**: every branch could read it there.

### 6. The first copy

1. In `goal-planner`, open **Actions**, choose **Backup** on the left, then **Run workflow**, and the green button.
2. After about two minutes, **you should see** a green tick. Open the run, then **copy**. The step that made the copy says:

   ```
   The backup repo is private.
   The database was read.
   The copy was restored into an empty database, and every table matches.
   The copy is locked.
   Stored. There are 1 copies, the oldest from 2027-01-02.
   ```
3. Open the repo `goalwren-backups`. **You should see** a file whose name starts with `goalwren-` and ends with `.age`.

| What it says instead | What to do |
|---|---|
| `No backup was made. Not set yet: …` | That name is missing, or spelled differently. Step 5 |
| `It does not accept the user or the password.` | Step 4 again. The new password ends the old one |
| `SUPABASE_DB_URL …` | It says what is wrong with the address. Step 4, points 4 to 6 |
| `This user may not read everything.` | Say so in chat |
| `BACKUP_PUBLIC_KEY holds the PRIVATE key` | Delete the variable at once. Do steps 1 and 5 again with a new pair |
| `GitHub does not accept BACKUP_DEPLOY_KEY.` | The file was not pasted whole, or it was the one with `.pub`. Step 5 |
| `The deploy key may only read.` | Delete it in `goalwren-backups` and do step 3, points 4 to 7 again with write access |
| `The backup repo is PUBLIC.` | Nothing was sent. Make it private in its **Settings**, at the bottom |
| Anything else | Copy the line into chat. These lines never hold names, texts, addresses or keys |

### 7. Hear about it when it fails

1. Open [github.com/settings/notifications](https://github.com/settings/notifications).
2. Under **System**, **Actions**, switch on **Email** and **Only notify for failed workflows**.
3. **You should see** both of them there. The email goes to you, because you are the one who last changed the job's time.

### 8. Clean up

1. Close Notepad without saving.
2. Delete `goalwren-deploy`, `goalwren-deploy.pub` and `goalwren-backup-key.txt` from the folder on this computer, also from the
   recycle bin. GitHub has the first, and your two safe places have the last.

### The backup is about to be switched off

GitHub stops timed jobs in a public repo when nothing has changed there for 60 days. From day 50 you get an email each day about
a failed run called **Backup**, with the part **awake**. The copies themselves still work.

Any change on `main` starts the 60 days again. The easiest one: say in chat that you got this email. If it is too late already,
open **Actions**, **Backup**, and press **Enable workflow**.

### If a key gets out

| Key | What to do |
|---|---|
| `goalwren-backup-key.txt` | It only opens something for a person who also has the locked files. Do steps 1 and 5 again. Delete the repo `goalwren-backups` and make it again (steps 2, 3 and 5), because the old key opens the older copies |
| The database address | Step 4 again, then the secret in step 5. The old password stops at once |
| `goalwren-deploy` | Delete the key in `goalwren-backups` under **Deploy keys**, then steps 3 and 5 |

## Restoring a backup

For the owner, with somebody in chat beside you. About an hour. Practise it once with a second, empty project, before it is ever
needed.

A restore always goes into a **new** Supabase project. The old one stays as it is, so nothing can get worse.

**What comes back:** all accounts with their passwords, and everything they had saved by the night of the copy. What was saved
later comes back from the phones and computers by themselves.

**What doesn't:** an account made after the copy has to be made again. An account that was deleted after the copy is there again,
and has to be deleted once more.

### 1. Stop the nightly copy

Otherwise it keeps copying the broken database, and the good copies get old.

1. In `goal-planner`, open **Actions**, **Backup**, then the three dots at the top right, **Disable workflow**.
2. **You should see** "This workflow was disabled manually". The real restore needs this. Skip it when you only practise.

### 2. A new project

1. On [supabase.com/dashboard](https://supabase.com/dashboard), press **New project**. Same region as the old one, and a new
   database password from your password manager, with **letters and numbers only**.
2. Wait until it is ready. Press **Connect**, choose **Session pooler**, and copy the address into Notepad. Put the new password
   where `[YOUR-PASSWORD]` stands, without the brackets.
3. **You should see** an address that starts with `postgresql://postgres.`. Don't connect the project to GitHub yet.

### 3. The programs

1. `age`, as in "Setting up the backups", step 1, points 1 to 4. Leave the Terminal window open. Everything below happens in that
   folder.
2. `psql`: download PostgreSQL **17** for Windows from
   [this page](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads) and start it. When it asks for components,
   leave only **Command Line Tools** ticked.
3. In the Terminal window, paste this line:

   ```
   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" --version
   ```
4. **You should see** `psql (PostgreSQL) 17.` and a number of at least 6 after the dot.

### 4. Open the copy

1. In `goalwren-backups` on GitHub, click the newest file from **before** the trouble began, then the download sign. Move the file
   into the folder with `age.exe`, and rename it to `copy.age`.
2. Put `goalwren-backup-key.txt` from your safe place into the same folder.
3. Paste these three lines, one after the other:

   ```
   .\age.exe --decrypt -i goalwren-backup-key.txt -o copy.tar.gz copy.age
   mkdir copy
   tar -xf copy.tar.gz -C copy
   ```
4. **You should see** a folder `copy` with eight files, one of them `restore.sql`. These files are **not locked**. Don't put them
   anywhere else.

### 5. Put it into the new project

1. Paste this line, with your address from step 2 between the last quotes, and `?sslmode=require` behind it:

   ```
   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -X -f copy/restore.sql "postgresql://postgres.…:5432/postgres?sslmode=require"
   ```
2. **You should see** `Restored. Every table has all of its rows.`
3. If it says anything else, nothing was changed in the new project. Copy the last lines into chat, but look first that no email
   address or name is in them.

### 6. Clean up at once

1. Delete the folder `copy`, `copy.tar.gz`, `copy.age` and `goalwren-backup-key.txt` from this computer, also from the recycle bin.
   Close the Terminal window: it remembers the password.
2. **You should see** only the files of `age` in the folder.

### 7. What isn't in the copy

1. Signing in: in `docs/setup/sign-in.md`, do Part 1, steps 2 to 4, again in the new project. If Google sign-in was set up, also
   Part 2, steps 2 and 4.
2. Send these two in chat. Both are public: the new project's address (`https://….supabase.co`) and its **publishable** key. They
   go into the app and the Worker, and a new version comes out.
3. Only then connect the new project to the repo on GitHub, as the old one was. The copy knows which changes to the database it
   already has, so none is made twice.

### 8. The devices

1. Open the new version of Goalwren on your phone. **You should see** that it asks you to sign in again. Everything on it is still
   there. **Don't choose "Sign out"**: that would remove what only this phone still has.
2. Sign in with the same email and password. For a minute it may say **Syncing**.
3. **You should see** in Settings that nothing waits. Do the same on your other devices, in any order.
4. Look at a goal, a habit and a journal entry you changed after the night of the copy.

### 9. Start the nightly copy again

1. "Setting up the backups", steps 4 and 5, in the **new** project, only for `SUPABASE_DB_URL`.
2. **Actions**, **Backup**, **Enable workflow**, then **Run workflow**. **You should see** a green tick.
3. Write down here how long it took. After a practice run, delete the second project instead.

What was checked and how: the whole way, from the copy to a restored database, runs on GitHub's test machines at every change,
with made-up people. The names of the menus were checked on 2026-12-30 in the public sources of GitHub's and Supabase's guides.
Not confirmed: anything on your real Supabase project, the exact words in the PostgreSQL installer, and how the pages look today.
If something looks different, say in chat what you see.

Sources: [backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore),
[the session pooler and own logins](https://supabase.com/docs/guides/database/connecting-to-postgres),
[environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys),
[timed jobs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule),
[age](https://github.com/FiloSottile/age).
