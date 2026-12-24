import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { habitId } from '../habits/open'
import { checkIn, choose, expect, face, line, plantCheckIn, settled, test, timeIs } from './open'

const LONG = 'Update the shop page and answer every single customer message'
const TASKS = [
  { title: 'Late one', due: -2, goal: 'Run a marathon', area: 'health' },
  { title: LONG, due: 0, time: '15:00' },
  ...Array.from({ length: 8 }, (_, n) => ({ title: `Another day ${n}` })),
]

async function problems(page: Page) {
  // Colours are measured once nothing is fading any more.
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}
const tooWide = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({
    page,
    openApp,
    openTasks,
    server,
    me,
  }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    // Tall enough for all of it, because what is half scrolled away can't be measured.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1800 })
    plantCheckIn({ server, me }, { day: 1, mood: 3, improve: 'Start earlier' })
    await openApp(page, [{ id: habitId(1), name: 'Read' }])
    await openTasks(page, TASKS, '/')
    expect(await problems(page)).toEqual([])
    const sheet = await choose(page)
    for (const name of [/^Late one/, /^Update/, /day 1$/, /day 2$/]) {
      await sheet.getByRole('checkbox', { name }).click()
    }
    expect(await problems(page)).toEqual([])
    await sheet.getByRole('button', { name: 'Done' }).click()
    await expect(sheet).toBeHidden()
    expect(await problems(page)).toEqual([])
    await timeIs(page, '19:00')
    await expect(face(page, 'good')).toBeVisible()
    expect(await problems(page)).toEqual([])
    await face(page, 'good').click()
    await checkIn(page).getByRole('textbox', { name: 'One win' }).fill('A calm day')
    expect(await problems(page)).toEqual([])
    await checkIn(page).getByRole('button', { name: 'Done' }).click()
    await expect(line(page)).toBeVisible()
    expect(await problems(page)).toEqual([])
  })
}

test('nothing is cut off on a small phone or with text twice as large', async ({
  page,
  openTasks,
  server,
  me,
}) => {
  test.slow()
  plantCheckIn({ server, me }, { day: 1, mood: 3, improve: `${LONG}${'n'.repeat(60)}` })
  await openTasks(page, TASKS, '/')
  for (const [width, size] of [
    [320, '200%'],
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    await page.setViewportSize({ width, height: 700 })
    await timeIs(page, '09:00')
    await page.addStyleTag({ content: `html { font-size: ${size} !important }` })
    expect(await tooWide(page), `morning at ${width}`).toBe(0)
    const close = page.getByRole('button', { name: 'Put away for this morning' })
    // The first time, before it is answered.
    if (size === '200%' && width === 320) {
      const words = await page.getByText('What matters today?').evaluate((node) => {
        const all = document.createRange()
        all.selectNodeContents(node)
        const { top, right } = all.getBoundingClientRect()
        return { top, right }
      })
      const { x = 0, y = 0, height = 0 } = (await close.locator('svg').boundingBox()) ?? {}
      expect(words.right <= x || words.top >= y + height, 'the close button covers words').toBe(
        true,
      )
    }
    const sheet = await choose(page)
    expect(await sheet.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
    const box = sheet.getByRole('checkbox', { name: /^Update/ })
    if (!(await box.isChecked())) await box.click()
    await sheet.getByRole('button', { name: 'Done' }).click()
    await expect(sheet).toBeHidden()
    await settled(page)
    expect(await tooWide(page), `chosen at ${width}`).toBe(0)
  }
  for (const [width, size] of [
    [390, '200%'],
    [320, '100%'],
  ] as const) {
    await page.setViewportSize({ width, height: 700 })
    await timeIs(page, '19:00')
    await page.addStyleTag({ content: `html { font-size: ${size} !important }` })
    if (await line(page).isVisible()) await line(page).click()
    else await face(page, 'great').click()
    await expect(checkIn(page).getByRole('textbox', { name: 'One win' })).toBeVisible()
    expect(await tooWide(page), `evening at ${width}`).toBe(0)
    const cut = await checkIn(page)
      .getByRole('radio')
      .evaluateAll((radios) => {
        const labels = radios.map((radio) => radio.parentElement as HTMLElement)
        return labels.filter((label) => label.scrollWidth > label.clientWidth).length
      })
    expect(cut, `faces at ${width}`).toBe(0)
    await settled(page)
    await checkIn(page).getByRole('button', { name: 'Done' }).click()
  }
})
