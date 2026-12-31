// biome-ignore-all lint: a tool, not a test. Today, for the films:
//   FILM=<folder> npx playwright test e2e/film --project=phone --project=desktop
import { hold, onPhone, ready, shoot, test } from './shoot'

onPhone()

const habit = (page: any, name: string) =>
  page.getByRole('main').getByRole('button', { name: new RegExp(`^${name}`) })

for (let done = 0; done <= 7; done++)
  test(`today-${done}`, async ({ page, film }) => {
    await film({ life: { done } })
    await shoot(page, `today-${done}`)
  })

test('today-rows', async ({ page, film }) => {
  await film({ life: { done: 3 }, kept: { 'goalwren.today.view': 'rows' } })
  await shoot(page, 'today-rows')
})

test('today-all-done', async ({ page, film }) => {
  await film({ life: { done: 7, all: true } })
  await shoot(page, 'today-all-done')
})

test('today-yesterday', async ({ page, film }) => {
  await film({ life: { done: 3 } })
  await page.getByRole('button', { name: 'Day before' }).click()
  await ready(page)
  await page.waitForTimeout(800)
  await shoot(page, 'today-yesterday')
})

for (const water of [0, 3, 8])
  test(`today-amount-${water}`, async ({ page, film }) => {
    await film({ life: { done: 4, water } })
    await shoot(page, `today-amount-${water}`)
  })

test('today-amount-sheet', async ({ page, film }) => {
  await film({ life: { done: 4, water: 3 } })
  await hold(page, habit(page, 'Drink water'))
  const sheet = page.getByRole('dialog')
  await sheet.waitFor()
  const field = sheet.getByRole('textbox').or(sheet.getByRole('spinbutton')).first()
  await field.fill('5')
  await shoot(page, 'today-amount-sheet', { at: { field } })
})

test('today-long', async ({ page, film }) => {
  await film({ life: { done: 3 } })
  await shoot(page, 'today-long', { long: true })
})
