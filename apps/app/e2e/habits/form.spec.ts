import type { Page } from '@playwright/test'
import { onAndroid } from '../phone'
import { expect, habitId, onToday, openForm, test } from './open'

const part = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })
const choose = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('radio', { name, exact: true }).check()
const untick = async (page: Page, days: string[]) => {
  for (const day of days) await page.getByRole('checkbox', { name: day }).uncheck()
}
const save = (page: Page, name = 'Add habit') =>
  page.getByRole('dialog').getByRole('button', { name }).click()

const KINDS: { name: string; words: string; pick?: (page: Page) => Promise<void> }[] = [
  { name: 'Daily', words: 'Every day' },
  {
    name: 'Some days',
    words: 'Every Mon, Wed and Fri',
    pick: async (page) => {
      await choose(page, 'Chosen days')
      await untick(page, ['Tue', 'Thu'])
    },
  },
  {
    name: 'Weekend',
    words: 'Every Sat and Sun',
    pick: async (page) => {
      await choose(page, 'Chosen days')
      await choose(page, 'Weekends')
    },
  },
  {
    name: 'Weekly',
    words: '4 times a week',
    pick: async (page) => {
      await choose(page, 'Times a week')
      await page.getByRole('button', { name: 'One more: Times a week' }).click()
    },
  },
  {
    name: 'Monthly',
    words: 'Twice a month',
    pick: async (page) => {
      await choose(page, 'Times a month')
      await page.getByRole('textbox', { name: 'Times a month' }).fill('2')
    },
  },
  {
    name: 'Now and then',
    words: 'Every 10 days',
    pick: async (page) => {
      await choose(page, 'Every few days')
      await page.getByRole('textbox', { name: 'Days between' }).fill('10')
    },
  },
]

test('every kind of schedule can be made, and reads back right', async ({ page, openApp }) => {
  await openApp(page, [], '/habits')
  const list = page.getByRole('list', { name: 'Your habits' })
  for (const { name, words, pick } of KINDS) {
    const sheet = await openForm(page)
    await sheet.getByLabel('Name').fill(name)
    if (pick) {
      await part(page, 'How often').click()
      await pick(page)
    }
    await expect(part(page, 'How often')).toContainText(words)
    await save(page)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(list.getByRole('link', { name })).toContainText(words)
  }
})

test('a habit that starts later says when', async ({ page, openApp }) => {
  await openApp(page)
  const sheet = await openForm(page)
  await sheet.getByLabel('Name').fill('Clean')
  await part(page, 'How often').click()
  await choose(page, 'Chosen days')
  await choose(page, 'Weekends')
  await save(page)
  await expect(page.getByText('Added. It starts on Saturday.')).toBeVisible()
  await expect(page.getByText('Nothing planned today.')).toBeVisible()
})

test('several times, an amount and a new life area', async ({ page, openApp }) => {
  await openApp(page)
  const sheet = await openForm(page)
  await sheet.getByLabel('Name', { exact: true }).fill('Drink water')
  await part(page, 'Time').click()
  await sheet.getByRole('button', { name: 'Add a time' }).click()
  await sheet.getByLabel('Time', { exact: true }).fill('06:30')
  await sheet.getByRole('button', { name: 'Another time' }).click()
  await sheet.getByLabel('Time 2', { exact: true }).fill('19:45')
  await part(page, 'Goal amount').click()
  await sheet.getByRole('textbox', { name: 'How much a day' }).fill('8')
  await sheet.getByLabel('Unit').fill('glasses')
  await part(page, 'Life area').click()
  await choose(page, 'New area')
  await save(page)
  await expect(sheet.getByRole('alert')).toHaveText('Give it a name')
  await sheet.getByLabel('Area name').fill('Body')
  await sheet.getByRole('radio', { name: 'Career' }).check()
  await save(page)
  const tile = onToday(page, 'Drink water')
  await expect(tile).toContainText('6:30 +1')
  await expect(tile).toContainText('0 of 8 glasses')
  await expect(tile).toHaveAttribute('data-area', 'career')
  await tile.click({ button: 'right' })
  await page.getByRole('link', { name: 'Open habit' }).click()
  await expect(
    page
      .getByText(/8 glasses · Every day at 0?6:30 and 19:45/)
      .filter({ visible: true })
      .last(),
  ).toBeVisible()
  await expect(page.getByText('Body').filter({ visible: true }).last()).toBeVisible()
})

test('mistakes are explained by the field, and its part opens', async ({ page, openApp }) => {
  await openApp(page)
  const sheet = await openForm(page)
  const alert = sheet.getByRole('alert')
  await save(page)
  await expect(alert).toHaveText('Give it a name')
  await expect(sheet.getByLabel('Name')).toBeFocused()
  await sheet.getByLabel('Name').fill('Read')
  await expect(alert).toHaveCount(0)

  await part(page, 'How often').click()
  await choose(page, 'Times a week')
  const times = sheet.getByRole('textbox', { name: 'Times a week' })
  await times.fill('9')
  await part(page, 'How often').click()
  await save(page)
  await expect(alert).toHaveText('Choose a whole number from 1 to 7')
  await expect(times).toBeFocused()

  await choose(page, 'Chosen days')
  await untick(page, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])
  await expect(part(page, 'How often')).toContainText('Not chosen yet')
  await save(page)
  await expect(alert).toHaveText('Choose at least one day')
  await choose(page, 'Every day')

  await part(page, 'Goal amount').click()
  await sheet.getByLabel('Unit').fill('pages')
  await save(page)
  await expect(alert).toHaveText('Enter a number')
  await sheet.getByRole('textbox', { name: 'How much a day' }).fill('5')

  await part(page, 'Time').click()
  await sheet.getByRole('button', { name: 'Add a time' }).click()
  await sheet.getByRole('button', { name: 'Another time' }).click()
  await sheet.getByLabel('Time 2', { exact: true }).fill('08:00')
  await save(page)
  await expect(alert).toHaveText('Choose each time once')
  await sheet.getByRole('button', { name: 'Remove time 2' }).click()
  await save(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('closing asks first when something was typed', async ({ page, openApp }) => {
  await openApp(page)
  let sheet = await openForm(page)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  sheet = await openForm(page)
  await sheet.getByLabel('Name').fill('Read')
  await page.keyboard.press('Escape')
  const question = page.getByRole('alertdialog', { name: 'Leave this habit?' })
  await question.getByRole('button', { name: 'Keep editing' }).click()
  await expect(question).toHaveCount(0)
  await expect(sheet.getByLabel('Name')).toHaveValue('Read')
  // The phone's back button asks the same.
  await page.goBack()
  await question.getByRole('button', { name: 'Discard habit' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('Start with one small habit.')).toBeVisible()
  await expect((await openForm(page)).getByLabel('Name')).toHaveValue('')
})

test('an edited schedule starts today, or tomorrow once today is ticked', async ({
  page,
  openApp,
}) => {
  await openApp(
    page,
    [
      { id: habitId(1), name: 'Read', age: 10, done: [1, 2] },
      { id: habitId(2), name: 'Run', age: 10, done: [0, 1] },
    ],
    `/habits/${habitId(1)}`,
  )
  const edit = async () => {
    await page.getByRole('button', { name: 'Edit' }).filter({ visible: true }).click()
    await expect(part(page, 'Goal amount')).toHaveCount(0)
    await part(page, 'How often').click()
    await choose(page, 'Times a week')
  }
  await edit()
  await expect(page.getByText('The change starts today.')).toBeVisible()
  await save(page, 'Save changes')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText('3 times a week').filter({ visible: true }).last()).toBeVisible()

  await page.goto(`/habits/${habitId(2)}`)
  await edit()
  await expect(page.getByText('so the change starts tomorrow.')).toBeVisible()
  await save(page, 'Save changes')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.clock.setFixedTime('2026-12-24T09:00:00')
  await page.goto('/')
  await expect(onToday(page, 'Run')).toContainText('of 3 this week')
})

test('on a phone, the first habit with a time asks to allow reminders, once', async ({
  page,
  openApp,
  isMobile,
}) => {
  test.skip(!isMobile, 'phones only')
  await onAndroid(page, { display: 'prompt' })
  await openApp(page)
  const asked = () =>
    page.evaluate(() => window.phone.calls.filter((call) => call === 'requestPermissions').length)
  const add = async (name: string, timed: boolean) => {
    const sheet = await openForm(page)
    await sheet.getByLabel('Name').fill(name)
    if (timed) {
      await part(page, 'Time').click()
      await sheet.getByRole('button', { name: 'Add a time' }).click()
    }
    await save(page)
    await expect(onToday(page, name)).toBeVisible()
  }
  await add('Read', false)
  expect(await asked()).toBe(0)
  await add('Pray', true)
  await expect.poll(asked).toBe(1)
  await add('Run', true)
  expect(await asked()).toBe(1)
})
