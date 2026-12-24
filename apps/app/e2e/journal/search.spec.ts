import type { Page } from '@playwright/test'
import { card, expect, plant, test, wordsOf } from './open'

const field = (page: Page) => page.getByRole('searchbox', { name: 'Words' })
const list = (page: Page) => page.getByRole('list', { name: 'Entries found' }).getByRole('link')

const ENTRIES = [
  { title: 'A good evening', text: 'Dinner with Adébáyọ̀ was calm', mood: 5, tags: ['Family'] },
  { text: 'A long meeting about money', mood: 2, tags: ['Work'], ago: 1 },
  {
    text: 'Ten slow kilometres',
    mood: 5,
    tags: ['Work'],
    goal: 'Run',
    kind: 'reflection' as const,
    ago: 2,
  },
]

test('finds entries by any word, forgiving accents and small mistakes', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, ENTRIES)
  await page.getByRole('link', { name: 'Search your journal' }).click()
  await expect(field(page)).toBeFocused()
  await field(page).fill('adebayo')
  await expect(list(page)).toHaveCount(1)
  await expect(list(page).locator('mark')).toHaveText('Adébáyọ̀')
  await field(page).fill('meetng')
  await expect(list(page)).toContainText(['A long meeting about money'])
  await field(page).fill('evening')
  await expect(list(page).locator('mark')).toHaveText('evening')
  await field(page).fill('zebra')
  await expect(page.getByText('Nothing found.')).toBeVisible()
  // Back from an entry the words are still there.
  await field(page).fill('slow')
  await list(page).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(field(page)).toHaveValue('slow')
  await expect(list(page)).toHaveCount(1)
})

test('narrows by tag, mood, kind and goal', async ({ page, openJournal }) => {
  await openJournal(page, ENTRIES, '/journal/search')
  await page.getByRole('button', { name: 'Filters' }).click()
  const sheet = page.getByRole('dialog', { name: 'Filters' })
  await sheet.getByRole('radio', { name: 'Work' }).check()
  await expect(sheet.getByRole('button', { name: 'Show 2 entries' })).toBeVisible()
  await sheet.getByRole('radio', { name: 'Great' }).check()
  await sheet.getByRole('button', { name: 'Show 1 entry' }).click()
  await expect(list(page)).toContainText(['Ten slow kilometres'])
  await page.getByRole('button', { name: 'Filters (2)' }).click()
  await sheet.getByRole('button', { name: 'Clear filters' }).click()
  await sheet.getByRole('radio', { name: 'Reflection' }).check()
  await sheet.getByRole('button', { name: /^Goal/ }).click()
  await sheet.getByRole('radio', { name: 'Run' }).check()
  await sheet.getByRole('button', { name: 'Show 1 entry' }).click()
  // The filter survives going into an entry and back.
  await list(page).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('button', { name: 'Filters (2)' })).toBeVisible()
  await expect(list(page)).toHaveCount(1)
})

test('what another device writes is found too', async ({ page, server, me, openJournal }) => {
  await openJournal(page, ENTRIES, '/journal/search')
  await field(page).fill('garden')
  await expect(page.getByText('Nothing found.')).toBeVisible()
  server.save(me, 'journal_entries', { ...wordsOf('Tea in the garden'), day: '2026-12-23' })
  // As when the app comes to the front.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(list(page)).toContainText(['Tea in the garden'])
})

test('1,000 entries stay fast', async ({ page, server, me, openJournal }, info) => {
  test.slow()
  const words =
    'river stone bread light window garden letter market summer winter music paper morning friend train'.split(
      ' ',
    )
  plant(
    server,
    me,
  )(
    Array.from({ length: 1000 }, (_, n) => ({
      title: `Entry number ${n}`,
      text: Array.from({ length: 180 }, (_, w) => words[(n * 7 + w * 4) % words.length]).join(' '),
      ago: Math.floor(n / 2),
    })),
  )
  await openJournal(page)
  await expect(card(page, 'Entry number 0')).toBeVisible()
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).length))
    .toBeGreaterThan(0)
  // Everything has arrived once the oldest one can be found.
  await page.goto('/journal/search')
  await field(page).fill('999')
  await expect(list(page)).toHaveCount(1, { timeout: 20_000 })

  const time = async (work: () => Promise<unknown>) => {
    const start = Date.now()
    await work()
    return Date.now() - start
  }
  const opening = await time(async () => {
    await page.goto('/journal')
    await expect(card(page, 'Entry number 0')).toBeVisible()
  })
  await page.getByRole('link', { name: 'Search your journal' }).click()
  const first = await time(async () => {
    await field(page).fill('gardn')
    await expect(page.getByText('1000 results')).toBeVisible()
  })
  const next = await time(async () => {
    await field(page).fill('number 512')
    await expect(list(page).first()).toContainText('Entry number 512')
  })
  console.info(
    `${info.project.name}, 1,000 entries: list ${opening} ms, first search ${first} ms, next ${next} ms`,
  )
  expect(opening).toBeLessThan(4000)
  expect(first).toBeLessThan(4000)
  expect(next).toBeLessThan(1500)
})
