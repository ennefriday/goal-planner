import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { SUPABASE_KEY, SUPABASE_URL } from './config'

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

it('the web version is as strict as the Windows app, and may also reach Firebase for push', () => {
  const [, policy = ''] = /Content-Security-Policy: (.*)/.exec(headers) ?? []
  const rules = (text: string) =>
    Object.fromEntries(text.split('; ').map((rule) => rule.split(/ (.*)/).slice(0, 2)))
  const windows = rules(app.security.csp)
  expect(rules(policy)).toEqual({
    ...windows,
    'connect-src': `${windows['connect-src']} https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com`,
    'manifest-src': "'self'",
    'worker-src': "'self'",
  })
})
