# Setting up push

For the owner. No coding needed. Part 1 takes about 15 minutes, Part 2 about 20, and Part 3 about 5.

Push is what lets a server send a notification while Goalwren is closed. Everyday reminders on your Android phone
don't need it.

## What you may share, and what never

| Fine to share, also in chat | Never share, not in chat, not in the repo |
|---|---|
| `google-services.json` | The Firebase **service account key** (a JSON file with `private_key` in it) |
| The Firebase project ID | Supabase **secret** key (`sb_secret_…`) |
| The Cloudflare account ID | The Cloudflare API token |
| The web app's `firebaseConfig` and the web push **key pair** from Part 3 | |
| | The Worker's secret (`PUSH_SECRET`) |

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

## Part 2: the keys

About 20 minutes, once Part 1 is done. A small program called the **Worker** will send the notifications. It runs in your
Cloudflare account. You give it two keys, which nobody can read back from there.

Do the steps in this order. After step 3, wait for the word in chat that the Worker is on Cloudflare.

### 1. Cloudflare: your account ID

1. Open [dash.cloudflare.com](https://dash.cloudflare.com) and choose **Workers & Pages** on the left.
2. If it asks for a name for your `workers.dev` address, choose any. Goalwren doesn't use it, but Cloudflare may want one
   before the first Worker.
3. Under **Account details**, copy the **Account ID**. It is 32 letters and numbers.

You can also press `Ctrl` + `K`, type `Copy account ID` and choose it.

### 2. Cloudflare: a token for GitHub

With it, GitHub can put the Worker into your account.

1. Go to **Manage account**, **Account API tokens**, and choose **Create Token**.
2. Name: `Goalwren GitHub`.
3. For the permissions, choose the ready-made set **Edit Cloudflare Workers**. It is under **Custom** in the permission
   policies, or in a list of templates with **Use template** next to it.
4. If it asks for accounts, choose only yours. If it asks for zones, which are domains, choose the
   narrowest it allows. Goalwren uses none of them.
5. Create it. Cloudflare shows the token **once**. Keep that window open for the next step.

If you don't see **Account API tokens**, open your profile at the top right and choose **API Tokens**. The template has
the same name there.

### 3. GitHub: both of them

They go into an **environment**, a place that only `main` can use. Added both somewhere else already? Then do step 1 of
[github.md](github.md) instead, which moves them.

1. Open the repository on GitHub, then **Settings**, **Environments**, **production**. If it isn't there, choose **New
   environment**, type `production`, and press **Configure environment**. Under **Deployment branches and tags**, choose
   **Selected branches and tags** and add `main`.
2. Under **Environment secrets**, choose **Add environment secret**. Add these two, one after the other:

   | Name | Secret |
   |---|---|
   | `CLOUDFLARE_API_TOKEN` | the token from step 2 |
   | `CLOUDFLARE_ACCOUNT_ID` | the account ID from step 1 |

   The names must be exactly these.
3. **You should see** both names under **Environment secrets**. GitHub never shows the values again.
4. Close the Cloudflare window with the token, and say in chat that both are there.

The Worker goes to Cloudflare the next time `main` is updated. **You should then see** a Worker called `goalwren` under
**Workers & Pages**. Go on only when it is there.

### 4. Supabase: the Worker's secret

1. Open your project on [supabase.com/dashboard](https://supabase.com/dashboard), then **SQL Editor** on the left.
2. Start a new query, paste this line and press **Run**:

   ```sql
   select private.new_push_secret();
   ```
3. **You should see** one row with 64 letters and numbers. Copy only those. They are shown once.

If it says that the function does not exist, the database has not been updated yet. Say so in chat.

### 5. Cloudflare: paste the secret

1. In Cloudflare, open **Workers & Pages**, then `goalwren`, then **Settings**.
2. Under **Variables and Secrets**, choose **Add**. Type: **Secret**. Name: `PUSH_SECRET`. Value: the 64 letters and
   numbers.
3. Press **Deploy**.
4. **You should see** `PUSH_SECRET` in the list, with its value hidden. It must be of type **Secret**, because a plain
   text one can be read and is lost the next time `main` is updated.

### 6. Firebase: its key

1. Open [console.firebase.google.com](https://console.firebase.google.com) and your project `goalwren`.
2. Open the gear, **Project settings**, then the tab **Service accounts**.
3. Choose **Generate new private key** and confirm. A file ending in `.json` is downloaded. It is not
   `google-services.json`, and it must never be shared.
4. Open that file with a simple text editor, such as Notepad. Select everything, from the first `{` to the last `}`, and
   copy it.
5. In Cloudflare, in the same place as before, add another one. Type: **Secret**. Name: `FCM_SERVICE_ACCOUNT`. Value: all
   of the copied text. Press **Deploy**.
6. **You should see** both names in the list.
7. **Delete the downloaded file**, also from the recycle bin. You don't need a copy: you can always make a new key.

### 7. Does it work?

In Cloudflare, open `goalwren`, then **Observability** (it may be called **Logs**). The Worker writes one line each
minute.

| What it says | What it means |
|---|---|
| `Done.` | Everything works, and nothing had to be sent |
| `Done.` with `sent` and a number | So many notifications went out |
| `PUSH_SECRET is not set yet.` or `FCM_SERVICE_ACCOUNT is not set yet.` | Step 5 or 6 is missing, or the name is spelled differently |
| `Supabase does not accept PUSH_SECRET.` | Do steps 4 and 5 again. The new secret ends the old one |
| `Supabase has no push functions yet.` | The database has not been updated yet. Say so in chat |
| `FCM_SERVICE_ACCOUNT is not the JSON file from Firebase.` | Not the whole file was pasted, or it was `google-services.json`. Do step 6 again |
| `Done.` with `THIRD_PARTY_AUTH_ERROR` | Only iPhones are affected: the web push certificate was deleted or replaced. Say so in chat |
| `Google does not accept FCM_SERVICE_ACCOUNT.` or `Firebase does not accept FCM_SERVICE_ACCOUNT.` | The key was deleted, or is from another project. Do step 6 again |
| Nothing at all after ten minutes | Say so in chat |

`Done.` shows that Supabase let the Worker in. The Firebase key is only tried when there is something to send, so the
last proof is the first notification on your phone: "Try it" in `docs/NOTIFICATIONS.md`.

You can copy any of these lines into chat. They never hold names, texts or keys.

## Part 3: reminders on an iPhone

About 5 minutes. The Worker and its keys stay as they are. All that is missing are two **public** values, and both are fine
to send in chat.

### 1. Firebase: add a web app

1. Open [console.firebase.google.com](https://console.firebase.google.com) and your project `goalwren`.
2. Open the gear, **Project settings**, **General**, and scroll to **Your apps**.
3. Choose **Add app**, then **Web**. Its sign is `</>`.
4. Nickname: `Goalwren web`. Leave **Firebase Hosting** off, because the app is on Cloudflare. Press **Register app**.
5. **You should see** some code with `const firebaseConfig = {` in it. Copy everything from that `{` to its `}`. Then press
   **Continue to console**. You find it again later under **Your apps**.

### 2. Firebase: a web push certificate

1. Still in **Project settings**, open the tab **Cloud Messaging**.
2. Scroll to **Web configuration**, **Web Push certificates**, and press **Generate key pair**.
3. **You should see** one long text of 87 letters and numbers under **Key pair**, starting with `B`. Copy it. That is the
   public half. Leave the private one where it is: nobody needs it.
4. Never delete this certificate. Every iPhone would stop getting reminders until Goalwren is opened on it again.

### 3. Send both in chat

They go into one place in the code (`packages/platform/src/config.ts`). After the next update of `main`, the web version
offers reminders on an iPhone. Then do the test in `docs/DEVICES.md`, "Try it on an iPhone".

## If a key ever gets out

| Key | What to do |
|---|---|
| Worker's secret | Steps 4 and 5 again. The old one stops at once |
| Firebase key | Step 6 again. Then delete the old key: in the tab **Service accounts**, open **Manage service account permissions**, then the account that starts with `firebase-adminsdk`, then **Keys** |
| Cloudflare token | Delete it where you made it, then steps 2 and 3 again |

The names of the menus were checked on 2026-12-24 in the official pages, as far as a search shows them. The dashboards
themselves could not be opened. Not confirmed: the question about a `workers.dev` name in step 1, the questions about
accounts and zones in step 2, the word **Observability** in step 7, and the way to old Firebase keys. If something looks
different, say in chat what you see.

Part 3 was checked the same way on the same day: the web push certificate in Firebase's guide, the names around **Add app**
only from memory of the console.

Sources: [web push certificate](https://firebase.google.com/docs/cloud-messaging/js/client),
[GitHub and Cloudflare](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/),
[account ID](https://developers.cloudflare.com/fundamentals/account/find-account-and-zone-ids/),
[Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/),
[GitHub environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[Firebase key](https://firebase.google.com/docs/cloud-messaging/send/v1-api).
