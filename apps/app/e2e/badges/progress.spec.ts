import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, habitId, settled, TODAY, test } from '../habits/open'
import { rowsOf } from '../phone'
import { goTo } from '../signed-in'
import { type SeedBadge, saveBadges, whenSynced } from './open'

const SOME: SeedBadge[] = [
  { key: 'first_habit', day: '2026-11-02', name: 'Pray' },
  { key: 'streak_days_7', day: '2026-11-09', name: 'Pray' },
  { key: 'streak_weeks_4', day: '2026-12-01', name: 'Swim' },
  { key: 'check_ins_7', day: TODAY },
  // From a newer version of the app.
  { key: 'streak_days_1000', day: TODAY },
]
const badge = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Badges' }).getByRole('button', { name: new RegExp(`^${name},`) })

test('starts pale, and every badge says how to earn it', async ({ page, openApp }) => {
  await openApp(page, [], '/progress')
  await expect(page.getByText('Tap a badge to see how to earn it.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Badges' }).getByRole('listitem')).toHaveCount(15)
  await expect(page.getByRole('button', { name: /, earned$/ })).toHaveCount(0)
  await badge(page, '4 weeks').click()
  const sheet = page.getByRole('dialog', { name: '4 weeks' })
  await expect(sheet).toContainText('Reach a 4 week streak with a habit you do a few times a week.')
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(badge(page, '4 weeks')).toBeFocused()
})

test('an earned badge is full, and says what it was for and when', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveBadges(server, me, SOME)
  await openApp(page, [], '/progress')
  await expect(page.getByText('4 of 15 badges')).toBeVisible()
  await expect(page.getByRole('button', { name: /, earned$/ })).toHaveCount(4)
  await badge(page, '7 days').click()
  const sheet = page.getByRole('dialog', { name: '7 days' })
  await expect(sheet).toContainText('A 7 day streak with “Pray”.')
  await expect(sheet).toContainText('9 November 2026')
  await page.goBack()
  await expect(sheet).toBeHidden()
  await badge(page, '7 check-ins').click()
  await expect(page.getByRole('dialog')).toContainText('You checked in on 7 days.')
})

test('a badge from another device fills its tile while the screen is open', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await openApp(page, [], '/progress')
  await expect(badge(page, 'First goal')).toHaveAccessibleName('First goal, not earned yet')
  saveBadges(server, me, [{ key: 'first_goal', name: 'Sing' }])
  await whenSynced(page, () =>
    expect(badge(page, 'First goal')).toHaveAccessibleName('First goal, earned', { timeout: 2000 }),
  )
  await expect(page.getByText('1 of 15 badges')).toBeVisible()
})

test('a badge keeps the name of a habit that was deleted', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveBadges(server, me, [{ key: 'streak_days_30', name: 'Skip rope' }])
  const id = habitId(1)
  await openApp(page, [{ id, name: 'Skip rope', done: [1] }], '/progress')
  server.save(me, 'habits', { deleted_at: new Date().toISOString() }, id)
  await whenSynced(page, async () => {
    const habits = await rowsOf(page, 'habits')
    expect(habits.map(({ deletedAt }) => Boolean(deletedAt))).toEqual([true])
  })
  await badge(page, '30 days').click()
  await expect(page.getByRole('dialog')).toContainText('A 30 day streak with “Skip rope”.')
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('opens without a connection', async ({ page, context, openApp, server, me }) => {
    saveBadges(server, me, SOME)
    await openApp(page)
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await goTo(page, 'Progress')
    await expect(page.getByText('4 of 15 badges')).toBeVisible()
  })
})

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
    // Tall enough for every tile, so that none is half behind the tabs.
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1300 })
    await openApp(page, [], '/progress')
    expect(await problems(page)).toEqual([])
    const keys = [
      'first_habit',
      'first_goal',
      'first_milestone',
      'first_full_week',
      'streak_days_7',
      'streak_weeks_4',
      'streak_days_30',
      'streak_days_100',
      'streak_weeks_52',
    ]
    saveBadges(
      server,
      me,
      keys.map((key) => ({ key })),
    )
    await page.reload()
    await expect(page.getByText('9 of 15 badges')).toBeVisible()
    expect(await problems(page)).toEqual([])
    for (const name of ['30 days', '12 weeks']) {
      await badge(page, name).click()
      expect(await problems(page)).toEqual([])
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  })
}

for (const size of ['100%', '200%']) {
  test(`fits a small phone with text at ${size}`, async ({ page, openApp, isMobile }) => {
    test.skip(!isMobile, 'phones only')
    await page.setViewportSize({ width: 320, height: 640 })
    await openApp(page, [], '/progress')
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    const wide = () =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('main *, [role=dialog] *')].filter((node) => {
            const box = node.getBoundingClientRect()
            return !node.closest('.sr-only, svg') && (box.right > 320.5 || box.left < -0.5)
          }).length,
      )
    expect(await wide()).toBe(0)
    // No name is cut off or runs out of its tile.
    const cut = await page
      .getByRole('list', { name: 'Badges' })
      .getByRole('button')
      .evaluateAll((tiles) => tiles.filter((tile) => tile.scrollWidth > tile.clientWidth).length)
    expect(cut).toBe(0)
    await badge(page, 'First milestone').click()
    await settled(page)
    expect(await wide()).toBe(0)
  })
}
