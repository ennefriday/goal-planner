import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, settled, test } from './open'

async function problems(page: Page) {
  // Colours are measured once nothing is fading any more.
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(theme, () => {
    test.use({ colorScheme: theme })

    test('no automatic accessibility problems on the page', async ({ page }) => {
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      expect(await problems(page)).toEqual([])
      await page.getByRole('button', { name: 'Finish all' }).click()
      await page.getByRole('button', { name: 'Show toast with undo' }).click()
      expect(await problems(page)).toEqual([])
    })

    for (const button of ['Open sheet', 'Open long sheet', 'Ask first']) {
      test(`no automatic accessibility problems after “${button}”`, async ({ page }) => {
        await page.getByRole('button', { name: button }).click()
        await expect(page.locator('[role=dialog], [role=alertdialog]')).toBeVisible()
        expect(await problems(page)).toEqual([])
      })
    }
  })
}

test('everything you can tap is at least 44px', async ({ page }) => {
  const small = await page
    .locator('main')
    .locator('button, input, textarea, a')
    .evaluateAll((nodes) =>
      nodes
        .map((node) => ({ name: node.textContent || node.id, box: node.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ name, box }) => `${name} ${box.width}x${box.height}`),
    )
  expect(small).toEqual([])
})

test('nothing spills over at 320px, or with text twice as large', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only')
  await page.setViewportSize({ width: 320, height: 640 })
  const spills = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main *, [role=dialog] *')]
        .filter((node) => {
          const box = node.getBoundingClientRect()
          const hidden = node.closest('.sr-only, [aria-hidden=true], [role=progressbar]')
          return !hidden && box.width > 0 && (box.right > 320.5 || box.left < -0.5)
        })
        .map((node) => `${node.tagName} ${node.textContent?.slice(0, 40)}`),
    )
  expect(await spills()).toEqual([])
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await spills()).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)

  const grid = page.getByRole('list', { name: 'Today as tiles' })
  expect(
    await grid.evaluate((n) => getComputedStyle(n).gridTemplateColumns.split(' ').length),
  ).toBe(1)

  // Rows are what Today uses with large text, so their names must have the room to be read.
  const row = page.getByRole('list', { name: 'Today as rows' }).getByText('Drink water')
  expect((await row.boundingBox())?.width).toBeGreaterThan(200)

  await page.getByRole('button', { name: 'Open sheet' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await spills()).toEqual([])
  await page.getByRole('dialog').getByRole('button', { name: 'Add habit' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('with reduced motion nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Open sheet' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
