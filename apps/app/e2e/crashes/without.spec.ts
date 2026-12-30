import { join } from 'node:path'
import { build, preview } from 'vite'
import { openPage } from '../settings/open'
import { expect, goTo, test } from '../signed-in'
import { crash, later, open, openAgain, question } from './open'

/** The app as it is while there is no address for crash reports. */
const root = join(import.meta.dirname, '../..')
const outDir = join(root, 'test-results/without-reports')

test.use({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names from here
  baseURL: async ({}, use) => {
    process.env.VITE_CRASH_REPORTS = ''
    await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true } })
    const site = await preview({ root, logLevel: 'error', build: { outDir }, preview: { port: 0 } })
    await use(site.resolvedUrls?.local[0])
    await site.close()
  },
})
test.skip(({ isMobile }) => !isMobile, 'Once is enough')

test('without an address there is no question, no setting, nothing noted and nothing allowed', async ({
  page,
  server,
  me,
}) => {
  await open(page, server, me)
  await crash(page)
  await openAgain(page)
  await later(page)
  await expect(question(page)).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(localStorage).join())).not.toContain('crash')
  const policy = await page.locator('meta[http-equiv]').getAttribute('content')
  expect(policy).toContain('supabase.co')
  expect(policy).not.toContain('reports')
  await goTo(page, 'Settings')
  await openPage(page, 'About')
  await expect(page.getByRole('button', { name: 'Open-source licences' })).toBeVisible()
  await expect(page.getByText('Crash reports')).toHaveCount(0)
})
