import { join } from 'node:path'
import { build } from 'vite'
import { CRASH_REPORTS } from '../crashes/address'

const app = join(import.meta.dirname, '../..')
/** The web version as it is, and as if the next one was out, with an Android app to download. */
export const FOLDERS = { now: join(app, 'dist-web'), next: join(app, 'dist-web-next') }
export const NEXT = '9.9.9'
export const ANDROID_APP = 'https://example.com/goalwren.apk'

/** Made up. Everything that is sent to Firebase is answered by the tests. */
export const WEB_PUSH = {
  firebase: {
    apiKey: `AIza${'x'.repeat(35)}`,
    appId: '1:123456789012:web:0123456789abcdef',
    messagingSenderId: '123456789012',
    projectId: 'goalwren-test',
  },
  certificate: `B${'A'.repeat(86)}`,
}

/** In place of the real one, and nobody can ever have it. Even a request that a test overlooks reaches nothing. */
export const SERVER = 'goalwren.invalid'

export default async function buildBoth() {
  process.env.VITE_SUPABASE_URL = `https://${SERVER}`
  process.env.VITE_CRASH_REPORTS = CRASH_REPORTS
  process.env.VITE_WEB_PUSH = JSON.stringify(WEB_PUSH)
  const web = { root: app, mode: 'web', logLevel: 'error' } as const
  await build({ ...web, build: { outDir: FOLDERS.now, emptyOutDir: true } })
  process.env.VITE_ANDROID_APP_URL = ANDROID_APP
  await build({
    ...web,
    define: { __APP_VERSION__: JSON.stringify(NEXT) },
    build: { outDir: FOLDERS.next, emptyOutDir: true },
  })
}
