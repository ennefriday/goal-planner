import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import {
  block,
  expect,
  GOALS,
  goalId,
  openProgress,
  saveMoods,
  saveTasks,
  settled,
  test,
} from './open'

const FULL = [
  ...GOALS,
  {
    id: goalId(4),
    title: 'Paint the kitchen',
    area: 'financial',
    status: 'completed',
    line: [[20, 60] as [number, number]],
  },
]

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

type Account = Parameters<typeof saveTasks>[0]
function fill(account: Account) {
  saveTasks(account, [
    { done: 0, due: 0 },
    { done: 2, due: 5 },
    { done: 40 },
    { due: 4 },
    { due: -4 },
  ])
  saveMoods(account, { 1: 1, 2: 2, 9: 3, 10: 4, 11: 5 })
}

/** What sticks out of the window on either side, in these three blocks. */
const wide = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main section *')]
      .filter((node) => {
        const box = node.getBoundingClientRect()
        const seen = !node.closest('.sr-only, svg') && box.width > 0
        return seen && (box.right > 320.5 || box.left < -0.5)
      })
      .map((node) => node.className),
  )

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({
    page,
    openGoals,
    server,
    me,
  }) => {
    await page.emulateMedia({ colorScheme: theme })
    fill({ server, me })
    // Tall enough for all of it, so that nothing is half behind the tabs.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 4200 })
    await openGoals(page, FULL, '/progress')
    for (const unit of ['week', 'month', 'year'] as const) {
      await openProgress(page, unit)
      await expect(block(page, 'Mood').getByText(/^Checked in/)).toBeVisible()
      await expect(block(page, 'Goals').getByRole('slider')).toHaveCount(3)
      expect(await problems(page)).toEqual([])
    }
  })
}

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({
    page,
    openGoals,
    server,
    me,
    isMobile,
  }) => {
    test.skip(!isMobile, 'phones only')
    fill({ server, me })
    await page.setViewportSize({ width: 320, height: 4200 })
    await openGoals(page, FULL, '/progress')
    for (const unit of ['week', 'month', 'year'] as const) {
      await openProgress(page, unit)
      await page.addStyleTag({ content: `html { font-size: ${size} }` })
      await expect(block(page, 'Mood').getByText(/^Checked in/)).toBeVisible()
      await settled(page)
      expect(await wide(page), unit).toEqual([])
      // Names keep room to be read, and faces stay inside their day.
      const names = block(page, 'Goals').locator('[class*=line-clamp-3]')
      expect(await names.evaluateAll((all) => all.filter((n) => n.clientWidth < 60).length)).toBe(0)
      const faces = block(page, 'Mood').locator('.mood-drawn')
      expect(
        await faces.evaluateAll(
          (all) =>
            all.filter((face) => {
              const day = face.parentElement?.getBoundingClientRect().width ?? 0
              return face.getBoundingClientRect().width > day
            }).length,
        ),
      ).toBe(0)
    }
  })
}

test('nothing moves with reduced motion', async ({ page, openGoals, server, me }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  fill({ server, me })
  await openGoals(page, FULL, '/progress')
  await expect(block(page, 'Goals').getByRole('slider')).toHaveCount(3)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
