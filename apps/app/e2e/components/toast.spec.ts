import { expect, test } from './open'

const show = 'Show toast with undo'

test('a toast is announced without moving focus', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Show toast', exact: true })
  await opener.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Goal saved' })).toBeVisible()
  await expect(opener).toBeFocused()
})

test('F8 reaches Undo, and focus goes back afterwards', async ({ page }) => {
  const opener = page.getByRole('button', { name: show })
  await opener.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('F8')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Habit restored')).toBeVisible()
  await expect(opener).toBeFocused()
})

test('Escape puts it away', async ({ page }) => {
  await page.getByRole('button', { name: show }).click()
  await page.keyboard.press('F8')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Habit archived')).toHaveCount(0)
})

test('it leaves by itself, but waits while it has focus', async ({ page }) => {
  await page.clock.install()
  await page.getByRole('button', { name: show }).click()
  const message = page.getByText('Habit archived')
  await expect(message).toBeVisible()
  await page.keyboard.press('F8')
  await page.clock.runFor(30_000)
  await expect(message).toBeVisible()
  await page.keyboard.press('Shift+Tab')
  await page.clock.runFor(9_000)
  await expect(message).toBeVisible()
  await page.clock.runFor(2_000)
  await expect(message).toHaveCount(0)
})

test('Undo works above an open sheet, and the sheet stays open', async ({ page }) => {
  await page.getByRole('button', { name: show }).click()
  await page.getByRole('button', { name: 'Open sheet' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByText('Habit restored')).toBeVisible()
  await expect(page.getByRole('dialog')).toBeVisible()
})
