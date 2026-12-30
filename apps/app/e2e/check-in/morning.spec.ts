import { habitId } from '../habits/open'
import { group, savedTasks } from '../tasks/open'
import {
  ask,
  checkIn,
  choose,
  daysAgo,
  expect,
  line,
  plantCheckIn,
  restart,
  savedCheckIns,
  TODAY,
  test,
  timeIs,
} from './open'

const TASKS = [
  { title: 'Late one', due: -2 },
  { title: 'Call the bank', due: 0 },
  { title: 'Read the contract' },
  { title: 'Next month', due: 30 },
]
const starred = (page: Parameters<typeof group>[0]) =>
  group(page, 'Tasks').getByRole('button', { name: /Matters today/ })

test('chosen tasks get a star and come first, and it can be changed all day', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  const ids = await openTasks(page, TASKS, '/')
  let sheet = await choose(page)
  const boxes = sheet.getByRole('checkbox')
  await expect(boxes).toHaveCount(3)
  expect(
    await boxes.evaluateAll((all) => all.map((box) => box.getAttribute('aria-label'))),
  ).toEqual(['Call the bank, Today', 'Late one, Overdue since Mon 21 Dec', 'Read the contract'])
  await sheet.getByRole('checkbox', { name: 'Read the contract' }).click()
  await sheet.getByRole('checkbox', { name: /^Late one/ }).click()
  await expect(sheet.getByText('2 of 3 chosen')).toBeVisible()
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toBeHidden()

  await expect(line(page)).toContainText('Read the contract')
  await expect(line(page)).toBeFocused()
  await expect(starred(page)).toHaveText([/^Read the contract/, /^Late one/])
  await expect(group(page, 'Tasks').getByRole('listitem').first()).toContainText(
    'Read the contract',
  )
  await expect
    .poll(() => savedCheckIns({ server, me })[TODAY]?.top_task_ids, { timeout: 15_000 })
    .toEqual([ids['Read the contract'], ids['Late one']])

  // Ticking one keeps its place, its star and the line.
  await starred(page).first().click()
  await expect(starred(page).first()).toHaveAttribute('aria-pressed', 'true')
  await expect
    .poll(() => savedTasks(server, me), { timeout: 15_000 })
    .toContain('Read the contract done')
  await timeIs(page, '14:00')
  await restart(page)
  await expect(starred(page)).toHaveText([/^Read the contract/, /^Late one/])
  sheet = await choose(page)
  await expect(sheet.getByRole('checkbox').first()).toHaveAccessibleName(
    'Read the contract, Done today',
  )
  await sheet.getByRole('checkbox', { name: /^Late one/ }).click()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(starred(page)).toHaveCount(1)
})

test('a new task is typed right there, is due today and is chosen', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  await openTasks(page, TASKS, '/')
  const sheet = await choose(page)
  const field = sheet.getByRole('textbox', { name: 'Add a task for today' })
  await field.fill('Water the plants')
  await field.press('Enter')
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await expect(sheet.getByRole('checkbox').first()).toHaveAccessibleName('Water the plants, Today')
  await expect(sheet.getByRole('checkbox').first()).toBeChecked()
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(starred(page)).toHaveText([/^Water the plants/])
  await expect
    .poll(() => savedTasks(server, me), { timeout: 15_000 })
    .toContain('Water the plants todo')
})

test('a fourth is kindly refused, and nothing typed is lost', async ({ page, openTasks }) => {
  const titles = ['One', 'Two', 'Three', 'Four']
  await openTasks(
    page,
    titles.map((title) => ({ title, due: 0 })),
    '/',
  )
  const sheet = await choose(page)
  for (const title of titles)
    await sheet.getByRole('checkbox', { name: new RegExp(`^${title},`) }).click()
  await expect(sheet.getByText('Three is enough for one day.')).toBeVisible()
  await expect(sheet.getByRole('checkbox', { checked: true })).toHaveCount(3)
  const field = sheet.getByRole('textbox', { name: 'Add a task for today' })
  await field.fill('Five')
  await expect(sheet.getByText('3 of 3 chosen')).toBeVisible()
  await field.press('Enter')
  await expect(sheet.getByText('Three is enough for one day.')).toBeVisible()
  await expect(field).toHaveValue('Five')
  await sheet.getByRole('checkbox', { name: /^One,/ }).click()
  await field.press('Enter')
  await expect(sheet.getByRole('checkbox', { name: 'Five, Today' })).toBeChecked()
})

test('choosing nothing is an answer, and the first one ever is welcomed', async ({
  page,
  openApp,
}) => {
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  const sheet = await choose(page)
  await expect(sheet.getByRole('checkbox')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(line(page)).toContainText('Nothing special today')
  await expect(checkIn(page).getByText('That was your first check-in.')).toBeVisible()
  await restart(page)
  await expect(line(page)).toContainText('Nothing special today')
  await expect(checkIn(page).getByText('That was your first check-in.')).toHaveCount(0)
})

test('closing without a choice leaves the question', async ({ page, openTasks }) => {
  await openTasks(page, TASKS, '/')
  const sheet = await choose(page)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(ask(page)).toBeVisible()
  await expect(ask(page)).toBeFocused()
})

test('a long list can be searched', async ({ page, openTasks }) => {
  await openTasks(
    page,
    Array.from({ length: 12 }, (_, n) => ({ title: n === 7 ? 'Café bill' : `Task ${n}` })),
    '/',
  )
  const sheet = await choose(page)
  const search = sheet.getByRole('searchbox', { name: 'Search your tasks' })
  await search.fill('cafe')
  await expect(sheet.getByRole('checkbox')).toHaveCount(1)
  await sheet.getByRole('checkbox', { name: 'Café bill' }).click()
  await search.fill('zebra')
  await expect(sheet.getByText('Nothing by that name.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(starred(page)).toHaveText([/^Café bill/])
})

test('a very long list comes in parts, and a search finds the rest', async ({
  page,
  openTasks,
}) => {
  await openTasks(
    page,
    Array.from({ length: 40 }, (_, n) => ({ title: `Task ${n}`, sort: n })),
    '/',
  )
  const sheet = await choose(page)
  await expect(sheet.getByRole('checkbox')).toHaveCount(30)
  await sheet.getByRole('searchbox').fill('39')
  await expect(sheet.getByRole('checkbox')).toHaveCount(1)
  await sheet.getByRole('searchbox').fill('')
  await sheet.getByRole('button', { name: 'Show 10 more' }).click()
  await expect(sheet.getByRole('checkbox')).toHaveCount(40)
})

test('yesterday’s line comes back, and only today asks', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  plantCheckIn({ server, me }, { day: 1, mood: 2, improve: 'Start with the hard thing' })
  await openTasks(page, TASKS, '/')
  await expect(ask(page)).toContainText('From yesterday: “Start with the hard thing”')
  const sheet = await choose(page)
  await expect(sheet).toContainText('“Start with the hard thing”')
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await page.getByRole('button', { name: 'Day before' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeVisible()
  await expect(checkIn(page)).toHaveCount(0)
})

test('put away, it is gone for the morning, on this device, with a way back', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, TASKS, '/')
  const away = checkIn(page).getByRole('button', { name: 'Put away for this morning' })
  await away.click()
  await expect(checkIn(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(ask(page)).toBeVisible()
  await away.click()
  await restart(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  await expect(checkIn(page)).toHaveCount(0)
  await timeIs(page, '19:00')
  await expect(checkIn(page)).toBeVisible()
  await checkIn(page).getByRole('button', { name: 'Put away for today' }).click()
  await restart(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  await expect(checkIn(page)).toHaveCount(0)
  await timeIs(page, '08:00', daysAgo(-1))
  await expect(ask(page)).toBeVisible()
})

test('a new, empty app asks for one thing only', async ({ page, openApp }) => {
  await openApp(page)
  await expect(page.getByText('Start with one small habit.')).toBeVisible()
  await expect(checkIn(page)).toHaveCount(0)
})

test('says so when the tasks can’t be read, and tries again', async ({ page, openTasks }) => {
  await openTasks(page, TASKS, '/')
  await page.evaluate(() => {
    // Every other error still fails the test.
    window.reportError = () => {}
    const { getAll } = IDBObjectStore.prototype
    IDBObjectStore.prototype.getAll = function (...query) {
      if (this.name === 'tasks') throw new DOMException('Broken', 'UnknownError')
      return getAll.apply(this, query)
    }
    addEventListener('mend', () => {
      IDBObjectStore.prototype.getAll = getAll
    })
  })
  const sheet = await choose(page)
  await expect(sheet.getByRole('alert')).toContainText('Your tasks couldn’t open')
  await page.evaluate(() => dispatchEvent(new Event('mend')))
  await sheet.getByRole('button', { name: 'Try again' }).click()
  await expect(sheet.getByRole('checkbox')).toHaveCount(3)
})
