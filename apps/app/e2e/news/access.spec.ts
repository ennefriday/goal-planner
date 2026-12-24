import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { bell, dot, expect, openNews, row, rows, saveNews, settled, test } from './open'

async function problems(page: Page) {
  await settled(page)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)
}

for (const theme of ['light', 'dark'] as const) {
  test(`no automatic accessibility problems in the ${theme} theme`, async ({
    page,
    openApp,
    server,
    me,
  }) => {
    await page.emulateMedia({ colorScheme: theme })
    saveNews({ server, me })
    await openApp(page)
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1200 })
    await expect(dot(page)).toBeVisible()
    expect(await problems(page)).toEqual([])
    await openNews(page)
    await expect(rows(page)).toHaveCount(6)
    await expect(row(page, 'Paint the kitchen')).toContainText('New')
    expect(await problems(page)).toEqual([])
  })
}

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({
    page,
    openApp,
    server,
    me,
    isMobile,
  }) => {
    test.skip(!isMobile, 'phones only')
    saveNews({ server, me })
    await page.setViewportSize({ width: 320, height: 640 })
    await openApp(page)
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    const wide = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#root *')]
          .filter((node) => {
            const box = node.getBoundingClientRect()
            const seen = !node.closest('.sr-only, svg') && box.width > 0
            return seen && (box.right > 320.5 || box.left < -0.5)
          })
          .map((node) => node.className),
      )
    await expect(dot(page)).toBeVisible()
    await settled(page)
    expect(await wide()).toEqual([])
    // The bell goes under the title before it would break "Today".
    const lines = await page
      .getByRole('heading', { level: 1 })
      .evaluate((h) =>
        Math.round(h.clientHeight / Number.parseFloat(getComputedStyle(h).lineHeight)),
      )
    expect(lines).toBe(1)
    await openNews(page)
    await expect(rows(page)).toHaveCount(6)
    await settled(page)
    expect(await wide()).toEqual([])
  })
}

test('the bell and the list work by keyboard', async ({ page, openApp, server, me, isMobile }) => {
  test.skip(isMobile, 'desktop only')
  saveNews({ server, me })
  await openApp(page)
  await bell(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible()
  await expect(rows(page)).toHaveCount(6)
  await rows(page).first().focus()
  await page.keyboard.press('Tab')
  await expect(rows(page).nth(1)).toBeFocused()
  await row(page, 'Badge earned').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(row(page, 'Badge earned')).toBeFocused()
})

test('nothing moves with reduced motion', async ({ page, openApp, server, me }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  saveNews({ server, me })
  await openApp(page)
  await expect(dot(page)).toBeVisible()
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  await openNews(page)
  await expect(rows(page)).toHaveCount(6)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
