import {
  expect,
  group,
  namesIn,
  openTask,
  quickAdd,
  restart,
  row,
  savedTasks,
  settled,
  test,
  tick,
} from './open'

test('several tasks can be typed one after another', async ({ page, openTasks }) => {
  await openTasks(page)
  await expect(page.getByText('Nothing to do right now.')).toBeVisible()
  await quickAdd(page).click()
  for (const name of ['Milk', 'Eggs', 'Bread']) {
    await page.keyboard.type(name)
    await page.keyboard.press('Enter')
    await expect(quickAdd(page)).toHaveValue('')
    await expect(quickAdd(page)).toBeFocused()
  }
  await expect(group(page, 'No date').getByRole('listitem')).toHaveCount(3)
  // Nothing typed adds nothing.
  await page.keyboard.press('Enter')
  await restart(page)
  expect((await namesIn(page, 'No date')).sort()).toEqual(['Bread', 'Eggs', 'Milk'])
})

test('a day can be chosen for the next ones, and the keyboard stays open', async ({
  page,
  openTasks,
}) => {
  await openTasks(page)
  await quickAdd(page).fill('Call Mum')
  await page.getByRole('radio', { name: 'Tomorrow' }).click()
  await expect(quickAdd(page)).toBeFocused()
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(quickAdd(page)).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Call Mum' })).toContainText(
    'Added “Call Mum” · Tomorrow',
  )
  await quickAdd(page).fill('Post the letter')
  await quickAdd(page).press('Enter')
  await expect(group(page, 'This week').getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Task' }).getByLabel('Name')).toHaveValue(
    'Post the letter',
  )
})

test('tasks are grouped by date, and say the rest in words', async ({ page, openTasks }) => {
  await openTasks(page, [
    { title: 'Insurance', due: -4, area: 'financial', priority: 3 },
    { title: 'Reply', due: -1 },
    { title: 'Shoes', due: 0, time: '17:30', goal: 'Run far', area: 'health' },
    { title: 'Dentist', due: 1 },
    { title: 'Supplier', due: 4, time: '09:00' },
    { title: 'Shelves', due: 5 },
    { title: 'Photos', checklist: [{ title: 'Phone', done: true }, { title: 'Camera' }] },
  ])
  expect(await namesIn(page, 'Overdue')).toEqual(['Insurance', 'Reply'])
  expect(await namesIn(page, 'Today')).toEqual(['Shoes'])
  expect(await namesIn(page, 'This week')).toEqual(['Dentist', 'Supplier'])
  expect(await namesIn(page, 'Later')).toEqual(['Shelves'])
  expect(await namesIn(page, 'No date')).toEqual(['Photos'])
  await expect(row(page, 'Insurance')).toHaveText(/Financial.*Since Sat,? 19 Dec.*High priority/)
  await expect(row(page, 'Reply')).toContainText('Since yesterday')
  await expect(row(page, 'Shoes')).toHaveText(/Run far.*17:30/)
  await expect(row(page, 'Dentist')).toContainText('Tomorrow')
  await expect(row(page, 'Supplier')).toHaveText(/Sunday, 0?9:00/)
  await expect(row(page, 'Shelves')).toContainText(/Monday/)
  await expect(row(page, 'Photos')).toContainText('1 of 2')
})

test('"This week" follows the start of the week', async ({ page, openTasks, server, me }) => {
  server.save(me, 'profiles', { week_start: 'sunday' }, me.id)
  await openTasks(page, [
    { title: 'Saturday', due: 3 },
    { title: 'Sunday', due: 4 },
  ])
  await expect.poll(() => namesIn(page, 'This week')).toEqual(['Saturday'])
  expect(await namesIn(page, 'Later')).toEqual(['Sunday'])
})

test('a ticked task stays for a moment, leaves, and can be undone', async ({ page, openTasks }) => {
  await openTasks(page, [
    { title: 'One', due: 0, sort: 1 },
    { title: 'Two', due: 0, sort: 2 },
    { title: 'Late', due: -2, priority: 3 },
  ])
  await settled(page)
  const before = await row(page, 'Two').boundingBox()
  // Nothing below moves, whether the ticked one was due today or long ago.
  await tick(page, 'Late').check()
  expect(await row(page, 'Two').boundingBox()).toEqual(before)
  await tick(page, 'Late').uncheck()
  await expect(page.getByText('Task reopened')).toBeVisible()
  await tick(page, 'One').check()
  await expect(page.getByText('Task done')).toBeVisible()
  expect(await namesIn(page, 'Today')).toEqual(['One', 'Two'])
  expect(await row(page, 'Two').boundingBox()).toEqual(before)
  await expect.poll(() => namesIn(page, 'Today'), { timeout: 6000 }).toEqual(['Two'])

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(tick(page, 'One')).not.toBeChecked()
  await expect.poll(() => namesIn(page, 'Today')).toEqual(['One', 'Two'])
  await restart(page)
  await expect(tick(page, 'One')).not.toBeChecked()
})

test('quick taps end where the last one says', async ({ page, openTasks, server, me }) => {
  await openTasks(page, [{ title: 'One', due: 0 }])
  for (let n = 0; n < 5; n++) await tick(page, 'One').click()
  await expect(tick(page, 'One')).toBeChecked()
  await expect.poll(() => savedTasks(server, me), { timeout: 15_000 }).toEqual(['One done'])
  await restart(page)
  await expect(page.getByRole('button', { name: /^Done/ })).toContainText('1')
})

test('done and cancelled tasks are behind "Done", and can be reopened there', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, [
    { title: 'Open one' },
    { title: 'Older', done: 9 },
    { title: 'Newer', done: 1 },
    { title: 'Dropped', cancelled: true },
  ])
  await expect(row(page, 'Newer')).toHaveCount(0)
  await page.getByRole('button', { name: /^Done/ }).click()
  await expect(row(page, 'Newer')).toContainText('Done yesterday')
  await expect(row(page, 'Dropped')).toContainText('Cancelled')
  await expect(row(page, 'Older')).toContainText(/Done Mon,? 14 Dec/)
  await tick(page, 'Newer').uncheck()
  await expect(page.getByText('Task reopened')).toBeVisible()
  await expect.poll(() => namesIn(page, 'No date'), { timeout: 6000 }).toContain('Newer')
  const sheet = await openTask(page, 'Dropped')
  await sheet.getByRole('button', { name: 'Reopen task' }).click()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect.poll(() => namesIn(page, 'No date')).toContain('Dropped')
})

test('undoing a reopened task gives its day back', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Older', done: 9 }])
  await page.getByRole('button', { name: /^Done/ }).click()
  await tick(page, 'Older').uncheck()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row(page, 'Older')).toContainText(/Done Mon,? 14 Dec/)
})

test('a long list of finished tasks comes in parts', async ({ page, openTasks }) => {
  await openTasks(
    page,
    Array.from({ length: 35 }, (_, n) => ({ title: `Old ${n}`, done: n })),
  )
  await page.getByRole('button', { name: /^Done/ }).click()
  await expect(group(page, 'Done').getByRole('listitem')).toHaveCount(30)
  await page.getByRole('button', { name: 'Show more' }).click()
  await expect(group(page, 'Done').getByRole('listitem')).toHaveCount(35)
})

test('works offline, and sends everything later', async ({ page, openTasks, server, me }) => {
  await openTasks(page, [{ title: 'One', due: 0 }])
  server.down = true
  await quickAdd(page).fill('Typed offline')
  await quickAdd(page).press('Enter')
  await tick(page, 'One').check()
  await expect(row(page, 'Typed offline')).toBeVisible()
  server.down = false
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect
    .poll(() => savedTasks(server, me), { timeout: 15_000 })
    .toEqual(['One done', 'Typed offline todo'])
})

test('says so when tasks can’t be read, and tries again', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'One' }], '/habits')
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
  await page.getByRole('link', { name: 'Goals' }).click()
  await page.getByText('Tasks', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Your tasks couldn’t open')
  await page.evaluate(() => dispatchEvent(new Event('mend')))
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(row(page, 'One')).toBeVisible()
})
