import type { Page } from '@playwright/test'
import { expect, group, openTask, part, restart, row, test, tick } from './open'

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Task', exact: true })
const newSheet = (page: Page) => page.getByRole('dialog', { name: 'Add a task' })
const close = (page: Page) =>
  page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
const addItem = (page: Page) => page.getByRole('textbox', { name: 'Add a checklist item' })
const items = (page: Page) =>
  group(page, 'Checklist')
    .getByRole('checkbox')
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute('aria-label')))

async function openNew(page: Page) {
  await page.getByRole('button', { name: 'Add task' }).filter({ visible: true }).click()
  await expect(newSheet(page)).toBeVisible()
}

test('a new task takes a name and nothing else', async ({ page, openTasks }) => {
  await openTasks(page)
  await openNew(page)
  await expect(newSheet(page).getByLabel('Name')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(newSheet(page).getByRole('alert')).toHaveText('Give it a name')
  await page.keyboard.type('Buy shoes')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(group(page, 'No date')).toContainText('Buy shoes')
})

test('a new task can have everything at once', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Train', goal: 'Run far', area: 'health' }])
  await openNew(page)
  await newSheet(page).getByLabel('Name').fill('Buy shoes')
  await addItem(page).click()
  for (const name of ['Measure', 'Compare']) {
    await page.keyboard.type(name)
    await page.keyboard.press('Enter')
  }
  // Typed and not added: it still counts.
  await page.keyboard.type('Pay')
  await part(page, 'Date').click()
  await page.getByRole('radio', { name: 'Tomorrow' }).check()
  await page.getByLabel('Time', { exact: true }).fill('15:00')
  await expect(part(page, 'Date')).toContainText('Tomorrow, 15:00')
  await part(page, 'Priority').click()
  await page.getByRole('radio', { name: 'High' }).check()
  await part(page, 'Belongs to').click()
  await page.getByRole('radio', { name: 'Run far' }).check()
  await expect(part(page, 'Belongs to')).toContainText('Run far')
  await part(page, 'Notes').click()
  await page.getByRole('textbox', { name: 'Notes' }).fill('Size 42')
  await newSheet(page).getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await restart(page)
  await expect(row(page, 'Buy shoes')).toHaveText(/Run far.*Tomorrow, 15:00.*0 of 3.*High/)
  await openTask(page, 'Buy shoes')
  expect(await items(page)).toEqual(['Measure', 'Compare', 'Pay'])
  await expect(part(page, 'Notes')).toContainText('Size 42')
})

test('leaving a half-typed task asks first', async ({ page, openTasks }) => {
  await openTasks(page)
  await openNew(page)
  await newSheet(page).getByLabel('Name').fill('Half')
  await page.goBack()
  const ask = page.getByRole('alertdialog', { name: 'Leave this task?' })
  await ask.getByRole('button', { name: 'Keep editing' }).click()
  await expect(newSheet(page).getByLabel('Name')).toHaveValue('Half')
  await expect(ask).toHaveCount(0)
  await page.keyboard.press('Escape')
  await ask.getByRole('button', { name: 'Discard task' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('changes to a task save themselves', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Shoes', due: 0, time: '09:00' }])
  await openTask(page, 'Shoes')
  await sheet(page).getByLabel('Name').fill('Running shoes')
  await part(page, 'Notes').click()
  await page.getByRole('textbox', { name: 'Notes' }).fill('Size 42\nBlue')
  // Back, right after the last key.
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row(page, 'Running shoes')).toBeVisible()
  await openTask(page, 'Running shoes')
  await expect(part(page, 'Notes')).toContainText('Size 42')
  await part(page, 'Notes').click()
  await expect(page.getByRole('textbox', { name: 'Notes' })).toHaveValue('Size 42\nBlue')
})

test('typed text is saved when the app goes to the background', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Shoes' }])
  await openTask(page, 'Shoes')
  await sheet(page).getByLabel('Name').fill('Running shoes')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForTimeout(100)
  await restart(page)
  await expect(row(page, 'Running shoes')).toBeVisible()
})

test('an empty name goes back to the old one', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Shoes' }])
  await openTask(page, 'Shoes')
  const name = sheet(page).getByLabel('Name')
  await name.fill('')
  await name.blur()
  await expect(name).toHaveValue('Shoes')
})

test('dates and times', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Shoes', due: 0, time: '09:00' }])
  await openTask(page, 'Shoes')
  await part(page, 'Date').click()
  const date = page.getByLabel('Date', { exact: true })
  const time = page.getByLabel('Time', { exact: true })
  await expect(time).toHaveValue('09:00')
  await page.getByRole('radio', { name: 'Next week' }).check()
  await expect(date).toHaveValue('2026-12-28')
  await page.getByRole('button', { name: 'Remove the time' }).click()
  await expect(time).toHaveValue('')
  await time.fill('16:45')
  await expect(part(page, 'Date')).toContainText('Monday, 16:45')
  await date.fill('2027-02-10')
  await expect(part(page, 'Date')).toContainText(/Wed,? 10 Feb, 16:45/)
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  await page.getByRole('radio', { name: 'No date' }).check()
  await expect(time).toHaveCount(0)
  await close(page)
  await expect(group(page, 'No date')).toContainText('Shoes')
  await openTask(page, 'Shoes')
  await part(page, 'Date').click()
  await page.getByRole('radio', { name: 'Today' }).check()
  await expect(page.getByLabel('Time', { exact: true })).toHaveValue('')
})

test('a date typed key by key is not saved half', async ({ page, openTasks, isMobile }) => {
  test.skip(isMobile, 'phones open a calendar instead')
  await openTasks(page, [{ title: 'Shoes', due: 0 }])
  await openTask(page, 'Shoes')
  await part(page, 'Date').click()
  const date = page.getByLabel('Date', { exact: true })
  await date.focus()
  await page.keyboard.type('05')
  await page.keyboard.press('Backspace')
  await expect(part(page, 'Date')).not.toContainText('No date')
  await date.blur()
  await expect(date).not.toHaveValue('')
})

test('the checklist: add, tick, rename, remove with Undo, then finish the task', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, [{ title: 'Pack', due: 0 }])
  await openTask(page, 'Pack')
  await addItem(page).click()
  for (const name of ['Socks', 'Pasport', 'Charger']) {
    await page.keyboard.type(name)
    await page.keyboard.press('Enter')
    await expect(tick(page, name)).toBeVisible()
    await expect(addItem(page)).toBeFocused()
  }
  await expect(group(page, 'Checklist').getByRole('listitem')).toHaveCount(3)
  await page.getByRole('textbox', { name: 'Rename Pasport' }).fill('Passport')
  await page.keyboard.press('Enter')
  await expect(tick(page, 'Passport')).toBeVisible()

  await page.getByRole('button', { name: 'Remove Socks' }).click()
  await expect(tick(page, 'Socks')).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(tick(page, 'Socks')).toBeVisible()

  for (const name of ['Socks', 'Passport']) await tick(page, name).check()
  await expect(sheet(page).getByText('2 of 3')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Finish the task' })).toHaveCount(0)
  await tick(page, 'Charger').check()
  await page.getByRole('button', { name: 'Finish the task' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(tick(page, 'Pack')).toBeChecked()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(tick(page, 'Pack')).not.toBeChecked()
  await expect(row(page, 'Pack')).toContainText('3 of 3')
})

test('an item is removed with Backspace once it is empty', async ({ page, openTasks }) => {
  await openTasks(page, [{ title: 'Pack', checklist: [{ title: 'Socks' }, { title: 'Hat' }] }])
  await openTask(page, 'Pack')
  await page.getByRole('textbox', { name: 'Rename Socks' }).fill('')
  await page.keyboard.press('Backspace')
  await expect(tick(page, 'Socks')).toHaveCount(0)
  await expect(tick(page, 'Hat')).toBeVisible()
})

test('ticking in the sheet, cancelling and deleting, each with a way back', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, [{ title: 'Shoes', due: 0 }])
  const undo = page.getByRole('button', { name: 'Undo' })
  await openTask(page, 'Shoes')
  await sheet(page).getByRole('checkbox', { name: 'Shoes' }).check()
  await expect(sheet(page).getByRole('button', { name: 'Cancel task' })).toHaveCount(0)
  await sheet(page).getByRole('checkbox', { name: 'Shoes' }).uncheck()

  await sheet(page).getByRole('button', { name: 'Cancel task' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Task cancelled')).toBeVisible()
  await undo.click()
  await expect(row(page, 'Shoes')).toBeVisible()

  await openTask(page, 'Shoes')
  await sheet(page).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Task deleted')).toBeVisible()
  await expect(row(page, 'Shoes')).toHaveCount(0)
  await undo.click()
  await expect(group(page, 'Today')).toContainText('Shoes')
  await restart(page)
  await expect(group(page, 'Today')).toContainText('Shoes')
})
