import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { expect, habitId, restart, settled, test } from '../habits/open'

const goalId = habitId(90)
const habit = { id: habitId(1), name: 'Ka ìwé ojúmọ́', area: 'education' }

function seed(server: FakeSupabase, me: { id: string }) {
  const area = server.save(me, 'categories', { name: 'Body', icon: 'shapes', color: 'health' })
  const why = 'So that the long walk up the hill to my grandmother’s house stops being hard'
  server.save(me, 'goals', { title: 'Run a marathon', why, category_id: area }, goalId)
  server.save(me, 'goals', { title: 'Old marathon plan', archived_at: '2026-01-01T00:00:00Z' })
  server.save(me, 'plans', { title: 'Marathon training weeks', goal_id: goalId })
  server.save(me, 'milestones', { title: 'Half marathon', goal_id: goalId })
  const task = server.save(me, 'tasks', { title: 'Pack the bag', goal_id: goalId })
  server.save(me, 'checklist_items', { task_id: task, title: 'Water bottle' })
}

const field = (page: Page) => page.getByRole('searchbox', { name: 'Name or note' })
const results = (page: Page) => page.getByRole('main').getByRole('listitem')
const count = (page: Page) => page.locator('search + [role=status]')

test('finds things despite typos and accents, and opens them', async ({
  page,
  openApp,
  server,
  me,
}) => {
  seed(server, me)
  await openApp(page, [habit], '/search')
  await expect(field(page)).toBeFocused()
  await expect(page.getByText('Find your goals, plans, milestones, tasks')).toBeVisible()

  await field(page).fill('marahton')
  await expect(count(page)).toHaveText('4 results')
  for (const group of ['Goals', 'Plans', 'Milestones']) {
    await expect(page.getByRole('heading', { level: 2, name: group })).toBeVisible()
  }
  await expect(results(page).filter({ hasText: 'Old marathon plan' })).toContainText('Archived')
  await expect(results(page).filter({ hasText: 'Half marathon' })).toContainText('Run a marathon')
  await expect(page.locator('mark').first()).toHaveText(/marathon/i)

  await field(page).fill('grandmother')
  await expect(count(page)).toHaveText('1 result')
  await expect(results(page)).toContainText('…')
  await expect(page.locator('mark')).toHaveText('grandmother')

  await field(page).fill('zebra')
  await expect(count(page)).toHaveText('Nothing found. Try fewer or shorter words.')
  await field(page).fill('botle')
  await results(page)
    .getByRole('button', { name: /Pack the bag/ })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await field(page).fill('ojumo')
  const link = results(page).getByRole('link', { name: /ojúmọ́/ })
  await link.click()
  await expect(page.getByRole('heading', { level: 1, name: habit.name })).toBeVisible()
  await page.goBack()
  await expect(field(page)).toHaveValue('ojumo')
  await expect(link).toBeVisible()
  await restart(page)
  await expect(field(page)).toHaveValue('ojumo')
  // Nothing is remembered for next time.
  await page.goto('/habits')
  await page.goto('/search')
  await expect(field(page)).toHaveValue('')
})

test('goals, plans and milestones link to their own screens', async ({
  page,
  openApp,
  server,
  me,
}) => {
  seed(server, me)
  await openApp(page, [], '/search')
  await field(page).fill('marathon')
  const link = (name: RegExp) => results(page).getByRole('link', { name })
  await expect(link(/^Body Run/)).toHaveAttribute('href', `/goals/${goalId}`)
  await expect(link(/training weeks/)).toHaveAttribute('href', /^\/goals\/plans\/[\w-]+$/)
  await expect(link(/Half marathon/)).toHaveAttribute('href', /^\/goals\/milestones\/[\w-]+$/)
})

test('the results follow what changes on another device', async ({ page, openApp, server, me }) => {
  await openApp(page, [], '/search')
  await field(page).fill('swim')
  await expect(count(page)).toHaveText('Nothing found. Try fewer or shorter words.')
  server.save(me, 'goals', { title: 'Swim a river' })
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(results(page)).toContainText('Swim a river')
})

test('works with the keyboard alone, and without a connection', async ({
  page,
  openApp,
  server,
  me,
}) => {
  seed(server, me)
  await openApp(page, [habit], '/search')
  const keys = page.keyboard
  await expect(field(page)).toBeFocused()
  await keys.type('pack')
  await expect(count(page)).toHaveText('1 result')
  server.down = true
  await keys.press('Tab')
  const task = results(page).getByRole('button', { name: /Pack the bag/ })
  await expect(task).toBeFocused()
  await keys.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await keys.press('Escape')
  await expect(task).toBeFocused()
  await keys.press('Shift+Tab')
  await keys.press('ControlOrMeta+a')
  await keys.type('ojumo')
  await keys.press('Tab')
  await keys.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: habit.name })).toBeVisible()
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
    seed(server, me)
    await page.emulateMedia({ colorScheme: theme })
    await openApp(page, [habit], '/search')
    expect(await problems(page)).toEqual([])
    await field(page).fill('marathon')
    await expect(results(page)).toHaveCount(4)
    expect(await problems(page)).toEqual([])
    await field(page).fill('zzzz')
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
    seed(server, me)
    await page.setViewportSize({ width: 320, height: 640 })
    await page.addInitScript((fontSize) => {
      addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = fontSize
      })
    }, size)
    await openApp(page, [habit], '/search')
    await field(page).fill('marathon')
    await expect(results(page)).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    const small = await results(page)
      .locator('a, button')
      .evaluateAll((nodes) => nodes.filter((n) => n.getBoundingClientRect().height < 44).length)
    expect(small).toBe(0)
  })
}
