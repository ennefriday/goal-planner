# Setting up push

For the owner. No coding needed. Part 1 takes about 15 minutes and can be done now. Part 2 comes once the server part
is built, and is only pasting two keys into Cloudflare.

Push is what lets a server send a notification while Goalwren is closed. Everyday reminders on your Android phone
don't need it.

## What you may share, and what never

| Fine to share, also in chat | Never share, not in chat, not in the repo |
|---|---|
| `google-services.json` | The Firebase **service account key** (a JSON file with `private_key` in it) |
| The Firebase project ID | Supabase **secret** key (`sb_secret_…`) |
| The Cloudflare account ID | The Cloudflare API token |

Google says that `google-services.json` holds
[identifiers, not secrets](https://firebase.google.com/docs/projects/api-keys).

## Part 1: two free accounts

### 1. Firebase

1. Open [console.firebase.google.com](https://console.firebase.google.com) and sign in with a Google account you will
   keep, best the one made for Goalwren.
2. Create a project called `Goalwren`. It doesn't need Google Analytics, so switch that off when it asks.
3. In the project, add an **Android** app. Package name: `app.goalwren.mobile`. Nothing else is needed. Skip the steps
   about code that follow.
4. Add a second Android app the same way. Package name: `app.goalwren.mobile.dev`. That is the test version.
5. Open the gear, **Project settings**, **General**, scroll to **Your apps**, and download `google-services.json`. Do
   it after both apps are added, so that both are in the file.
6. Send that file in chat.

The free plan, called Spark, is enough. Don't add a card.

### 2. Cloudflare

1. Create an account at [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up) and confirm the email.
2. Turn on two-factor authentication in your profile. This account will hold keys to all users' data.
3. The free plan is enough for now. Skip adding a domain.

## Part 2: later

When the server part is ready, this page gets the exact steps for the keys. They go straight from Firebase and Supabase
into Cloudflare and GitHub, where nobody can read them back.
