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

const search = (page: Page) => page.getByRole('dialog', { name: 'Search' })
const field = (page: Page) => page.getByRole('combobox', { name: 'Search' })
const results = (page: Page) => search(page).getByRole('option')
const chosen = (page: Page) => search(page).getByRole('option', { selected: true })
const count = (page: Page) => search(page).getByRole('status').first()

/**
 * Until the sheet over the search has taken Escape from it, which it has once the search stops hearing the
 * pointer. A test is faster than that, a person isn't.
 */
const takenOver = (page: Page) =>
  expect(page.locator('[data-raised]').first()).toHaveCSS('pointer-events', 'none')

/** Opens the search as a finger or a mouse does, from the task list. */
async function openSearch(page: Page) {
  await page.getByRole('main').getByRole('button', { name: 'Search' }).click()
  await expect(search(page)).toBeVisible()
}

test('finds things despite typos and accents, and opens them', async ({
  page,
  openApp,
  server,
  me,
}) => {
  seed(server, me)
  await openApp(page, [habit], '/goals/tasks')
  await openSearch(page)
  await expect(field(page)).toBeFocused()
  await expect(results(page)).toHaveText(['Add a task', 'Add a habit', 'New entry'])

  await field(page).fill('marahton')
  await expect(count(page)).toHaveText('4 results')
  for (const name of ['Goals', 'Plans', 'Milestones']) {
    await expect(search(page).getByRole('group', { name })).toBeVisible()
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
  await results(page).filter({ hasText: 'Pack the bag' }).click()
  const task = page.getByRole('dialog', { name: 'Task' })
  await takenOver(page)
  await page.keyboard.press('Escape')
  await expect(task).toHaveCount(0)
  await expect(search(page)).toBeVisible()

  await field(page).fill('ojumo')
  const link = results(page).filter({ hasText: 'ojúmọ́' })
  await link.click()
  await expect(page.getByRole('heading', { level: 1, name: habit.name })).toBeVisible()
  await expect(search(page)).toHaveCount(0)
  await page.goBack()
  await expect(field(page)).toHaveValue('ojumo')
  await expect(link).toBeVisible()
  await restart(page)
  await expect(field(page)).toHaveValue('ojumo')
  // Back once more returns to the screen it was opened over, and the words are gone.
  await page.goBack()
  await expect(search(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/goals\/tasks$/)
  await openSearch(page)
  await expect(field(page)).toHaveValue('')
})

test('empty, it shows what was opened last', async ({ page, openApp, server, me }) => {
  seed(server, me)
  await openApp(page, [habit], '/goals/tasks')
  await openSearch(page)
  await field(page).fill('ojumo')
  await results(page).filter({ hasText: 'ojúmọ́' }).click()
  await expect(page.getByRole('heading', { level: 1, name: habit.name })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await field(page).fill('news')
  await results(page).filter({ hasText: 'News' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible()
  await page.keyboard.press('ControlOrMeta+k')
  await expect(
    search(page).getByRole('group', { name: 'Opened last' }).getByRole('option'),
  ).toHaveText(['News', /ojúmọ́/])
})

test('goes to the screens of the app, and Back doesn’t come back to the search', async ({
  page,
  openApp,
}) => {
  await openApp(page, [], '/')
  await page.keyboard.press('ControlOrMeta+k')
  await field(page).fill('trash')
  await expect(results(page)).toHaveText(['Your dataSettings'])
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/settings\/data$/)
  await expect(search(page)).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(search(page)).toHaveCount(0)
})

test('adds a task, a habit and an entry', async ({ page, openApp }) => {
  await openApp(page, [], '/progress')
  const run = async (words: string) => {
    await page.keyboard.press('ControlOrMeta+k')
    await field(page).fill(words)
    await expect(chosen(page)).toBeVisible()
    await page.keyboard.press('Enter')
  }
  await run('add task')
  await expect(page.getByRole('dialog', { name: 'Add a task' })).toBeVisible()
  await expect(search(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await run('habit add')
  await expect(page.getByRole('dialog', { name: 'Add a habit' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/progress$/)
  await run('new entry')
  await expect(page.getByRole('textbox', { name: 'Text', exact: true })).toBeFocused()
})

test('Enter right after typing opens what was typed, not what stood there before', async ({
  page,
  openApp,
}) => {
  await openApp(page, [], '/progress')
  await page.keyboard.press('ControlOrMeta+k')
  await expect(chosen(page)).toContainText('Add a task')
  // Faster than the list can follow, as on a slow phone.
  await field(page).evaluate(async (input: HTMLInputElement) => {
    const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value') ?? {}
    set?.call(input, 'new entry')
    input.dispatchEvent(new InputEvent('input', { bubbles: true }))
    await Promise.resolve()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  await expect(page).toHaveURL(/\/journal\/.+new=true$/)
})

test('goals, plans and milestones link to their own screens', async ({
  page,
  openApp,
  server,
  me,
}) => {
  seed(server, me)
  await openApp(page, [], '/goals/tasks')
  await openSearch(page)
  await field(page).fill('marathon')
  const link = (name: RegExp) => search(page).getByRole('option', { name })
  await expect(link(/^Body Run/)).toHaveAttribute('href', `/goals/${goalId}`)
  await expect(link(/training weeks/)).toHaveAttribute('href', /^\/goals\/plans\/[\w-]+$/)
  await expect(link(/Half marathon/)).toHaveAttribute('href', /^\/goals\/milestones\/[\w-]+$/)
})

test('the results follow what changes on another device', async ({ page, openApp, server, me }) => {
  await openApp(page, [], '/goals/tasks')
  await openSearch(page)
  await field(page).fill('swim')
  await expect(count(page)).toHaveText('Nothing found. Try fewer or shorter words.')
  server.save(me, 'goals', { title: 'Swim a river' })
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(results(page)).toContainText(['Swim a river'])
})

test('works with the keyboard alone, and without a connection', async ({
  page,
  openApp,
  server,
  me,
}) => {
  seed(server, me)
  await openApp(page, [habit], '/goals/tasks')
  server.down = true
  const keys = page.keyboard
  const button = page.getByRole('main').getByRole('button', { name: 'Search' })
  await button.focus()
  await keys.press('Enter')
  await expect(field(page)).toBeFocused()
  await keys.press('Escape')
  await expect(search(page)).toHaveCount(0)
  await expect(button).toBeFocused()

  await keys.press('ControlOrMeta+k')
  await expect(chosen(page)).toHaveText('Add a task')
  await keys.press('ArrowUp')
  await expect(chosen(page)).toHaveText('New entry')
  await keys.press('ArrowDown')
  await keys.press('ArrowDown')
  await expect(chosen(page)).toHaveText('Add a habit')
  await expect(field(page)).toHaveAttribute(
    'aria-activedescendant',
    (await chosen(page).getAttribute('id')) ?? '',
  )
  await keys.type('pack')
  await expect(count(page)).toHaveText('1 result')
  await keys.press('Enter')
  const task = page.getByRole('dialog', { name: 'Task' })
  await takenOver(page)
  await keys.press('Escape')
  await expect(task).toHaveCount(0)
  await keys.press('Escape')
  await expect(search(page)).toHaveCount(0)
})

test('keeps the journal out', async ({ page, openApp, server, me }) => {
  server.save(me, 'journal_entries', {
    title: 'Secret river',
    plain_text: 'river',
    day: '2026-12-23',
    body: { type: 'doc', content: [] },
    kind: 'daily',
  })
  await openApp(page, [], '/')
  await page.keyboard.press('ControlOrMeta+k')
  await field(page).fill('river')
  await expect(count(page)).toHaveText('Nothing found. Try fewer or shorter words.')
})

test('a phone says nothing about keys, but one with a keyboard can use them', async ({
  page,
  openApp,
  isMobile,
}) => {
  test.skip(!isMobile, 'phones only')
  await openApp(page, [], '/settings/about')
  await expect(page.getByRole('button', { name: 'Keyboard shortcuts' })).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+k')
  await expect(field(page)).toBeFocused()
  await expect(search(page)).not.toContainText('Esc')
  await field(page).fill('shortcuts')
  await expect(results(page)).toHaveText(['AboutSettings'])
  await page.keyboard.press('Escape')
  await expect(search(page)).toHaveCount(0)
  await page.keyboard.press('n')
  await expect(page.getByRole('dialog', { name: 'Add a task' })).toBeVisible()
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
    await openApp(page, [habit], '/goals/tasks')
    await openSearch(page)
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
    await openApp(page, [habit], '/goals/tasks')
    await openSearch(page)
    await field(page).fill('marathon')
    await expect(results(page)).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    const small = await results(page).evaluateAll(
      (nodes) => nodes.filter((n) => n.getBoundingClientRect().height < 44).length,
    )
    expect(small).toBe(0)
  })
}
