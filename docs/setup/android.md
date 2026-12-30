# Making the key for the Android app

For the owner. No coding needed. About 20 minutes on a Windows computer. There is nothing to install.

Every Android app is signed with a key. A phone takes a new version only if it is signed with **the same key** as the old
one. You make that key yourself, once.

Do the four steps of [github.md](github.md) first, or at least steps 1 and 2.

## Read this first

- **Losing the key or its password means that nobody can update Goalwren any more.** Everyone would have to remove it and
  install it again.
- Whoever has both can make an app that phones take for yours. So it goes to no one, **also not into chat**.

| Fine to share, also in chat | Never share, not in chat, not in the repo |
|---|---|
| The fingerprint: 64 letters and numbers | `goalwren-android.pfx`, the key |
| | Its password |

## 1. Think of a password

Make a new one with at least 16 letters and numbers, and save it in your password manager **now**. Use only letters from
A to Z and numbers.

**You should see** it in your password manager when you search for Goalwren.

## 2. Make the key

1. Press the `Windows` key, type `powershell`, and open **Windows PowerShell**.
   **You should see** a window with a line that ends in `>`.
2. Copy all of this. In that window, press `Ctrl` + `V`, and then `Enter`:

   ```powershell
   & {
     $first = Read-Host "Password" -AsSecureString
     $second = Read-Host "The same password again" -AsSecureString
     $words = $first, $second | ForEach-Object { [Net.NetworkCredential]::new("", $_).Password }
     if ($words[0] -cne $words[1]) { return "They were different. Paste it all again." }
     if ($words[0].Length -lt 16) { return "It needs at least 16 letters and numbers. Paste it all again." }
     $file = "$HOME\goalwren-android.pfx"
     if (Test-Path $file) { return "There is a key already: $file. Nothing was changed." }
     $key = New-SelfSignedCertificate -Subject "CN=Goalwren" -Type Custom -KeyUsage DigitalSignature `
       -KeyAlgorithm RSA -KeyLength 4096 -HashAlgorithm SHA256 -KeyExportPolicy Exportable `
       -NotAfter (Get-Date).AddYears(50) -CertStoreLocation Cert:\CurrentUser\My -ErrorAction Stop
     $null = Export-PfxCertificate -Cert $key -FilePath $file -Password $first `
       -CryptoAlgorithmOption AES256_SHA256 -ErrorAction Stop
     Remove-Item "Cert:\CurrentUser\My\$($key.Thumbprint)" -DeleteKey
     $hash = [Security.Cryptography.SHA256]::Create().ComputeHash($key.RawData)
     "The key is made: $file"
     "Its fingerprint, fine to share: " + [BitConverter]::ToString($hash).Replace("-", "").ToLower()
     explorer "/select,$file"
   }
   ```
3. If Windows warns about pasting more than one line, choose **Paste anyway**.
4. It asks for the password twice. You see only stars, or nothing at all. That is normal.
5. **You should see** "The key is made", then the fingerprint, and a folder opens with `goalwren-android.pfx` in it.
6. Copy the fingerprint, only the 64 letters and numbers. Save it in your password manager, beside the password.

A double-click on the file would put the key into Windows. Don't. If it happened, close the window that opens.

## 3. Keep two copies

1. Put `goalwren-android.pfx` in two places that can't be lost together. For example: attached to the entry in your
   password manager, and on a USB stick in a drawer. A synced folder is one place, not two.
2. The password belongs in the password manager, and not next to the file on the stick.
3. **You should see** the file in both places. Open both and look. Don't go on before that.

## 4. Give it to GitHub

1. Back in PowerShell, copy this line, paste it and press `Enter`. It copies the key as text:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\goalwren-android.pfx")) | Set-Clipboard
   ```

   **You should see** nothing but a new line that ends in `>`.
2. Open the repository on GitHub, then **Settings**, **Environments**, **release**.
   If there is no `release`, do step 2 of [github.md](github.md) first.
3. Under **Environment secrets**, choose **Add environment secret**. Name: `ANDROID_SIGNING_KEY`. Value: press `Ctrl` + `V`.
   Then **Add secret**.
4. Add another one. Name: `ANDROID_SIGNING_KEY_PASSWORD`. Value: your password.
5. **You should see** both names under **Environment secrets**, and not under "Repository secrets". The names must be exactly
   these. GitHub never shows the values again.

## 5. Tidy up

1. In PowerShell, paste this and press `Enter`. It empties what you copied:

   ```powershell
   Set-Clipboard -Value " "
   ```
2. Press `Windows` + `V`. If you see a list, choose **Clear all**.
3. If both copies from step 3 are there, delete `goalwren-android.pfx` from the folder that opened in step 2, also from the
   recycle bin.
4. Send the **fingerprint** in chat. It goes into the repo, and every release is checked against it.

## If something happens

| What | What to do |
|---|---|
| It says "There is a key already" | You made one before. Use that one. If you don't know its password and it was never used for a release, delete the file and start again |
| Red text appears | Copy it into chat. It holds neither the key nor the password |
| The key or the password may have been seen by someone | Say so in chat at once, without the key. Delete both secrets on GitHub |
| One of the two copies is lost | Make another from the one you have, today |

## For whoever builds it

- The fingerprint goes into `ANDROID_CERTIFICATE` in `packages/platform/src/known.ts`.
- `apps/app/scripts/release/sign-android.ts` signs, and only the job `sign` in `release.yml` runs it.
- GitHub's Windows machine runs the lines of step 2 with every change (`apps/app/scripts/android-key.ps1`), reads the file
  with Java, and throws it away. Change them here only.
- The real key is never in a cache or an artifact. The test app's key is in a cache, so anyone can copy it. Install the
  test app only from this repo's own runs, and give Google sign-in only the real key's fingerprints.
- Android's libraries are held against `apps/app/android/gradle/verification-metadata.xml`. After a change of versions:
  `./gradlew --write-verification-metadata sha256 :app:assembleRelease :app:assembleDebug :app:testDebugUnitTest`.
  It leaves out small files that the computer already had, so run it with an empty `GRADLE_USER_HOME`.

Checked on 2026-12-30: that Android's own signing tool takes such a file, with a throwaway one of the same kind. The options
of `Export-PfxCertificate` are in a search summary of [Microsoft's page](https://learn.microsoft.com/en-us/powershell/module/pki/export-pfxcertificate).
Google asks for [at least 25 years](https://developer.android.com/studio/publish/app-signing). The lines were not tried on a
Windows computer here, and Windows' own words may differ a little. If something looks different, say in chat what you see.
