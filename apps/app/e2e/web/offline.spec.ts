import type { BrowserContext, Page } from '@playwright/test'
import app from '../../package.json' with { type: 'json' }
import type { FakeSupabase } from '../fake-supabase'
import { rowsOf } from '../phone'
import { screenIsHere } from '../settings/open'
import { signIn, welcomed } from '../signed-in'
import { NEXT } from './build'
import { expect, isKept, test } from './site'

/** The versions that are here with all of their files, by the name of their cache. */
const versions = (page: Page) =>
  page.evaluate(async () => {
    const all: string[] = []
    for (const name of await caches.keys()) {
      if (name.startsWith('goalwren-') && (await (await caches.open(name)).match('/')))
        all.push(name)
    }
    return all
  })
const version = (page: Page) => page.getByText(/^Goalwren \d/)
const heading = (page: Page) => page.getByRole('heading', { level: 1 }).first()

test.beforeEach(async ({ page, server }) => {
  const me = server.auth.addUser('me@example.com', 'secret words')
  welcomed(server, me)
  await signIn(page, server, me)
})

/** Another window of the same browser. */
async function another(context: BrowserContext, server: FakeSupabase, path: string) {
  const page = await context.newPage()
  await server.serve(page)
  await page.goto(path)
  return page
}

const PLACES =
  '/ /goals /goals/tasks /habits /routines /calendar /journal /journal/new /progress /news /settings/data /?code=1'

test('after the first visit every address opens without a connection, and keeps what is typed', async ({
  page,
  site,
  server,
}) => {
  await page.goto('/')
  await screenIsHere(page)
  await isKept(page)
  site.down = true
  server.down = true
  for (const path of PLACES.split(' ')) {
    await page.goto(path)
    await expect(heading(page)).toBeVisible()
    await expect(page.getByText('Something broke')).toHaveCount(0)
  }
  // The heavy parts come only when they are needed.
  await page.goto('/goals/tasks')
  await page.getByRole('main').getByRole('button', { name: 'Search' }).click()
  await expect(page.getByRole('combobox', { name: 'Search' })).toBeVisible()
  await page.goto('/journal/new')
  await page
    .getByRole('textbox', { name: 'Text', exact: true })
    .pressSequentially('Written in a tunnel')
  await expect.poll(async () => (await rowsOf(page, 'journal_entries')).length).toBe(1)
  await page.goto('/settings/about')
  await page.getByRole('button', { name: /licences/ }).click()
  await expect(page.getByRole('region', { name: 'Licences' })).toContainText('MIT')
})

test('opening it again asks for none of its files, also when the browser has let go of them', async ({
  page,
  context,
  site,
}) => {
  await page.goto('/')
  await screenIsHere(page)
  await isKept(page)
  await (await context.newCDPSession(page)).send('Network.clearBrowserCache')
  site.asked = []
  for (const path of ['/', '/progress', '/journal']) {
    await page.goto(path)
    await expect(heading(page)).toBeVisible()
  }
  expect(site.asked.filter((path) => path.startsWith('/assets/'))).toEqual([])
})

test('keeps the files of the app and nothing else', async ({ page }) => {
  await page.goto('/')
  await screenIsHere(page)
  await isKept(page)
  await page.goto('/journal')
  await expect(heading(page)).toBeVisible()
  const all = await page.evaluate(async () => {
    const names = await caches.keys()
    const kept = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
    return kept.flat().map(({ url }) => new URL(url))
  })
  const paths = all.map(({ pathname }) => pathname)
  expect(paths.every((path) => /^\/(assets\/.*|icons\/.*|version|[\w-]+\.\w+)?$/.test(path))).toBe(
    true,
  )
  expect(paths).not.toContain('/sw.js')
  expect(paths).not.toContain('/_headers')
  expect(new Set(all.map(({ origin }) => origin)).size).toBe(1)
})

test('a new version waits until the app is opened again, and never mixes with the old one', async ({
  page,
  context,
  site,
  server,
}) => {
  await page.goto('/settings/about')
  await expect(version(page)).toHaveText(`Goalwren ${app.version}`)
  await isKept(page)
  await page.reload()
  const [old] = await versions(page)

  await page.goto('/habits')
  await page.getByRole('button', { name: 'Add a habit' }).first().click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Half a wo')
  await page.evaluate(() => Object.assign(window, { isSame: true }))

  site.version = 'next'
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update())
  await expect.poll(async () => (await versions(page)).length).toBe(2)
  await page.waitForTimeout(500)
  // Nothing happened to what is open.
  expect(await page.evaluate(() => 'isSame' in window)).toBe(true)
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Half a wo')

  // A part that wasn't loaded yet still comes, from the old version. The server no longer has it.
  site.asked = []
  await page.keyboard.press('Escape')
  await page.goto('/progress')
  await expect(heading(page)).toHaveText('Progress')
  const second = await another(context, server, '/settings/about')
  await expect(version(second)).toHaveText(`Goalwren ${app.version}`)
  expect(site.asked.filter((path) => path.startsWith('/assets/'))).toEqual([])

  // Now it is closed, and opened again. Also without a connection, because all of it is here.
  await page.close()
  await second.close()
  site.down = true
  const opened = await another(context, server, '/settings/about')
  await expect(version(opened)).toHaveText(`Goalwren ${NEXT}`)
  await expect.poll(async () => (await versions(opened)).length).toBe(1)
  expect(await versions(opened)).not.toContain(old)
})

test('a new version that is cut off halfway is not used, and goes on later', async ({
  page,
  context,
  site,
  server,
}) => {
  await page.goto('/settings/about')
  await expect(version(page)).toBeVisible()
  await isKept(page)
  site.version = 'next'
  // It is told of the new version, and gets none of its files.
  site.cutAfter = '/sw.js'
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update()).catch(() => {})
  expect(site.down).toBe(true)
  await page.close()
  const opened = await another(context, server, '/settings/about')
  await expect(version(opened)).toHaveText(`Goalwren ${app.version}`)

  site.cutAfter = undefined
  site.down = false
  await opened.evaluate(async () => (await navigator.serviceWorker.ready).update())
  await expect.poll(async () => (await versions(opened)).length).toBe(2)
  await opened.close()
  const last = await another(context, server, '/settings/about')
  await expect(version(last)).toHaveText(`Goalwren ${NEXT}`)
})
