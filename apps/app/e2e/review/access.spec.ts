import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { at, button, card, expect, saveTasks, settled, test } from './open'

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
    openFullWeek,
  }) => {
    await page.emulateMedia({ colorScheme: theme })
    await openFullWeek()
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1400 })
    await at(page)
    await expect(card(page)).toBeVisible()
    expect(await problems(page)).toEqual([])
    await card(page).getByRole('link').click()
    for (let part = 1; part <= 5; part++) {
      await expect(page.getByText(`${part} of 5`)).toBeVisible()
      expect(await problems(page), `part ${part}`).toEqual([])
      if (part < 5) await button(page, 'Next').click()
    }
  })

  test(`nor in a quiet week in the ${theme} theme`, async ({ page, openApp, server, me }) => {
    await page.emulateMedia({ colorScheme: theme })
    saveTasks({ server, me }, [{ title: 'Call Ana', done: 1 }])
    await openApp(page, [])
    await at(page, '/review')
    await expect(page.getByText('Call Ana')).toBeVisible()
    expect(await problems(page)).toEqual([])
  })
}

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, openFullWeek, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await openFullWeek()
    await page.setViewportSize({ width: 320, height: 640 })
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
    await at(page)
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    await expect(card(page)).toBeVisible()
    await settled(page)
    expect(await wide()).toEqual([])
    await card(page).getByRole('link').click()
    for (let part = 1; part <= 5; part++) {
      await expect(page.getByText(`${part} of 5`)).toBeVisible()
      await settled(page)
      expect(await wide(), `part ${part}`).toEqual([])
      // The new part begins on the screen, however large its text is.
      if (part > 1) await expect(page.getByRole('heading', { level: 2 })).toBeInViewport()
      if (part < 5) await button(page, 'Next').click()
    }
    await expect(button(page, 'Write about it')).toBeVisible()
    // The names of what is due keep room to be read.
    const names = page.getByRole('list', { name: 'Due' }).locator('[class*=line-clamp]')
    expect(await names.evaluateAll((all) => all.filter((n) => n.clientWidth < 100).length)).toBe(0)
  })
}

test('nothing moves with reduced motion', async ({ page, openFullWeek }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openFullWeek()
  await at(page, '/review')
  for (let part = 1; part <= 3; part++) {
    await expect(page.getByText(`${part} of 5`)).toBeVisible()
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    await button(page, 'Next').click()
  }
})
