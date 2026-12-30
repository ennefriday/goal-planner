# Setting up sign-in

For the owner. No coding needed. Part 1 takes about 20 minutes and makes email sign-in work. Part 2 adds
Google, and can wait.

## What you may share, and what never

| Fine to share, also in chat | Never share, not in chat, not in the repo |
|---|---|
| Supabase project URL | Gmail password |
| Supabase **publishable** key (`sb_publishable_…`) | The 16-letter Gmail app password |
| Google **client ID** (ends in `.apps.googleusercontent.com`) | Google **client secret** |
| SHA-1 fingerprint of the Android app | Android signing key and its passwords |
| | Supabase **secret** key (`sb_secret_…` or `service_role`) |
| | Supabase database password |
| | Resend API key |

If one of the right-hand values ever gets out, say in chat which one, without the value. Each can be replaced.

## Part 1: email sign-in

### 1. A Gmail account that sends the emails

1. Create a new Gmail account, only for Goalwren. A name like `goalwren.app@gmail.com` works.
2. In that account, open [myaccount.google.com](https://myaccount.google.com) and choose **Security**.
3. Turn on **2-Step Verification**. The next step is not offered without it.
4. Open [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords). You can also search
   for "App passwords" in the account.
5. Type `Supabase` as the name and create it. Google shows 16 letters **once**. Keep that window open for step 2.

Changing this account's Google password later cancels the app password. Then make a new one and paste it into
Supabase again.

### Or Resend, while only you use Goalwren

This replaces steps 1 and 2. Without a domain, Resend only sends to the email address of its own account, so
nobody else can sign up yet. For other people, use Gmail or add a domain to Resend.

1. Create a [Resend](https://resend.com) account with the email you will use in Goalwren.
2. Under **API Keys**, create a key that can only send emails. It goes only into Supabase, never into chat.
3. In Supabase's **SMTP Settings** (see step 2 below), use sender `onboarding@resend.dev`, name `Goalwren`, host
   `smtp.resend.com`, port `465`, username `resend`, and the API key as the password.
4. Go on with step 3.

### 2. Let Supabase send through it

On Supabase's free plan, the email texts can only be changed after this step. That is why it comes first.

1. Open your project on [supabase.com/dashboard](https://supabase.com/dashboard).
2. In the left menu choose **Authentication**, then **Emails**, then **SMTP Settings**.
3. Turn on **Enable custom SMTP** and fill in:

   | Field | Value |
   |---|---|
   | Sender email | the new Gmail address |
   | Sender name | `Goalwren` |
   | Host | `smtp.gmail.com` |
   | Port number | `587` |
   | Username | the new Gmail address |
   | Password | the 16 letters from step 1, without spaces |

4. Save.

Supabase then allows 30 emails an hour. That is enough for now. It can be raised under **Authentication**,
**Rate Limits**.

### 3. The two email texts

Goalwren's emails hold a code to type, not a link, and end with Goalwren's signature: its four tiles, its name
and one line about it. The signature needs no pictures, so it shows everywhere.

In **Authentication**, **Emails**, **Templates**, change these two and save each. Replace the whole message with
the whole file, in the source view, not the preview. Leave `{{ .Token }}` exactly as it is: Supabase puts the
code there.

The second one is also sent to someone who deletes their account and doesn't know their password. Its text changed on
2026-12-30 for that. If you pasted it before then, paste it once more, with the new subject.

| Template | Subject | Message |
|---|---|---|
| **Confirm sign up** | `Your Goalwren code` | [`emails/confirm-sign-up.html`](emails/confirm-sign-up.html) |
| **Reset password** | `Your Goalwren code` | [`emails/reset-password.html`](emails/reset-password.html) |

### 4. The settings

In **Authentication**, **Sign In / Providers**, **Allow new users to sign up**: on. Then open **Email** in the list of
providers. All of these are there:

| Setting | Set it to | Why |
|---|---|---|
| **Confirm email** | on | Nobody can sign up with someone else's address |
| **Secure email change** | on | A new address needs a code from the old one as well |
| **Secure password change** | on | An open session alone can't set a new password after a day |
| **Require current password when updating** | on | The same on the first day. "Change password" in the app still works, because it uses a code |
| **Minimum password length** | `8` | The app asks for 8 too, so they must match |
| **Email OTP expiration** | `3600` | The emails say one hour |
| **Email OTP length** | `8` | A shorter code is easier to guess |

The middle three matter for deleting an account: the app asks for the password first, and without them someone with an
open phone could simply set a new one. Try **Settings, Account, Change password** in Goalwren once after saving.

**Someone who tries passwords or codes again and again** is slowed down by Supabase, by internet address. There is
nothing to switch on. The numbers are under **Authentication**, **Rate Limits**, and these should stay as they come:

| Limit | In 5 minutes |
|---|---|
| Token verifications (the codes) | 30 |
| Sign-ups, recovery and resends | 30 |
| Sign-ins and token refreshes (the passwords) | 150. Every open Goalwren also uses one an hour |

An address gets at most one email a minute. Supabase doesn't lock an account after wrong tries, so a good password still
matters.

### 5. Try it

1. Open Goalwren and choose **Use email**, then **New here? Create an account**.
2. The code should arrive within a minute. Look in spam too, and mark it "Not spam" if it is there.

| What you see | What to check |
|---|---|
| "Something went wrong on our side" after creating an account | The SMTP password. Make a new app password and paste it again |
| "We couldn't send an email to this address" | Custom SMTP is not on yet (step 2) |
| The email has a link and no code | The text in step 3 was not saved |
| No email at all | Spam, and that the address has no account yet: then no code is sent |

## Part 2: Google sign-in (later)

Until this is done, Goalwren shows no Google button.

### 1. A Google Cloud project

1. Open [console.cloud.google.com](https://console.cloud.google.com) with the new Gmail account and create a
   project named `Goalwren`.
2. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and follow its first steps. App
   name: `Goalwren`. Audience: **External**.
3. Under **Data Access**, these three must be listed: `openid`, `.../auth/userinfo.email` and
   `.../auth/userinfo.profile`. Add no others.
4. While the app is in testing, only people you add under **Audience**, **Test users** can sign in. Add yourself.

### 2. The web client

1. Open **Clients**, then **Create client**. Application type: **Web application**. Name: `Goalwren web`.
2. **Authorized JavaScript origins**: the address of the web version, once it has one.
3. **Authorized redirect URIs**: `https://krrwpkmmqfmaapamixvf.supabase.co/auth/v1/callback`
4. Create it. Copy the **client ID** and the **client secret**. The secret goes only into Supabase, in step 4.

### 3. The Android clients

Google must know who signed the app. Ask in chat for the two SHA-1 fingerprints when you get here: one for the
test app and one for the real app.

Create two more clients with application type **Android**:

| Name | Package name | SHA-1 |
|---|---|---|
| Goalwren Android | `app.goalwren.mobile` | from the real signing key |
| Goalwren Dev | `app.goalwren.mobile.dev` | from the test builds |

### 4. Tell Supabase

1. In Supabase: **Authentication**, **Sign In / Providers**, **Google**. Turn it on.
2. **Client IDs**: all three, separated by commas, the **web** one first.
3. **Client Secret**: the secret of the web client.
4. Leave **Skip nonce check** off. Goalwren uses this protection.
5. In **Authentication**, **URL Configuration**, add the address of the web version to **Redirect URLs**, with
   a `/` at the end.

### 5. Give the client ID

Paste the **web client ID** in chat. It is not a secret. With it in the app, the button appears on Android and on the
web. On Windows, people who signed up with Google choose **Reset password** once and then use their email.

## Where these steps come from

Supabase's guides on custom SMTP, email templates, password security, redirect URLs and Google sign-in, and
Google's help on app passwords and Gmail's SMTP server, read on 23 December 2026. Google's own pages could only
be read as search summaries, and dashboards move things. If a name differs, say in chat what you see.

The settings in step 4 and the limits come from Supabase's guides on rate limits and password security and from the
source of its login server and dashboard, read on 30 December 2026.
