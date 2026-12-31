// biome-ignore-all lint: a tool, not a test. The morning and the evening check-in, for the films.
import { fixedId } from '../../../../packages/data/src/ids'
import { onPhone, ready, shoot, TODAY, test } from './shoot'

onPhone()

const card = (page: any) => page.getByRole('region', { name: 'Check-in' })

test('morning, and the starred tasks', async ({ page, film }) => {
  await film({ time: '07:30', life: { done: 1 }, kept: { 'goalwren.today.view': 'rows' } })
  await shoot(page, 'morning-card', { at: { 'card:Check-in': card(page) } })
  await card(page)
    .getByRole('button', { name: /^What matters today\?/ })
    .click()
  const sheet = page.getByRole('dialog', { name: 'What matters today?' })
  await sheet.waitFor()
  await ready(page)
  await shoot(page, 'morning-open')
  const choices = sheet.getByRole('list', { name: 'Tasks to choose from' })
  for (const name of ['Buy running shoes', 'Renew my library card'])
    await choices
      .getByRole('listitem')
      .filter({ hasText: name })
      .locator('input, button, [role="checkbox"]')
      .first()
      .click()
  await page.waitForTimeout(700)
  await shoot(page, 'morning-chosen')
  await sheet.getByRole('button', { name: 'Done', exact: true }).click()
  await sheet.waitFor({ state: 'detached' })
  await page.waitForTimeout(1500)
  await ready(page)
  await shoot(page, 'today-starred', { long: true, at: { 'card:Check-in': card(page) } })
})

test('evening', async ({ page, film }) => {
  await film({ time: '20:45', life: { done: 7 } })
  await shoot(page, 'evening-card', { at: { 'card:Check-in': card(page) } })
  await card(page).getByRole('radio', { name: 'good', exact: false }).first().check({ force: true })
  // Each line opens on a tap.
  for (const [name, words] of [
    ['One win', 'Ran even though I did not feel like it'],
    ['One thing to do better tomorrow', 'Lay out my running clothes tonight'],
  ] as const) {
    const field = card(page).getByRole('textbox', { name })
    if (!(await field.isVisible().catch(() => false)))
      await card(page)
        .getByRole('button', { name: new RegExp(name) })
        .click()
    await field.fill(words)
    await field.blur()
  }
  await page.waitForTimeout(1500)
  await ready(page)
  await shoot(page, 'evening-face', { long: true, at: { 'card:Check-in': card(page) } })
  await page.setViewportSize({ width: 390, height: 844 })
  await card(page).getByRole('button', { name: 'Done', exact: true }).click()
  await page.waitForTimeout(1500)
  await page.evaluate(() => scrollTo(0, 0))
  await ready(page)
  await shoot(page, 'evening-done', { at: { 'card:Check-in': card(page) } })
})

test('next-morning', async ({ page, film, server, me }) => {
  await film({
    day: '2026-12-24',
    time: '07:30',
    also: () => {
      const at = `${TODAY}T19:45:00Z`
      server.save(
        me,
        'check_ins',
        {
          day: TODAY,
          mood: 4,
          win: 'Ran even though I did not feel like it',
          improve: 'Lay out my running clothes tonight',
          evening_at: at,
        },
        fixedId('check_ins', me.id, TODAY),
        at,
      )
    },
  })
  await shoot(page, 'next-morning', { at: { 'card:Check-in': card(page) } })
})
