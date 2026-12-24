import type { Page } from '@playwright/test'
import { card } from '../badges/open'
import { goTo } from '../signed-in'
import { button, expect, press, Q, skip, test, title, write } from './open'

/** Longer than the pause after which the card may rise. */
const A_WHILE = 1800
const earned = (page: Page) => page.getByRole('list', { name: 'Badges earned' })

test('the last screen shows the badges of the first goal and tick, and nothing repeats them', async ({
  page,
  open,
}) => {
  await open()
  await skip(page, Q.areas)
  await write(page, Q.goal, 'see the sea')
  await press(page, 'Next')
  await write(page, Q.habit, 'Read')
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()
  // Not in the middle of it.
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
  await button(page, /^Read/).click()
  await expect(title(page, Q.end)).toBeVisible()
  await expect(earned(page).getByRole('listitem')).toHaveText(['First habit', 'First goal'])

  await press(page, 'Open today')
  await expect(title(page, 'All done today')).toBeVisible()
  await page.waitForTimeout(A_WHILE)
  await expect(card(page)).toHaveCount(0)
  await goTo(page, 'Progress')
  await expect(button(page, 'First habit, earned')).toBeVisible()
  await expect(button(page, 'First goal, earned')).toBeVisible()
})

test('a badge that the welcome didn’t show comes as a card on Today', async ({ page, open }) => {
  await open()
  await skip(page, Q.areas)
  await write(page, Q.goal, 'see the sea')
  await press(page, 'Next')
  await expect(title(page, Q.habit)).toBeVisible()
  await press(page, 'Not now')
  await expect(title(page, 'Today')).toBeVisible()
  await expect(card(page)).toContainText('First goal')
  await card(page).getByRole('button', { name: 'Nice' }).click()
  await expect(card(page)).toHaveCount(0)
})
