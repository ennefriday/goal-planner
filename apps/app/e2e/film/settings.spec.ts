// biome-ignore-all lint: a tool, not a test. Settings, the dark theme and the trash, for the films.
import { goals } from './life'
import { onPhone, ready, shoot, test } from './shoot'

onPhone()

const PAGES: [name: string, path: string][] = [
  ['settings', '/settings'],
  ['settings-look', '/settings/look'],
  ['settings-day', '/settings/day'],
  ['settings-areas', '/settings/areas'],
  ['settings-data', '/settings/data'],
  ['settings-account', '/settings/account'],
  ['settings-about', '/settings/about'],
]
for (const [name, path] of PAGES)
  test(name, async ({ page, film }) => {
    await film({ path })
    await page.waitForTimeout(1200)
    await shoot(page, name, { long: true })
  })

test('trash', async ({ page, film }) => {
  await film({ path: '/settings/data' })
  const trash = page.getByRole('region', { name: 'Trash' })
  await trash.getByRole('list', { name: 'Trash' }).waitFor()
  await trash.evaluate((element) => scrollTo(0, element.getBoundingClientRect().top + scrollY - 40))
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await ready(page)
  await shoot(page, 'trash', { at: { 'section:Trash': trash } })
})

test('delete-account', async ({ page, film }) => {
  await film({ path: '/settings/account' })
  await page.getByRole('button', { name: /^Delete (my )?account/ }).click()
  await page.getByRole('dialog', { name: 'Delete your account?' }).waitFor()
  await page.waitForTimeout(900)
  await ready(page)
  await shoot(page, 'delete-account')
})

test('today-3-dark', async ({ page, film }) => {
  await film({ life: { done: 3 }, dark: true })
  await shoot(page, 'today-3-dark')
})

test('goal-page-dark', async ({ page, film }) => {
  await film({ path: `/goals/${goals.run}`, dark: true })
  await shoot(page, 'goal-page-dark')
})
