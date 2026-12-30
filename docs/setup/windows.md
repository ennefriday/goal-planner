# Setting up updates for Windows

For the owner. No coding needed. About 20 minutes on a Windows computer.

Installed copies of Goalwren take an update only if it is signed with **your** key. You make that key yourself, once. Until
then nothing is missing: Goalwren works, and doesn't look for updates.

## Read this first

- **Losing the key or its password means that everyone has to download and install Goalwren again by hand.** Nobody can
  make a new one that fits.
- Whoever has both could send a program of their own to every user. So it goes to no one, also not into chat.

| Fine to share, also in chat | Never share, not in chat, not in the repo |
|---|---|
| `goalwren.key.pub`, the public half | `goalwren.key`, the private half |
| | Its password |

## 1. Get the small program that makes keys

1. Open [this page](https://github.com/tauri-apps/tauri/releases/tag/tauri-cli-v2.13.1). It belongs to Tauri, which
   Goalwren for Windows is built with.
2. Under **Assets**, download `cargo-tauri-x86_64-pc-windows-msvc.zip`.
3. In your **Downloads** folder, right-click it and choose **Extract all**, then **Extract**. A folder opens with one file
   in it.

## 2. Make the key

1. Think of a password with at least 16 characters, and save it in your password manager **now**.
2. In that open folder, right-click an empty spot and choose **Open in Terminal**. On Windows 10, hold `Shift` while you
   right-click and choose the line with **PowerShell**.
3. Paste this line and press `Enter`:

   ```
   .\cargo-tauri.exe signer generate --write-keys goalwren.key
   ```
4. It asks for the password twice. **Nothing appears while you type.** That is normal.
5. **You should see** "Your keypair was generated successfully", and two new files in the folder: `goalwren.key` and
   `goalwren.key.pub`.

If Windows says that it protected your PC, choose **More info**, then **Run anyway**.

## 3. Keep two copies

1. Put `goalwren.key` in two places that can't be lost together, such as your password manager and a USB stick in a drawer.
   A synced folder is one place, not two.
2. The password belongs in the password manager, and not next to the file on the stick.

## 4. Give it to GitHub

1. Right-click `goalwren.key`, choose **Open with**, **Notepad**. Select everything and copy it. It is one long line.
2. Open the repository on GitHub, then **Settings**, **Environments**, **release**. If there is no `release`, do step 2 of
   [github.md](github.md) first.
3. Under **Environment secrets**, choose **Add environment secret**. Add these two, one after the other:

   | Name | Secret |
   |---|---|
   | `TAURI_SIGNING_PRIVATE_KEY` | the long line from `goalwren.key` |
   | `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | your password |

   The names must be exactly these.
4. **You should see** both names under **Environment secrets**, and not under "Repository secrets". GitHub never shows the
   values again.
5. Copy any other word, so that the key is no longer what you copied. Press `Windows` + `V`. If you see a list, choose
   **Clear all**.

## 5. Send the public half

Open `goalwren.key.pub` with Notepad, copy the line and send it **in chat**. Check twice that the name ends in `.pub`.

Then delete the extracted folder, also from the recycle bin. Your two copies stay.

## If something happens

| What | What to do |
|---|---|
| The key or the password may have been seen by someone | Say so in chat at once, without the key. Delete both secrets on GitHub. Everyone has to install a version with a new key |
| One of the two copies is lost | Make another from the one you have, today |

## For whoever builds it

- `pubkey` under `plugins.updater` in `apps/app/src-tauri/tauri.conf.json` is the line from step 5. `endpoints` there is
  `https://<address of the landing page>/windows/latest.json`, and a test compares it with `OUR_SITE` in
  `packages/platform/src/known.ts`.
- **A new version goes out with the release button only** (`docs/RELEASE.md`), never by itself from `main`. The version is
  `version` in `apps/app/package.json`. With the same number nobody updates.
- The app is built without the key. The job `sign` in `release.yml` signs the finished installer, and installs nothing but
  Tauri's own signing program, in the version and with the checksum of `pnpm-lock.yaml`.
- Never change `endpoints` without keeping the old address alive: installed copies only know that one.
- `requireSignedVersion` makes the app refuse an old release that is offered as a newer one.

The menus were checked on 2026-12-24 as far as possible without a Windows computer. If something looks different, say in
chat what you see. Source: [Tauri](https://v2.tauri.app/plugin/updater/).
