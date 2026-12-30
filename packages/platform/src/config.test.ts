import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { androidPolicy, SCROLL_LOCK, WEB_POLICY } from '../../../apps/app/policy'
import { SITE, SUPABASE_KEY, SUPABASE_URL } from './config'
import { OUR_SITE } from './known'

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
  expect(rules(androidPolicy(OUR_SITE))).toEqual({
    ...rest,
    'style-src': `'self' ${SCROLL_LOCK}`,
    'connect-src': `${windows['connect-src']} ${OUR_SITE}`,
  })
})

it('the web version is as strict as Windows, and may also reach Firebase for push', () => {
  expect(rules(WEB_POLICY)).toEqual({
    ...windows,
    'connect-src': `${windows['connect-src']} https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com`,
    'manifest-src': "'self'",
    'worker-src': "'self'",
  })
})
