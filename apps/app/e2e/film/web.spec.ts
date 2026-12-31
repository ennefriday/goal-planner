// biome-ignore-all lint: a tool, not a test. The one screen that only the web version has. It needs the web build:
//   VITE_SUPABASE_URL=https://goalwren.invalid npx vite build --mode web --outDir dist-web
import { existsSync } from 'node:fs'
import { AGENTS } from '../web/phones'
import { test } from '../web/site'
import { onPhone, shoot } from './shoot'

onPhone()
test.skip(!existsSync(new URL('../../dist-web/_headers', import.meta.url)))
test.use({ userAgent: AGENTS.safari, locale: 'en-GB', timezoneId: 'Africa/Lagos' })

test('home-screen-steps', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('heading', { level: 1, name: 'Put Goalwren on your home screen' }).waitFor()
  await page.waitForTimeout(4000)
  await shoot(page, 'home-screen-steps')
})
