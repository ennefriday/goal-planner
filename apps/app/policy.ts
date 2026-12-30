/**
 * What the pages of the app may load, and where they may send anything. The policy of the Windows app is the source
 * (src-tauri/tauri.conf.json), because Tauri reads it from there. Android and the web version get the same one from here,
 * with only the differences below.
 */
import { crashService } from '../../packages/platform/src/crash-service.ts'
import windows from './src-tauri/tauri.conf.json' with { type: 'json' }

/**
 * Radix locks the page behind a sheet with this one style tag. The web version leaves it out: there the page can't be moved
 * without it either. When an update of Radix changes the style, tests report that it was refused.
 */
export const SCROLL_LOCK = "'sha256-nzTgYzXYDNe6BAHiiI7NNlfK8n/auuOAhh2t92YvuXo='"

const change = (policy: string, rules: Record<string, (value: string) => string | null>) =>
  policy
    .split('; ')
    .flatMap((rule) => {
      const [name = '', value = ''] = rule.split(/ (.*)/)
      const next = rules[name] ? rules[name](value) : value
      return next === null ? [] : [`${name} ${next}`]
    })
    .join('; ')

/** The address for crash reports, in every app, and only once there is one. */
const base = (reports: string) =>
  change(windows.app.security.csp, {
    'connect-src': (value) => [value, crashService(reports)?.origin].filter(Boolean).join(' '),
  })

/** Only with an address for crash reports does it differ from tauri.conf.json: scripts/desktop.ts hands it to Tauri. */
export const windowsPolicy = base

/**
 * In a tag of the page itself, where no policy can speak about frames. Nothing can frame a page inside the app. `site` is
 * our own page, which it asks for a new version (updates.ts in packages/platform).
 */
export const androidPolicy = (site: string, reports: string) =>
  change(base(reports), {
    'style-src': (value) => `${value} ${SCROLL_LOCK}`,
    'connect-src': (value) => (site ? `${value} ${site}` : value),
    'frame-ancestors': () => null,
  })

/** It may also reach Firebase for push, and has a manifest and a service worker. */
export const webPolicy = (reports: string) =>
  `${change(base(reports), {
    'connect-src': (value) =>
      `${value} https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com`,
  })}; manifest-src 'self'; worker-src 'self'`
