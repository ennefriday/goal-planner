import { expect, habitId, restart, test } from './open'

const three = ['Read', 'Run', 'Pray'].map((name, n) => ({ id: habitId(n + 1), name, age: 9 }))

test('starts empty with one button', async ({ page, openApp }) => {
  await openApp(page, [], '/habits')
  await expect(page.getByText('Start with one small habit.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add a habit' })).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
})

test('shows the last seven days and the streak', async ({ page, openApp }) => {
  await openApp(page, [{ id: habitId(1), name: 'Read', age: 9, done: [0, 1, 3] }], '/habits')
  const line = page.getByRole('list', { name: 'Your habits' }).getByRole('link')
  await expect(line).toContainText('Last seven days: 3 done, 4 missed.')
  await expect(line).toContainText('2 day streak')
  await line.click()
  await expect(page).toHaveURL(`/habits/${habitId(1)}`)
})

test('an open habit sits beside the list, or replaces it on a phone', async ({
  page,
  openApp,
  isMobile,
}) => {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 800 })
  await openApp(page, three, `/habits/${habitId(2)}`)
  await expect(page.getByRole('heading', { name: 'Run' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Your habits' })).toBeVisible({ visible: !isMobile })
})

test('keeps the order the user chooses, on Today as well', async ({ page, openApp }) => {
  await openApp(page, three, '/habits')
  await page.getByRole('button', { name: 'Change the order' }).click()
  await page.getByRole('button', { name: 'Move Pray up' }).click()
  const lines = page.getByRole('list', { name: 'Your habits' }).getByRole('listitem')
  await expect(lines).toContainText(['Read', 'Pray', 'Run'])
  await page.getByRole('button', { name: 'Move Read down' }).click()
  await expect(lines).toContainText(['Pray', 'Read', 'Run'])
  await expect(page.getByRole('button', { name: 'Move Pray up' })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await restart(page)
  await expect(lines).toContainText(['Pray', 'Read', 'Run'])
  await page.goto('/')
  const today = page.getByRole('list', { name: 'Today' }).getByRole('listitem')
  await expect(today).toContainText(['Pray', 'Read', 'Run'])
})
