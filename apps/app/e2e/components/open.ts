import type { Page } from '@playwright/test'
import { test as base, expect } from '../signed-in'

/** Waits until everything that moves or fades has finished. Loading blocks never do. */
export const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => {})),
    ),
  )

/** Opens the gallery, and fails the test if the page logs an error. */
export const test = base.extend<{ gallery: undefined }>({
  gallery: [
    async ({ page, me: _ }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text())
      })
      await page.goto('/dev/components')
      await expect(page.getByRole('heading', { level: 1, name: 'Components' })).toBeVisible()
      await settled(page)
      await use(undefined)
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
