import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { androidPolicy, SCROLL_LOCK, webPolicy, windowsPolicy } from '../../../apps/app/policy'
import { CRASH_REPORTS, SITE, SUPABASE_KEY, SUPABASE_URL } from './config'
import { crashService } from './crash-service'
import { OUR_CRASH_REPORTS, OUR_SITE } from './known'

const file = new URL('../../../apps/app/src-tauri/tauri.conf.json', import.meta.url)
const { app } = JSON.parse(readFileSync(file, 'utf8'))

it('the Windows app may reach this server and nothing else', () => {
  const [, allowed] = /connect-src ([^;]*)/.exec(app.security.csp) ?? []
  expect(allowed).toBe(`'self' ${SUPABASE_URL} ${SUPABASE_URL.replace('https', 'wss')}`)
})

it('the key is the public one', () => {
  expect(SUPABASE_KEY).toMatch(/^sb_publishable_/)
})

const headers = readFileSync(
  new URL('../../../apps/app/web/static/_headers', import.meta.url),
  'utf8',
)

it('the web version asks again within the hour for a file that was missing for a moment', () => {
  // The rule for /assets/ also holds for what isn't there, and that can't be told apart.
  expect(headers).toMatch(
    /\n\/assets\/\*\n {2}! Cache-Control\n {2}Cache-Control: public, max-age=3600\n/,
  )
})

const rules = (text: string) =>
  Object.fromEntries(text.split('; ').map((rule) => rule.split(/ (.*)/).slice(0, 2)))
const windows = rules(app.security.csp)

it('nothing may run or load that isn’t part of the app', () => {
  expect(windows).toEqual({
    'default-src': "'none'",
    'script-src': "'self'",
    'style-src': "'self'",
    'font-src': "'self'",
    'img-src': "'self'",
    'connect-src': expect.any(String),
    'base-uri': "'none'",
    'form-action': "'none'",
    'frame-ancestors': "'none'",
  })
})

it('Android is as strict as Windows, but for one style tag and our page, which it asks for new versions', () => {
  const { 'frame-ancestors': _, ...rest } = windows
  expect(SITE).toBe(OUR_SITE)
  expect(rules(androidPolicy(OUR_SITE, ''))).toEqual({
    ...rest,
    'style-src': `'self' ${SCROLL_LOCK}`,
    'connect-src': `${windows['connect-src']} ${OUR_SITE}`,
  })
})

it('the web version is as strict as Windows, and may also reach Firebase for push', () => {
  expect(rules(webPolicy(''))).toEqual({
    ...windows,
    'connect-src': `${windows['connect-src']} https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com`,
    'manifest-src': "'self'",
    'worker-src': "'self'",
  })
})

const DSN = 'https://abc123@o42.ingest.de.sentry.io/4507'

it('the address for crash reports is allowed only when there is one, in every app', () => {
  const ways = [windowsPolicy, (dsn: string) => androidPolicy(OUR_SITE, dsn), webPolicy]
  for (const policy of ways) {
    expect(policy('')).not.toContain('sentry')
    const { 'connect-src': reach, ...others } = rules(policy(DSN))
    const { 'connect-src': before, ...same } = rules(policy(''))
    // This host and nothing wider, and no other rule changes for it.
    expect(reach?.split(' ').sort()).toEqual(
      [...(before?.split(' ') ?? []), 'https://o42.ingest.de.sentry.io'].sort(),
    )
    expect(others).toEqual(same)
  }
  expect(windowsPolicy('')).toBe(app.security.csp)
})

it('the address for crash reports is empty, or one that can be read', () => {
  expect(CRASH_REPORTS).toBe(OUR_CRASH_REPORTS)
  expect(crashService(OUR_CRASH_REPORTS) === null).toBe(OUR_CRASH_REPORTS === '')
})
