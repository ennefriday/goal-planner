import type { Page } from '@playwright/test'
import { expect, habitId, onToday, openForm, restart, test } from './open'

const part = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })

test('one tap adds what the habit says, also after a reload', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await openApp(page)
  const sheet = await openForm(page)
  await sheet.getByLabel('Name', { exact: true }).fill('Walk')
  await part(page, 'Goal amount').click()
  const step = sheet.getByRole('textbox', { name: 'One tap adds' })
  // Only a habit that counts has it.
  await expect(step).toHaveCount(0)
  await sheet.getByRole('textbox', { name: 'How much a day' }).fill('1')
  await sheet.getByLabel('Unit').fill('km')
  await expect(step).toHaveValue('1')
  await step.fill('0')
  await sheet.getByRole('button', { name: 'Add habit' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('Enter a number above 0')
  await expect(step).toBeFocused()
  await step.fill('0,1')
  await sheet.getByRole('button', { name: 'Add habit' }).click()

  const tile = onToday(page, 'Walk')
  await tile.click()
  await tile.click()
  await tile.click()
  await expect(tile).toContainText('0.3 of 1 km')
  await expect(page.getByRole('status').filter({ hasText: 'Walk' })).toHaveText('Walk, 0.3 of 1 km')
  // Saved and sent, so reloading can't cut the last tap short.
  const sent = () =>
    [...server.data.account(me.id).rows.values()].find(({ table }) => table === 'habit_logs')?.row
      .amount
  await expect.poll(sent).toBe(0.3)
  await restart(page)
  await expect(tile).toContainText('0.3 of 1 km')
  await tile.click()
  await expect(tile).toContainText('0.4 of 1 km')
})

test('the amount sheet and an edit use it too', async ({ page, openApp }) => {
  const water = { id: habitId(1), name: 'Water', target: 2000, unit: 'ml', step: 250 }
  await openApp(page, [water])
  const tile = onToday(page, 'Water')
  await tile.click()
  await expect(tile).toContainText('250 of 2,000 ml')
  await tile.click({ button: 'right' })
  const amount = page.getByRole('dialog', { name: 'Water' })
  await amount.getByRole('button', { name: /^250 more/ }).click()
  await expect(amount.getByRole('textbox')).toHaveValue('500')
  await amount.getByRole('button', { name: /^250 less/ }).click()
  await expect(amount.getByRole('textbox')).toHaveValue('250')

  await page.goto(`/habits/${water.id}`)
  await page.getByRole('button', { name: 'Edit' }).filter({ visible: true }).click()
  await part(page, 'Goal amount').click()
  const step = page.getByRole('textbox', { name: 'One tap adds' })
  await expect(step).toHaveValue('250')
  await step.fill('')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Edit' }).filter({ visible: true }).click()
  await part(page, 'Goal amount').click()
  await expect(step).toHaveValue('1')
  await page.goto('/')
  await tile.click()
  await expect(tile).toContainText('251 of 2,000 ml')
})
