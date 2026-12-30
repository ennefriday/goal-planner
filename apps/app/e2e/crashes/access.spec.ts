import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { settled } from '../habits/open'
import { openPage } from '../settings/open'
import { expect, goTo, test } from '../signed-in'
import { crash, open, openAgain, question, service } from './open'

async function noProblems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([])
}

for (const colorScheme of ['light', 'dark'] as const)
  test(`the question, the report and the setting have no automatic accessibility problems, ${colorScheme}`, async ({
    page,
    server,
    me,
  }) => {
    await page.emulateMedia({ colorScheme })
    await service(page)
    await open(page, server, me)
    await crash(page)
    await openAgain(page)
    await expect(question(page)).toBeVisible()
    await noProblems(page)
    await question(page).getByRole('button', { name: 'See what’s in it' }).click()
    await page.getByRole('button', { name: 'Word for word' }).click()
    await expect(page.getByRole('region', { name: 'The whole report' })).toBeVisible()
    await noProblems(page)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // Where it was opened from.
    await expect(question(page).getByRole('button', { name: 'See what’s in it' })).toBeFocused()
    await goTo(page, 'Settings')
    await openPage(page, 'About')
    await expect(page.getByRole('heading', { name: 'Crash reports' })).toBeVisible()
    await noProblems(page)
  })

test('the three answers fit beside each other on a small phone, large enough for a finger', async ({
  page,
  server,
  me,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page, server, me)
  await crash(page)
  await openAgain(page)
  await expect(question(page)).toBeVisible()
  await settled(page)
  const boxes = await Promise.all(
    ['Send', 'Always', 'Don’t send'].map((name) =>
      question(page).getByRole('button', { name, exact: true }).boundingBox(),
    ),
  )
  expect(new Set(boxes.map((box) => box?.y)).size).toBe(1)
  for (const box of boxes) expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThan(43)
})
