// biome-ignore-all lint: a tool, not a test. Routines, for the films.
import { routineId } from './life'
import { onPhone, ready, settled, shoot, test } from './shoot'

onPhone()

const button = (page: any, name: string | RegExp) =>
  page
    .getByRole('button', { name, exact: typeof name === 'string' })
    .filter({ visible: true })
    .first()

test('routines', async ({ page, film }) => {
  await film({ path: '/routines', life: { done: 2 } })
  await shoot(page, 'routines')
})

test('routine-new', async ({ page, film }) => {
  await film({ path: '/routines' })
  await button(page, /^Add( a)? routine$/).click()
  const sheet = page.getByRole('dialog', { name: 'Add a routine' })
  await sheet.waitFor()
  await ready(page)
  await shoot(page, 'routine-new')
  await sheet.getByRole('button', { name: 'Evening', exact: true }).click()
  await page.waitForTimeout(700)
  await shoot(page, 'routine-new-steps', { long: true })
})

test('routine-edit', async ({ page, film }) => {
  await film({ path: '/routines' })
  await button(page, 'More for Morning').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('dialog', { name: 'Edit routine' }).waitFor()
  await page.waitForTimeout(700)
  await shoot(page, 'routine-edit', { long: true })
})

test('routine-run', async ({ page, film }) => {
  await film({ path: `/routines/${routineId}`, time: '06:05' })
  for (const name of ['routine-run-1', 'routine-run-2', 'routine-run-3', 'routine-run-last']) {
    await page.getByRole('heading', { level: 2 }).first().waitFor()
    await page.waitForTimeout(900)
    await settled(page)
    await shoot(page, name, {
      at: { 'button:Done': button(page, /^Done/), 'button:Skip': button(page, 'Skip') },
    })
    await button(page, /^Done/).click()
    await page.waitForTimeout(1200)
    await ready(page)
  }
  await page.waitForTimeout(3500)
  await settled(page)
  await shoot(page, 'routine-run-done')
})

test('today-routine', async ({ page, film }) => {
  await film({ life: { done: 2 }, kept: { 'goalwren.today.view': 'rows' } })
  await shoot(page, 'today-routine')
})
