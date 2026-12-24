import type { Page } from '@playwright/test'
import { expect, habitId, onToday, openForm, restart, test } from './open'

const part = (page: Page, name: string) =>
  page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) })
const goalId = habitId(90)

test('a habit can be linked to a goal, and unlinked again', async ({
  page,
  openApp,
  server,
  me,
}) => {
  const area = server.save(me, 'categories', { name: 'Body', icon: 'shapes', color: 'health' })
  server.save(me, 'goals', { title: 'Run 10 km', category_id: area }, goalId)
  await openApp(page)
  const sheet = await openForm(page)
  await sheet.getByLabel('Name', { exact: true }).fill('Stretch')
  await expect(part(page, 'Belongs to')).toContainText('Link to a goal?')
  await expect(sheet.getByRole('radio', { name: 'Run 10 km' })).toBeHidden()
  await part(page, 'Belongs to').click()
  await sheet.getByRole('radio', { name: 'Run 10 km' }).check()
  await expect(part(page, 'Belongs to')).toContainText('Run 10 km')
  await expect(sheet.getByText('Life area: Body, from the goal.')).toBeVisible()
  await expect(part(page, 'Life area')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Add habit' }).click()

  const tile = onToday(page, 'Stretch')
  await expect(tile).toHaveAttribute('data-area', 'health')
  await tile.click({ button: 'right' })
  const link = page.getByRole('link', { name: 'Run 10 km' })
  await expect(link).toHaveAttribute('href', `/goals/${goalId}`)
  await restart(page)
  await expect(link).toBeVisible()

  await page.getByRole('button', { name: 'Edit' }).filter({ visible: true }).click()
  await expect(part(page, 'Belongs to')).toContainText('Run 10 km')
  await part(page, 'Belongs to').click()
  await page.getByRole('dialog').getByRole('radio', { name: 'Nothing' }).check()
  await expect(part(page, 'Life area')).toBeVisible()
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(link).toHaveCount(0)
})
