import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import {
  button,
  choose,
  expect,
  goalId,
  heading,
  inDays,
  openForm,
  part,
  progress,
  type SeedGoal,
  TODAY,
  test,
} from './open'

const GOAL: SeedGoal = {
  id: goalId(1),
  title: 'Run a half marathon',
  area: 'health',
  deadline: inDays(1),
  tasks: [{ title: 'Buy shoes', due: TODAY }],
  milestones: [{ title: 'Race day', due: inDays(1) }],
  plans: [{ title: 'Winter', due: inDays(3) }],
  habits: [{ name: 'Morning run', done: [1, 2, 3] }],
}
const PATH = `/goals/${goalId(1)}`

/** A table of this user on the server. */
const rowsOf = (server: FakeSupabase, me: { id: string }, table: string) =>
  [...server.data.account(me.id).rows.values()]
    .filter((stored) => stored.table === table)
    .map(({ row }) => row as Record<string, unknown>)
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Colour' })
const swatch = (page: Page, name: string) => sheet(page).getByRole('button', { name, exact: true })
/** The colour of what is around the progress of the open goal. */
const colour = (page: Page, area: string) =>
  expect(
    page
      .locator(`[data-area="${area}"]`)
      .filter({ has: progress(page) })
      .last(),
  ).toBeVisible()

test('one tap in the goal’s menu gives it a colour, and Undo takes it back', async ({
  page,
  openGoals,
  server,
  me,
}) => {
  await openGoals(page, [GOAL], PATH)
  const kept = () => rowsOf(server, me, 'goals')[0]?.color ?? null
  await colour(page, 'health')
  await choose(page, 'Colour')
  await expect(swatch(page, 'Same as its area')).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet(page).getByRole('button', { pressed: true })).toHaveCount(1)
  await swatch(page, 'Teal').click()
  await expect(sheet(page)).toHaveCount(0)
  await colour(page, 'personal')
  await expect(button(page, 'Goal actions')).toBeFocused()
  await expect.poll(kept).toBe('personal')
  // The name of the area is still the area's.
  await expect(
    page.getByRole('main').getByText('Health').filter({ visible: true }),
  ).not.toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await colour(page, 'health')
  await expect.poll(kept).toBeNull()

  await choose(page, 'Colour')
  await swatch(page, 'Sky').click()
  await colour(page, 'mental')
  await choose(page, 'Colour')
  await expect(swatch(page, 'Sky')).toHaveAttribute('aria-pressed', 'true')
  await swatch(page, 'Same as its area').click()
  await colour(page, 'health')
  await expect.poll(kept).toBeNull()
})

test('the form starts with the colour of the area, and shows the choice at once', async ({
  page,
  openGoals,
}) => {
  await openGoals(page, [GOAL])
  const form = await openForm(page)
  const look = form.locator('[data-area]').first()
  await form.getByLabel('Name', { exact: true }).fill('Read 24 books')
  await expect(part(page, 'Colour')).toContainText('Same as its area')
  await expect(look).toHaveAttribute('data-area', 'others')
  await part(page, 'Life area').click()
  await form.getByRole('radio', { name: 'Health' }).check()
  await expect(look).toHaveAttribute('data-area', 'health')
  await part(page, 'Colour').click()
  await expect(form.getByRole('radio', { name: 'Same as its area' })).toBeChecked()
  await form.getByRole('radio', { name: 'Yellow' }).check()
  await expect(look).toHaveAttribute('data-area', 'education')
  await expect(part(page, 'Colour')).toContainText('Yellow')
  await button(page, 'Add goal').last().click()
  await expect(heading(page, 'Read 24 books')).toBeVisible()
  await colour(page, 'education')

  await button(page, 'Edit').click()
  await part(page, 'Colour').click()
  await expect(page.getByRole('radio', { name: 'Yellow' })).toBeChecked()
  // The arrow keys walk through all eleven, as with any radio buttons.
  await page.getByRole('radio', { name: 'Yellow' }).press('ArrowRight')
  await expect(page.getByRole('radio', { name: 'Blue' })).toBeChecked()
  await page.getByRole('radio', { name: 'Same as its area' }).check()
  await button(page, 'Save changes').click()
  await colour(page, 'health')
})

test('everything of the goal has its colour, on every screen', async ({
  page,
  openGoals,
  server,
  me,
}) => {
  test.slow()
  await openGoals(page, [{ ...GOAL, colour: 'personal' }])
  const routine = server.save(me, 'routines', {
    name: 'Before breakfast',
    goal_id: goalId(1),
    starts_on: '2026-12-01',
    type: 'daily',
  })
  server.save(me, 'routine_steps', { routine_id: routine, title: 'Drink water', sort: 0 })
  /** The nearest colour around these words. */
  const around = (words: string) =>
    page
      .getByRole('main')
      .getByText(words, { exact: true })
      .filter({ visible: true })
      .first()
      .evaluate((node) => {
        const beside = node.closest('li, a, button, [data-area]')?.querySelector('[data-area]')
        return (node.closest('[data-area]') ?? beside)?.getAttribute('data-area')
      })
  const check = async (path: string, ...names: string[]) => {
    await page.goto(path)
    for (const name of names) {
      await expect.poll(() => around(name), `${name} on ${path}`).toBe('personal')
    }
    await expect(page.locator('main [data-area="health"]')).toHaveCount(0)
  }
  await check('/goals', 'Run a half marathon')
  await check(PATH, 'Winter', 'Race day', 'Buy shoes', 'Morning run')
  await check('/', 'Buy shoes', 'Morning run', 'Before breakfast')
  await check('/goals/tasks', 'Buy shoes')
  await check('/habits', 'Morning run')
  await check('/routines', 'Before breakfast')
  await check('/calendar', 'Buy shoes', 'Morning run', 'Before breakfast')
  await check('/news', 'Run a half marathon')
  await check(`/routines/${routine}`, 'Drink water')
  await expect(page.locator('main [data-area], body [data-area]').first()).toHaveAttribute(
    'data-area',
    'personal',
  )
})

test('the page changes by fading, and at once with less motion', async ({ page, openGoals }) => {
  await page.addInitScript(() => {
    const seen: string[] = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      if (this.hasAttribute('data-picture')) seen.push(Object.keys(frames ?? {}).join())
      return animate.call(this, frames, options)
    }
    Object.assign(window, { seen })
  })
  const faded = () =>
    page.evaluate(() => (window as never as { seen: string[] }).seen.splice(0).length)
  await openGoals(page, [GOAL], PATH)
  await choose(page, 'Colour')
  expect(await faded()).toBe(0)
  await swatch(page, 'Pink').click()
  await colour(page, 'relationships')
  expect(await faded()).toBeGreaterThan(0)
  await expect(page.locator('[data-picture]')).toHaveCount(0)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await choose(page, 'Colour')
  await swatch(page, 'Green').click()
  await colour(page, 'financial')
  expect(await faded()).toBe(0)
})
