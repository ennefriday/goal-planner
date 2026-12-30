import { OUR_CRASH_REPORTS, OUR_SITE } from './known'

/**
 * Where the app finds its server. All of these are public: they are inside every copy of the app, and the
 * database's access rules protect the data. A secret key never belongs here.
 *
 * To use another project, set the variables in `apps/app/.env.local`, and change the address in the Windows
 * app's security policy (`apps/app/src-tauri/tauri.conf.json`), which a test compares with this file.
 */
export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL || 'https://krrwpkmmqfmaapamixvf.supabase.co'

export const SUPABASE_KEY: string =
  import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_LUkbmmG3_JbqZIxUJ6yXRg_386V0sl1'

/** The *web* client id of the Google Cloud project, also on Android. While it is empty, Google is not offered. */
export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

/** What a browser needs for push. All of it is public. How the owner gets it is in docs/setup/push.md, part 3. */
export interface WebPushKeys {
  firebase: { apiKey: string; appId: string; messagingSenderId: string; projectId: string }
  /** The public half of Firebase's web push certificate. */
  certificate: string
}

/** Goalwren's own values go here. While it is null, reminders come only on Android, and the app says so. */
const OUR_WEB_PUSH: WebPushKeys | null = null

export const WEB_PUSH: WebPushKeys | null = import.meta.env.VITE_WEB_PUSH
  ? JSON.parse(import.meta.env.VITE_WEB_PUSH)
  : OUR_WEB_PUSH

/** The landing page, where the downloads are. Without it, the Android app doesn't ask for new versions. */
export const SITE: string = import.meta.env.VITE_SITE || OUR_SITE

/**
 * Where the Android app is, with the steps to install it. GitHub sets it once there is a release. While it is empty, a phone with Android opens the web version without being
 * shown an app that nobody can get yet.
 */
export const ANDROID_APP_URL: string = import.meta.env.VITE_ANDROID_APP_URL || ''

/** Where crash reports go. Tests set another address, or an empty one to switch them off. */
export const CRASH_REPORTS: string = import.meta.env.VITE_CRASH_REPORTS ?? OUR_CRASH_REPORTS

/** While there is no address, there is no question, no setting and nothing is noted. Nor while developing. */
export const reportsCrashes = CRASH_REPORTS !== '' && !import.meta.env.DEV
