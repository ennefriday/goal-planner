import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(path, import.meta.url).href), 'utf8')
const config = read('../wrangler.jsonc')
const app = read('../../../packages/platform/src/config.ts')

it('uses the same project and public key as the app', () => {
  for (const name of ['SUPABASE_URL', 'SUPABASE_KEY']) {
    const used = config.match(new RegExp(`"${name}": "([^"]+)"`))?.[1]
    expect(app.match(new RegExp(`VITE_${name} \\|\\| '([^']+)'`))?.[1]).toBe(used)
  }
})

it('holds no secret, and has no address', () => {
  expect(config).not.toMatch(/sb_secret|private_key|"(PUSH_SECRET|FCM_SERVICE_ACCOUNT)":/)
  expect(config).toContain('"workers_dev": false')
})
