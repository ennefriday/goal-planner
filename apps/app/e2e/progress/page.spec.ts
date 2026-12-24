import { expect, test } from '../signed-in'

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime('2026-12-24T09:00:00Z')
})

test('one switch and two arrows choose the time, and the address keeps it', async ({ page }) => {
  await page.goto('/progress')
  const at = page.getByRole('status').filter({ hasText: /\d|week|ember/ })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(at).toHaveText('This week')
  await expect(button('Later')).toHaveAttribute('aria-disabled', 'true')
  await button('Earlier').click()
  await expect(at).toHaveText(/14.*20/)
  await page.reload()
  await expect(at).toHaveText(/14.*20/)
  await page.getByRole('radio', { name: 'Month' }).check()
  await expect(at).toHaveText('December')
  await button('Earlier').click()
  await expect(at).toHaveText('November')
  await page.getByRole('radio', { name: 'Year' }).check()
  await expect(at).toHaveText('2026')
  await button('Earlier').click()
  await expect(at).toHaveText('2025')
  await button('Later').click()
  await expect(at).toHaveText('2026')
  await expect(button('Later')).toHaveAttribute('aria-disabled', 'true')
})

test('an address that makes no sense shows this week', async ({ page }) => {
  await page.goto('/progress?unit=decade&on=2026-99-99')
  await expect(page.getByText('This week')).toBeVisible()
  await page.goto('/progress?unit=week&on=2030-01-01')
  await expect(page.getByText('This week')).toBeVisible()
})

test('the same goes for the day on Today', async ({ page }) => {
  for (const day of ['tomorrow', '2026-02-30', '']) {
    await page.goto(`/?day=${day}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  }
  await page.goto('/?day=2026-12-23')
  await expect(page.getByRole('heading', { level: 1, name: 'Yesterday' })).toBeVisible()
})
