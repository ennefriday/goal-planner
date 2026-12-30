import type { Page } from '@playwright/test'
import { daysAgo, expect, habitId, onToday, openForm, restart, settled, test } from './open'

const read = { id: habitId(1), name: 'Read', area: 'mental', age: 10, done: [1, 2, 3] }
const shows = (page: Page, text: string) =>
  expect(page.getByText(text, { exact: true })).toBeVisible()
const title = (page: Page, name: string) =>
  expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

test('the first habit takes a name and nothing else', async ({ page, openApp }) => {
  await openApp(page)
  await shows(page, 'Start with one small habit.')
  const sheet = await openForm(page)
  await expect(sheet.getByLabel('Name')).toBeFocused()
  await sheet.getByLabel('Name').fill('Read 20 minutes')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(onToday(page, 'Read 20 minutes')).toBeVisible()
  await shows(page, '0 of 1 done')
  await restart(page)
  await expect(onToday(page, 'Read 20 minutes')).toHaveAttribute('aria-pressed', 'false')
})

test('a tap ticks, another unticks, and both are kept', async ({ page, openApp }) => {
  await openApp(page, [read, { id: habitId(2), name: 'Run' }])
  const tile = onToday(page, 'Read')
  await expect(tile).toContainText('3 day streak')
  await tile.click()
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await shows(page, '1 of 2 done')
  await expect(tile).toContainText('4 day streak')
  await restart(page)
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await tile.click()
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
  await shows(page, '0 of 2 done')
  await expect(tile).toContainText('3 day streak')
  await restart(page)
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
})

test('finishing everything changes the title', async ({ page, openApp }) => {
  await openApp(page, [read, { id: habitId(2), name: 'Run' }])
  await onToday(page, 'Read').click()
  await onToday(page, 'Run').click()
  await title(page, 'All done today')
})

test('several quick taps end where the last one says', async ({ page, openApp }) => {
  await openApp(page, [read])
  const tile = onToday(page, 'Read')
  for (let n = 0; n < 5; n++) await tile.click()
  await expect(tile).toContainText('4 day streak')
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await restart(page)
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
})

test('habits come in time order, and those without a time come last', async ({ page, openApp }) => {
  await openApp(page, [
    { id: habitId(1), name: 'No time' },
    { id: habitId(2), name: 'Evening', times: ['20:00'] },
    { id: habitId(3), name: 'Medicine', times: ['08:00', '21:00'] },
    { id: habitId(4), name: 'Dawn', times: ['05:30'] },
  ])
  const items = page.getByRole('list', { name: 'Today' }).getByRole('listitem')
  await expect(items).toContainText(['Dawn', 'Medicine', 'Evening', 'No time'])
})

test('a habit that counts adds one per tap, and takes a typed number', async ({
  page,
  openApp,
  isMobile,
}) => {
  await openApp(page, [{ id: habitId(1), name: 'Water', target: 3, unit: 'glasses' }])
  const tile = onToday(page, 'Water')
  await expect(tile).toContainText('0 of 3 glasses')
  await tile.click()
  await tile.click()
  await expect(tile).toContainText('2 of 3 glasses')
  await shows(page, '0 of 1 done')
  await tile.click()
  await expect(tile).toContainText('Done')
  await shows(page, '1 of 1 done')

  if (isMobile) await tile.click({ delay: 600 })
  else await tile.click({ button: 'right' })
  const sheet = page.getByRole('dialog', { name: 'Water' })
  const field = sheet.getByRole('textbox', { name: 'Done so far, in glasses' })
  await expect(field).toHaveValue('3')
  await field.fill('some')
  await sheet.getByRole('button', { name: 'Save amount' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('Enter a number')
  await field.fill('1,5')
  await sheet.getByRole('button', { name: 'Save amount' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(tile).toContainText('1.5 of 3 glasses')
  await restart(page)
  await expect(tile).toContainText('1.5 of 3 glasses')
})

test('press and hold opens the habit and does not tick it', async ({ page, openApp }) => {
  await openApp(page, [read])
  await onToday(page, 'Read').click({ delay: 600 })
  await title(page, 'Read')
  await page.goBack()
  await expect(onToday(page, 'Read')).toHaveAttribute('aria-pressed', 'false')
})

test('a finger that slides neither ticks nor opens', async ({ page, openApp }) => {
  await openApp(page, [read])
  const box = await onToday(page, 'Read').boundingBox()
  if (!box) throw new Error('nothing to press')
  await page.mouse.move(box.x + 30, box.y + 30)
  await page.mouse.down()
  await page.mouse.move(box.x + 30, box.y + 60)
  await page.waitForTimeout(600)
  await expect(page).toHaveURL('/')
  await page.mouse.move(0, 0)
  await page.mouse.up()
  await expect(onToday(page, 'Read')).toHaveAttribute('aria-pressed', 'false')
})

test('yesterday and the day before can be ticked late', async ({ page, openApp }) => {
  await openApp(page, [{ ...read, done: [3] }])
  const back = page.getByRole('button', { name: 'Day before' })
  await back.click()
  await title(page, 'Yesterday')
  await onToday(page, 'Read').click()
  await expect(onToday(page, 'Read')).toHaveAttribute('aria-pressed', 'true')
  await back.click()
  await title(page, 'Monday')
  await onToday(page, 'Read').click()
  await expect(onToday(page, 'Read')).toHaveAttribute('aria-pressed', 'true')
  await expect(back).toHaveAttribute('aria-disabled', 'true')
  // Coming back from the habit keeps the day.
  await onToday(page, 'Read').click({ delay: 600 })
  await title(page, 'Read')
  await page.goBack()
  await title(page, 'Monday')
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(onToday(page, 'Read')).toContainText('3 day streak')
})

test('an older day in the address opens today', async ({ page, openApp }) => {
  await openApp(page, [read], `/?day=${daysAgo(3)}`)
  await title(page, 'Today')
  await page.goto('/?day=nonsense')
  await title(page, 'Today')
})

test('the screen follows when the day ends', async ({ page, openApp }) => {
  await openApp(page, [{ ...read, done: [0, 1] }])
  await title(page, 'All done today')
  await page.clock.setFixedTime('2026-12-24T00:01:00')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await shows(page, '0 of 1 done')
  await expect(page.getByText(/^Thu,? 24 Dec$/)).toBeVisible()
  await expect(onToday(page, 'Read')).toHaveAttribute('aria-pressed', 'false')
})

test('weekly habits show their count, and are finished once they reach it', async ({
  page,
  openApp,
}) => {
  const twice = { type: 'weekly', timesPerPeriod: 2 }
  const monthly = { type: 'monthly', timesPerPeriod: 4 }
  await openApp(page, [
    { id: habitId(1), name: 'Run', schedule: twice, age: 9, done: [1] },
    { id: habitId(2), name: 'Call', schedule: monthly, done: [1, 9] },
  ])
  await expect(onToday(page, 'Run')).toContainText('1 of 2 this week')
  await expect(onToday(page, 'Call')).toContainText('2 of 4 this month')
  await page.getByRole('button', { name: 'Day before' }).click()
  await title(page, 'Yesterday')
  await page.getByRole('button', { name: 'Day before' }).click()
  await title(page, 'Monday')
  await onToday(page, 'Run').click()
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(onToday(page, 'Run')).toContainText('2 of 2 this week')
  await shows(page, '1 of 2 done')
})

test('a day off says so', async ({ page, openApp }) => {
  const sundays = { type: 'weekdays', weekdays: [0] }
  await openApp(page, [{ id: habitId(1), name: 'Rest', schedule: sundays, age: 9 }])
  await shows(page, 'Nothing planned today.')
})

test('long days become rows, and the choice is remembered', async ({ page, openApp }) => {
  const nine = Array.from({ length: 9 }, (_, n) => ({ id: habitId(n + 1), name: `Habit ${n + 1}` }))
  await openApp(page, nine)
  await page.getByRole('button', { name: 'Show as tiles' }).click()
  await expect(page.getByRole('button', { name: 'Show as rows' })).toBeVisible()
  await restart(page)
  await expect(page.getByRole('button', { name: 'Show as rows' })).toBeVisible()
})

test('says so when habits can’t be read, and tries again', async ({ page, openApp }) => {
  await openApp(page, [read])
  await expect(onToday(page, 'Read')).toContainText('3 day streak')
  await page.evaluate(() => {
    // Every other error still fails the test.
    window.reportError = () => {}
    const { getAll } = IDBObjectStore.prototype
    // Only Today reads the routines, so everything around it still works.
    IDBObjectStore.prototype.getAll = function (...query) {
      if (this.name === 'routines') throw new DOMException('Broken', 'UnknownError')
      return getAll.apply(this, query)
    }
    addEventListener('mend', () => {
      IDBObjectStore.prototype.getAll = getAll
    })
    // At once: a sync that ends just now makes Today read again by itself, and then this button is gone.
    document.querySelector<HTMLElement>('button[aria-label="Day before"]')?.click()
  })
  await expect(page.getByRole('alert')).toContainText('Your day couldn’t open')
  await page.evaluate(() => dispatchEvent(new Event('mend')))
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(onToday(page, 'Read')).toBeVisible()
})

test('the date and what is done stand on one line', async ({ page, openApp }) => {
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  await settled(page)
  const foot = (text: RegExp) =>
    page
      .getByRole('main')
      .getByText(text)
      .first()
      .evaluate((node) => {
        const words = [...node.childNodes].filter(({ nodeType }) => nodeType === Node.TEXT_NODE)
        const all = document.createRange()
        all.selectNodeContents(words.at(-1) ?? node)
        return Math.round(all.getBoundingClientRect().bottom)
      })
  expect(await foot(/^0 of 1 done$/)).toBe(await foot(/^\w+,? 23 Dec$/))
})
