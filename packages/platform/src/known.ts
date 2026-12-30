/** What every release is held against. All of it is public. While something is missing, the release stops at once. */

/**
 * Where the landing page is, without a `/` at the end. The downloads are there too. Installed apps ask only this address,
 * so it has to stay alive after a move. `endpoints` in tauri.conf.json changes with it.
 */
export const OUR_SITE: string = 'https://goalwren-landing.ennefriday.workers.dev'

/**
 * The SHA-256 fingerprint of the certificate that the Android app is signed with: 64 letters and numbers. The owner sends
 * it once the key is made (docs/setup/android.md).
 */
export const ANDROID_CERTIFICATE: string = ''

/**
 * Where crash reports go: the DSN of our project at Sentry (docs/setup/crash-reports.md). This line is the only place. While
 * it is empty, the app has no crash reports, and the security policies allow no address for them.
 */
export const OUR_CRASH_REPORTS: string = ''
