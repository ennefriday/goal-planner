import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { typePin } from '../journal/open'
import { onAndroid, rowsOf } from '../phone'
import { expect, test } from '../signed-in'
import { openPage } from './open'

test.use({ locale: 'en-GB', timezoneId: 'Africa/Lagos' })

const NOON = new Date('2026-12-23T11:00:00Z')
const words = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

function plant(server: FakeSupabase, me: { id: string }) {
  const goal = server.save(me, 'goals', { title: 'Learn 漢字 and Ọ̀rọ̀ 🌱', why: 'For Mum' })
  server.save(me, 'tasks', { title: 'Купить книгу', goal_id: goal })
  server.save(me, 'habits', { name: 'قراءة 📖' })
  const tag = server.save(me, 'tags', { name: 'família' })
  const entry = server.save(me, 'journal_entries', {
    day: '2026-12-22',
    title: 'Secret day ☀️',
    body: words('Ẹ kú ọjọ́'),
    plain_text: 'Ẹ kú ọjọ́',
    mood: 4,
  })
  server.save(me, 'journal_entry_tags', { entry_id: entry, tag_id: tag }, crypto.randomUUID())
  return goal
}

const button = (page: Page) => page.getByRole('button', { name: 'Export', exact: true })

/** Both files of one export, as text. */
async function exported(page: Page, act: () => Promise<void>) {
  const files = new Map<string, string>()
  page.on('download', async (download) => {
    files.set(download.suggestedFilename(), await readFile(await download.path(), 'utf8'))
  })
  await act()
  await expect.poll(() => files.size).toBe(2)
  page.removeAllListeners('download')
  return files
}

async function open(page: Page) {
  await page.clock.setSystemTime(NOON)
  await page.goto('/settings/data')
  await expect(button(page)).toBeVisible()
  await expect.poll(() => rowsOf(page, 'journal_entries')).toHaveLength(1)
}

test('the files hold what was saved, in any script', async ({ page, server, me }) => {
  const goal = plant(server, me)
  await open(page)
  const files = await exported(page, () => button(page).click())
  expect([...files.keys()].sort()).toEqual([
    'goalwren-2026-12-23.json',
    'goalwren-journal-2026-12-23.md',
  ])
  const text = files.get('goalwren-2026-12-23.json') ?? ''
  const data = JSON.parse(text)
  expect(data).toMatchObject({
    format: 'goalwren-export',
    version: 1,
    account: { email: me.email },
  })
  expect(data.goals).toEqual([
    expect.objectContaining({ id: goal, title: 'Learn 漢字 and Ọ̀rọ̀ 🌱', why: 'For Mum' }),
  ])
  expect(data.tasks[0]).toMatchObject({ title: 'Купить книгу', goalId: goal, checklist: [] })
  expect(data.habits[0].name).toBe('قراءة 📖')
  expect(data.journal[0]).toMatchObject({
    title: 'Secret day ☀️',
    text: 'Ẹ kú ọjọ́',
    mood: 4,
    day: '2026-12-22',
  })
  // Nothing of the session.
  const session = await page.evaluate(() => localStorage.getItem('goalwren.session') ?? '{}')
  const { access_token, refresh_token } = JSON.parse(session)
  for (const secret of [access_token, refresh_token, 'secret words']) {
    expect(text).not.toContain(secret)
  }
  const journal = files.get('goalwren-journal-2026-12-23.md') ?? ''
  expect(journal).toContain('## Tuesday, 22 December 2026')
  expect(journal).toContain('### Secret day ☀️')
  expect(journal).toContain('Mood: Good')
  expect(journal).toContain('Ẹ kú ọjọ́')

  await expect(page.getByText('Downloaded')).toBeVisible()
  const again = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save goalwren-journal-2026-12-23.md again' }).click()
  expect((await again).suggestedFilename()).toBe('goalwren-journal-2026-12-23.md')
})

test('with a lock on the journal the PIN is asked every time', async ({ page, server, me }) => {
  plant(server, me)
  await open(page)
  await openPage(page, 'Journal lock')
  await page.getByRole('button', { name: 'Set a PIN' }).click()
  await typePin(page, '4826')
  await page.getByRole('button', { name: 'Next' }).click()
  await typePin(page, '4826')
  await expect(page.getByText('Your journal has a lock now')).toBeVisible()
  await openPage(page, 'Your data')

  let downloads = 0
  page.on('download', () => downloads++)
  // It is open for whoever set the PIN, and still asks.
  await button(page).click()
  const sheet = page.getByRole('dialog', { name: 'Enter your PIN' })
  await typePin(page, '1111')
  await expect(sheet.getByRole('alert')).toHaveText('Wrong PIN')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  expect(downloads).toBe(0)
  page.removeAllListeners('download')

  const files = await exported(page, async () => {
    await button(page).click()
    await typePin(page, '4826')
  })
  expect(files.get('goalwren-journal-2026-12-23.md')).toContain('Ẹ kú ọjọ́')
  await page
    .getByRole('button', { name: /again$/ })
    .first()
    .click()
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  // Closing a sheet steps back in history, which would cut off the next address.
  await page.waitForFunction(() => !history.state?.goalwrenSheets)

  // Locked, it asks too, and the journal stays shut afterwards.
  await page.goto('/settings/data')
  await exported(page, async () => {
    await button(page).click()
    await typePin(page, '4826')
  })
  await openPage(page, 'Journal lock')
  await expect(page.getByRole('button', { name: 'Unlock to change this' })).toBeVisible()
})

type Call = { plugin: string; method: string; given: Record<string, unknown> }
declare global {
  interface Window {
    files: { calls: Call[]; cancel: boolean }
  }
}

/** Android's file system and share menu, beside the phone of `onAndroid`. */
async function withShareMenu(page: Page) {
  await onAndroid(page)
  await page.addInitScript(() => {
    const bridge = (window as unknown as { Capacitor: Record<string, unknown> }).Capacitor as {
      PluginHeaders: object[]
      nativePromise: (plugin: string, method: string, given: unknown) => Promise<unknown>
    }
    window.files = { calls: [], cancel: false }
    const header = (name: string, methods: string[]) => ({
      name,
      methods: methods.map((method) => ({ name: method, rtype: 'promise' })),
    })
    bridge.PluginHeaders.push(
      header('Filesystem', ['writeFile', 'rmdir']),
      header('Share', ['share']),
    )
    const before = bridge.nativePromise
    bridge.nativePromise = async (plugin, method, given) => {
      if (plugin !== 'Filesystem' && plugin !== 'Share') return before(plugin, method, given)
      const call = { plugin, method, given: given as Record<string, unknown> }
      window.files.calls.push(call)
      if (method === 'writeFile') return { uri: `file:///cache/${call.given.path}` }
      if (method === 'share' && window.files.cancel) throw new Error('Share canceled')
      return {}
    }
  })
}

test('on Android the files go to the share menu from the cache', async ({ page, server, me }) => {
  plant(server, me)
  await withShareMenu(page)
  await open(page)
  const calls = () => page.evaluate(() => window.files.calls)
  await page.evaluate(() => {
    window.files.calls = []
  })
  await button(page).click()
  await expect(page.getByText('Exported')).toBeVisible()
  const done = await calls()
  expect(done.map(({ method }) => method)).toEqual(['rmdir', 'writeFile', 'writeFile', 'share'])
  expect(done[1]?.given).toMatchObject({
    path: 'export/goalwren-2026-12-23.json',
    directory: 'CACHE',
    encoding: 'utf8',
  })
  expect(done[3]?.given.files).toEqual([
    'file:///cache/export/goalwren-2026-12-23.json',
    'file:///cache/export/goalwren-journal-2026-12-23.md',
  ])
  // Removed when the user moves on.
  await openPage(page, 'About')
  await expect.poll(async () => (await calls()).at(-1)?.method).toBe('rmdir')

  await openPage(page, 'Your data')
  await page.evaluate(() => {
    window.files = { calls: [], cancel: true }
  })
  await button(page).click()
  await expect
    .poll(async () => (await calls()).map(({ method }) => method))
    .toEqual(['rmdir', 'writeFile', 'writeFile', 'share', 'rmdir'])
  await expect(page.getByText('Exported')).toHaveCount(0)
})
