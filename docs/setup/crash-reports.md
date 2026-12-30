# Setting up crash reports

For the owner. No coding needed. About 10 minutes in a browser. It costs nothing.

When Goalwren crashes, it can ask the person whether they want to send a report. The reports go to a service called Sentry,
where you and Claude can read them. Until you have done this, nothing is missing: the app has no question and no setting for it.

## 1. The account

1. Open [sentry.io/signup](https://sentry.io/signup/). Type your name, an email address that you read, and a new password from
   your password manager. Take the tick away from **Send me the Sentry newsletter**. Press **Create account**.
2. If Sentry sends you an email, open it and confirm your address.
3. **You should see** a page called **Create a New Organization**. That is only Sentry's word for "your account".
4. **Organization Name:** `Goalwren`.
5. **Data Storage Location:** choose **European Union**. **This is the one choice that can't be changed later.** The reports
   are then kept in Frankfurt.
6. Agree to the terms, and press **Create Organization**.
   **You should see** Sentry asking what you want to set up.

It may say that you have a trial of a paid plan. You don't have to do anything. Don't enter a payment card. When the trial is
over, the account goes on for free.

## 2. The project

1. Choose **Create a project**. If you see something else, open **Projects** on the left, then **Create project**.
2. As the platform, choose **Browser JavaScript**, also written **JavaScript**. Skip everything about a repository or an agent.
3. Name: `goalwren`. Press **Create project**.
4. Now Sentry shows code to copy. You don't need any of it. Leave the page.
   **You should see** `goalwren` in the list under **Projects**.

## 3. Switch off what Sentry would keep by itself

Goalwren tells Sentry with each report not to keep the internet address. This is the second lock on the same door.

1. Open **Settings** (at the bottom on the left, or in the menu at your picture), then **Security & Privacy** of the
   **organization**.
2. Under **Data Scrubbing**, switch these three **on**:
   - **Require Data Scrubber**
   - **Require Using Default Scrubbers**
   - **Prevent Storing of IP Addresses**
3. On the same page, switch **Allow JavaScript Source Fetching** and **Allow Shared Issues** **off**.
4. If there is a page **Legal & Compliance** in the settings, open it. Under **Service Data Usage**, switch everything off that
   lets Sentry use your data to improve its own product.
5. **You should see**, after loading the page again, the three switches on and the two off.

## 4. The address for the app

1. Open **Settings**, **Projects**, `goalwren`, and then **Client Keys (DSN)**.
2. **You should see** a line under **DSN** that starts with `https://`. In the middle it says `.ingest.de.sentry.io`. The `de`
   means that you chose Europe.
3. **If it says `.us.` instead,** it is the wrong place. Make a new organization, with **European Union** this time.
4. Copy the line, and send it in chat. That is fine: it is made to be public, and it is inside every copy of the app. With it one
   can only send reports, never read one.

| Fine to share, also in chat | Never share, not in chat, not in the repo |
|---|---|
| The DSN | Your password for Sentry |
| | Anything called **Auth Token**. You don't need one |

## 5. Is it working?

After the next version is out, nothing happens until something breaks, and that is good. When a report comes:

1. Sentry sends you an email.
2. Open it. **You should see** a title such as `TypeError`, with lines like `app:///assets/index-BVogViyd.js` and numbers.
3. Copy the title, the **release** and those lines into chat. Nothing private is in them.

If something private ever is in one, say so at once, and delete it in Sentry: open it, then **Delete** in its menu.

| What you may see | What it means |
|---|---|
| Many reports on one day | Something broke in a new version. Say so in chat |
| "You have reached your quota" | The free plan takes about 5,000 reports a month. Then Sentry waits until the next month. Nothing breaks in the app |
| Strange reports that don't look like Goalwren's | Anyone who has the app can send some to this address. In **Client Keys (DSN)** you can make a new one and delete the old one. Send the new one in chat |

## For whoever builds it

**Switching it on:** put the DSN into `OUR_CRASH_REPORTS` in `packages/platform/src/known.ts`. That is the only line. The
question, the setting, the security policies of all three apps (`apps/app/policy.ts`, and `scripts/desktop.ts` for Windows) and
the part of the privacy page follow from it. Change the date at the bottom of the privacy page. Emptying it switches everything
off again. Sending a test: `SECURITY.md`, "Still to try on real devices".

**Reading a report.** The files in the app are pressed together, so a report names places such as `index-BVogViyd.js:1:4711`.
The name of a file is made from its content, and the build gives the same files on every computer. So any version can be built
again with its maps, and nothing has to be kept or uploaded:

```
git checkout v1.0.0                       # the release in the report, "goalwren@1.0.0"
pnpm install --frozen-lockfile
SOURCE_MAPS=maps pnpm --filter @goalwren/app build
node apps/app/scripts/crash/where.ts apps/app/maps index-BVogViyd.js:1:4711
```

It answers with the file and the line, such as `apps/app/src/routes/__root.tsx:59:15`, or with "not a file of this version".
Then it is a report from another build, such as a test app. For the web version, `build` becomes `web`, with
`VITE_ANDROID_APP_URL` as GitHub had it.

- `maps/` is ignored by Git. The maps are never in the app or on the web: the build stops if one would be left there.
- **Android's own part** keeps the names of its methods, so `app.goalwren.mobile.push.PushService.onMessageReceived` stands in
  the report as it is. For the exact line, build the release (`./gradlew :app:assembleRelease`) and give the lines to
  `retrace` from Android's command-line tools, together with `app/build/outputs/mapping/release/mapping.txt`.
- **Windows' own part** names file and line by itself.
- **To have Sentry show our code by itself,** upload the folder `maps` with `sentry sourcemap upload --no-rewrite`. It holds what
  Sentry needs: each file has the number (`debugId`) that the report names too. That needs an Auth Token as a secret on GitHub,
  so it isn't done yet.

**What was checked.** On 2026-12-30, in the public sources of Sentry's guide, website and libraries: the places and words above,
the choice of Europe and that it can't be changed, 30 days until a report is deleted on the free plan, the shape of a report, and
`infer_ip: never`, by which Sentry doesn't keep the internet address. **Not confirmed**, because Sentry couldn't be reached while
building this: a real report arriving there, how the pages look today, the exact steps of the sign-up, and the size of the free
plan, which is from other websites. If something looks different, say in chat what you see.

Sources: [where the data is stored](https://docs.sentry.io/organization/data-storage-location/),
[how long it is kept](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/),
[the DSN](https://docs.sentry.io/concepts/key-terms/dsn-explainer/),
[the shape of a report](https://develop.sentry.dev/sdk/foundations/envelopes/),
[`infer_ip`](https://develop.sentry.dev/sdk/foundations/envelopes/event-payloads/sdk/),
[plans](https://sentry.io/pricing/).
