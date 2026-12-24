import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, openTask, part, row, settled, test } from './open'

const TASKS = [
  { title: 'Late one', due: -2, priority: 3, goal: 'Run a marathon', area: 'health' },
  { title: 'Update the shop page and answer every single customer message', due: 0, time: '15:00' },
  { title: 'Pack', due: 2, checklist: [{ title: 'Socks', done: true }, { title: 'Charger' }] },
  { title: 'Some day', notes: 'No hurry' },
  { title: 'Another day' },
  { title: 'Finished', done: 1 },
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
  test(`no automatic accessibility problems in the ${theme} theme`, async ({ page, openTasks }) => {
    test.slow()
    await page.emulateMedia({ colorScheme: theme })
    await openTasks(page)
    expect(await problems(page)).toEqual([])
    await openTasks(page, TASKS)
    await page.getByRole('button', { name: /^Done/ }).click()
    expect(await problems(page)).toEqual([])
    await page.getByRole('button', { name: 'Change the order' }).click()
    expect(await problems(page)).toEqual([])
    await page.getByRole('button', { name: 'Done with the order' }).click()
    await openTask(page, 'Pack')
    expect(await problems(page)).toEqual([])
    // Tall enough for all of it, because what is half scrolled away can't be measured.
    const size = page.viewportSize() ?? { width: 390, height: 800 }
    await page.setViewportSize({ ...size, height: 1800 })
    await part(page, 'Date').click()
    await part(page, 'Belongs to').click()
    expect(await problems(page)).toEqual([])
    await page.setViewportSize(size)
    await page.goto('/')
    await expect(page.getByText('Late one')).toBeVisible()
    expect(await problems(page)).toEqual([])
  })
}

test('nothing is cut off on a small phone or with text twice as large', async ({
  page,
  openTasks,
}) => {
  await openTasks(page, TASKS)
  for (const [width, size] of [
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    await page.setViewportSize({ width, height: 700 })
    for (const path of ['/goals/tasks', '/']) {
      await page.goto(path)
      await page.addStyleTag({ content: `html { font-size: ${size} }` })
      await expect(page.getByText('Late one').first()).toBeVisible()
      expect(await tooWide(page), `${path} at ${width}`).toBe(0)
    }
    await page.goto('/goals/tasks')
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    await row(page, 'Pack').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    const sheet = page.getByRole('dialog')
    expect(await sheet.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
  }
})
