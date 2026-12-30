import type { Page } from '@playwright/test'
import { openPage } from '../settings/open'
import { goTo } from '../signed-in'
import { daysAgo, expect, habitId, logs, press, restart, run, settled, step, test } from './open'

const form = (page: Page, name = 'Add a routine') => page.getByRole('dialog', { name })
const card = (page: Page, name: string) => page.getByRole('link', { name: new RegExp(name) })
const line = (page: Page) => page.getByRole('textbox', { name: 'Add a step' })
/** What the steps on the form say, from top to bottom. */
const stepsIn = (page: Page) =>
  page
    .getByRole('list', { name: 'Steps' })
    .getByRole('listitem')
    .evaluateAll((items) =>
      items.map(
        (item) => item.querySelector('textarea')?.value ?? item.querySelector('p')?.textContent,
      ),
    )

async function edit(page: Page, name: string) {
  await press(page, `More for ${name}`)
  await press(page, 'Edit')
  await expect(form(page, 'Edit routine')).toBeVisible()
}

test('a first routine from Morning, with its steps changed before it is saved', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page)
  await press(page, 'Morning')
  await expect(form(page).getByLabel('Name')).toHaveValue('Morning')
  await page.getByRole('textbox', { name: 'Step 1' }).fill('Drink warm water')
  await press(page, 'Remove Make the bed')
  await line(page).fill('Pray')
  await line(page).press('Enter')
  await line(page).fill('Read')
  await press(page, 'Add routine')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(card(page, 'Morning')).toContainText('Every day')
  await expect(card(page, 'Morning')).toContainText('5 steps')
  await restart(page)
  await edit(page, 'Morning')
  expect(await stepsIn(page)).toEqual([
    'Drink warm water',
    'Stretch for five minutes',
    'Plan the day',
    'Pray',
    'Read',
  ])
})

test('a name and one step are enough, and both are asked for', async ({ page, openRoutines }) => {
  await openRoutines(page)
  await press(page, 'Start empty')
  await expect(form(page).getByLabel('Name')).toBeFocused()
  await press(page, 'Add routine')
  await expect(form(page).getByRole('alert')).toHaveText('Give it a name')
  await form(page).getByLabel('Name').fill('Sunday reset')
  await press(page, 'Add routine')
  await expect(form(page).getByRole('alert')).toHaveText('Add at least one step')
  await expect(line(page)).toBeFocused()
  // Enter adds a step, and never sends the form.
  await page.keyboard.type('Wash clothes')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(line(page)).toBeFocused()
  await press(page, 'Add routine')
  await expect(card(page, 'Sunday reset')).toContainText('1 step')
})

test('habits are picked from many, by name', async ({ page, openRoutines }) => {
  const habits = Array.from({ length: 12 }, (_, n) => ({
    id: habitId(n + 1),
    name: n === 10 ? 'Ka ìwé ojúmọ́' : `Habit ${n + 1}`,
  }))
  await openRoutines(page, [], { habits })
  await press(page, 'Start empty')
  await form(page).getByLabel('Name').fill('Dawn')
  await press(page, 'Choose habits')
  const picker = page.getByRole('dialog', { name: 'Your habits' })
  await picker.getByRole('checkbox', { name: /Habit 3$/ }).check()
  await picker.getByLabel('Search').fill('ojumo')
  await expect(picker.getByRole('checkbox')).toHaveCount(1)
  await picker.getByRole('checkbox').check()
  await picker.getByLabel('Search').fill('nothing')
  await expect(picker.getByText('Nothing by that name.')).toBeVisible()
  await picker.getByLabel('Search').fill('')
  await picker.getByRole('checkbox', { name: /Habit 2$/ }).check()
  await picker.getByRole('checkbox', { name: /Habit 3$/ }).uncheck()
  await picker.getByRole('button', { name: 'Done' }).click()
  await expect(picker).toHaveCount(0)
  expect(await stepsIn(page)).toEqual(['Ka ìwé ojúmọ́', 'Habit 2'])
  await press(page, 'Add routine')
  await expect(card(page, 'Dawn')).toContainText('2 steps')
})

test('days, time and goal are optional, and shown on the card', async ({ page, openRoutines }) => {
  await openRoutines(page, [
    { name: 'Evening', steps: ['Tidy up'], goal: { title: 'Calm', area: 'mental' } },
  ])
  await press(page, /^Add routine$/)
  await press(page, 'Morning')
  const sheet = form(page)
  await sheet.getByRole('button', { name: /^How often/ }).click()
  await sheet.getByRole('radio', { name: 'Chosen days' }).check()
  await sheet.getByRole('button', { name: /^Time/ }).click()
  await press(page, 'Add a time')
  await sheet.getByLabel('Time', { exact: true }).fill('06:30')
  await expect(sheet.getByRole('button', { name: 'Another time' })).toHaveCount(0)
  await sheet.getByRole('button', { name: /^Belongs to/ }).click()
  await sheet.getByRole('radio', { name: /Calm/ }).check()
  await sheet.getByRole('button', { name: 'Add routine' }).click()
  await expect(card(page, 'Morning')).toContainText('Every weekday at 6:30')
  await expect(card(page, 'Morning').getByRole('img', { name: 'Mental' })).toBeVisible()
})

test('steps move with a drag, with the arrow keys and with buttons, and Undo brings one back', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One', 'Two', 'Three'] }])
  await edit(page, 'Morning')
  const grip = (name: string) => page.getByRole('button', { name: `Move ${name}`, exact: true })
  await grip('Three').press('ArrowUp')
  await expect.poll(() => stepsIn(page)).toEqual(['One', 'Three', 'Two'])
  await expect(grip('Three')).toBeFocused()
  await grip('One').click()
  await press(page, 'Move One down')
  await expect.poll(() => stepsIn(page)).toEqual(['Three', 'One', 'Two'])
  await form(page, 'Edit routine').getByLabel('Name').focus()
  await settled(page)
  const from = await grip('Three').boundingBox()
  const to = await grip('Two').boundingBox()
  if (!from || !to) throw new Error('nothing to drag')
  await page.mouse.move(from.x + 20, from.y + 20)
  await page.mouse.down()
  await page.mouse.move(to.x + 20, to.y + 24, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => stepsIn(page)).toEqual(['One', 'Two', 'Three'])
  // The end of a drag swallows a click that comes with it.
  await page.waitForTimeout(100)
  await press(page, 'Remove Two')
  await expect.poll(() => stepsIn(page)).toEqual(['One', 'Three'])
  await press(page, 'Undo')
  await expect.poll(() => stepsIn(page)).toEqual(['One', 'Two', 'Three'])
})

test('asks before changes are lost, and not without any', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One'] }])
  await edit(page, 'Morning')
  await press(page, 'Close')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await edit(page, 'Morning')
  await line(page).fill('Two')
  await press(page, 'Close')
  const question = page.getByRole('alertdialog', { name: 'Leave without saving?' })
  await question.getByRole('button', { name: 'Keep editing' }).click()
  await expect(line(page)).toBeVisible()
  await press(page, 'Close')
  await press(page, 'Discard changes')
  await expect(card(page, 'Morning')).toContainText('1 step')
})

test('changing a routine keeps today’s progress of the steps that stay', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(page, [
    { name: 'Morning', steps: ['One', 'Two', 'Three'], answers: ['done', 'done'] },
  ])
  await expect(card(page, 'Morning')).toContainText('2 of 3')
  await edit(page, 'Morning')
  await page.getByRole('textbox', { name: 'Step 1' }).fill('First')
  await press(page, 'Remove Two')
  await line(page).fill('Four')
  await line(page).press('Enter')
  await press(page, 'Save changes')
  await expect(card(page, 'Morning')).toContainText('1 of 3')
  await run(page, 'Morning')
  await expect(step(page)).toHaveText('Three')
})

test('the user’s own order is kept', async ({ page, openRoutines }) => {
  await openRoutines(page, [
    { name: 'Morning', steps: ['One'] },
    { name: 'Evening', steps: ['One'] },
  ])
  const names = () =>
    page.getByRole('list', { name: 'Your routines' }).getByRole('listitem').allInnerTexts()
  await press(page, 'Change the order')
  await page.getByRole('button', { name: 'Move Evening', exact: true }).press('ArrowUp')
  await expect.poll(names).toEqual(['Evening', 'Morning'])
  await press(page, 'Done with the order')
  await restart(page)
  await expect.poll(async () => (await names())[0]).toContain('Evening')
})

test('a deleted routine leaves its habits, and comes back by Undo or from the trash', async ({
  page,
  openRoutines,
}) => {
  await openRoutines(
    page,
    [{ name: 'Morning', steps: [1, 'Stretch'], answers: ['open', 'done'] }],
    {
      habits: [{ id: habitId(1), name: 'Read' }],
    },
  )
  const remove = async () => {
    await press(page, 'More for Morning')
    await press(page, 'Delete')
    await expect(page.getByText('Routine deleted. Its habits stay.')).toBeVisible()
    await expect(card(page, 'Morning')).toHaveCount(0)
  }
  await remove()
  await press(page, 'Undo')
  await expect(card(page, 'Morning')).toContainText('1 of 2')
  await remove()
  await goTo(page, 'Habits')
  await expect(page.getByRole('link', { name: /Read/ })).toBeVisible()
  await goTo(page, 'Settings')
  await openPage(page, 'Your data')
  const trash = page.getByRole('list', { name: 'Trash' })
  await expect(trash).toContainText('Routine · 30 days left')
  await trash.getByRole('button', { name: 'Restore Morning' }).click()
  await goTo(page, 'Routines')
  await expect(card(page, 'Morning')).toContainText('1 of 2')
  expect(await logs(page)).toEqual([])
})

test('search finds a routine by a step in it, and opens it', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Evening', steps: ['Lay out clothes'] }], {
    path: '/goals/tasks',
  })
  await page.getByRole('main').getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Search' }).fill('clothes')
  await page
    .getByRole('group', { name: 'Routines' })
    .getByRole('option', { name: /Evening/ })
    .click()
  await expect(step(page)).toHaveText('Lay out clothes')
})

test('says so when the routines can’t be read, and tries again', async ({ page, openRoutines }) => {
  await openRoutines(page, [{ name: 'Morning', steps: ['One'] }], { path: '/settings' })
  await page.evaluate(() => {
    // Every other error still fails the test.
    window.reportError = () => {}
    const { getAll } = IDBObjectStore.prototype
    IDBObjectStore.prototype.getAll = function (...query) {
      if (this.name === 'routine_steps') throw new DOMException('Broken', 'UnknownError')
      return getAll.apply(this, query)
    }
    addEventListener('mend', () => {
      IDBObjectStore.prototype.getAll = getAll
    })
  })
  await goTo(page, 'Routines')
  await expect(page.getByRole('alert')).toContainText('Your routines couldn’t open')
  await page.evaluate(() => dispatchEvent(new Event('mend')))
  await press(page, 'Try again')
  await expect(card(page, 'Morning')).toBeVisible()
})

test('a routine that starts on another day says when', async ({ page, openRoutines }) => {
  await openRoutines(page)
  await press(page, 'Evening')
  await form(page)
    .getByRole('button', { name: /^How often/ })
    .click()
  await form(page).getByRole('radio', { name: 'Chosen days' }).check()
  await form(page).getByRole('radio', { name: 'Weekends' }).check()
  await press(page, 'Add routine')
  await expect(page.getByText('Added. It starts on Saturday.')).toBeVisible()
  expect(daysAgo(-3)).toBe('2026-12-26')
})
