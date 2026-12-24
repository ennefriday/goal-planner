import type { Page } from '@playwright/test'
import { checkIn, face } from '../check-in/open'
import { habitId } from '../habits/open'
import { setPin } from '../journal/open'
import { goTo } from '../signed-in'
import {
  at,
  button,
  card,
  daysAgo,
  expect,
  HABITS,
  MONDAY,
  REACHED,
  SUNDAY,
  saveFullWeek,
  saveMoods,
  saveTasks,
  TUESDAY,
  test,
  timeIs,
  title,
  WEDNESDAY,
} from './open'

const next = (page: Page) => button(page, 'Next').click()
/** Answers the evening's question, so that the week can have its turn. */
async function answer(page: Page) {
  await face(page, 'good').click()
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
}

test('a full week, one thing at a time', async ({ page, openApp, openGoals, server, me }) => {
  saveFullWeek({ server, me })
  await openGoals(page, REACHED)
  const done = { status: 'completed', completed_at: '2026-12-25T10:00:00Z' }
  server.save(me, 'goals', done, REACHED[0]?.id ?? '')
  await openApp(page, HABITS)
  await at(page)
  // 6 + 4 + 2 + 4 habit days and 3 tasks.
  await expect(card(page)).toContainText('19 done')
  await card(page).getByRole('link').click()

  await expect(title(page, '19 done')).toBeVisible()
  await expect(page.getByText(/^21\s–\s27 December$/)).toBeVisible()
  await expect(page.getByText('16 habit ticks and 3 tasks')).toBeVisible()
  await expect(
    page.getByRole('list', { name: 'Done on each day' }).getByRole('listitem'),
  ).toHaveText([/Monday, 4 done/, /, 3 /, /, 3 /, /Thursday, 4/, /, 3 /, /, 2 /, /Sunday, 0/])
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)

  await next(page)
  await expect(title(page, 'You got there')).toBeFocused()
  await expect(page.getByRole('list', { name: 'Completed' })).toHaveText(
    'Paint the kitchenGoal completed',
  )
  await next(page)
  await expect(title(page, 'Pray')).toBeVisible()
  await expect(page.getByText('Every time you planned it.')).toBeVisible()
  await next(page)
  await expect(title(page, 'Your wins')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Wins' }).getByRole('listitem')).toHaveText([
    'TuesdayCalled my brother after months',
    'FridayRan five kilometres without a break, in the rain',
  ])
  await next(page)
  await expect(title(page, 'Due next week')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Due' }).getByRole('listitem')).toHaveText([
    /Buy new running shoes/,
    /Hand in the last paper/,
  ])
  await expect(page.getByText('Late since last week')).toHaveCount(0)

  // The phone's back button goes through the parts, and so does Back.
  await page.goBack()
  await expect(title(page, 'Your wins')).toBeVisible()
  await button(page, 'Back').click()
  await expect(title(page, 'Pray')).toBeVisible()
  await next(page)
  await next(page)
  await button(page, 'Done').click()

  // Looked at, it leaves Today for good. Progress still has it.
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  await expect(checkIn(page)).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await goTo(page, 'Progress')
  await expect(card(page)).toBeVisible()
  await at(page, '/', '09:00', MONDAY)
  await expect(button(page, 'Put away for this morning')).toBeVisible()
  await button(page, 'Put away for this morning').click()
  await expect(card(page)).toHaveCount(0)
})

test('it comes at five on the last day and goes when the second day after it ends', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveTasks({ server, me }, [{ title: 'Call home', done: 1 }])
  await openApp(page, [])
  server.save(me, 'profiles', { day_ends_at: 180 }, me.id)
  saveMoods({ server, me }, { [-4]: 3, [-5]: 3, [-6]: 3 })
  await at(page, '/progress', '16:59')
  await expect(page.getByRole('region', { name: 'Tasks' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await timeIs(page, '17:00', SUNDAY)
  await expect(card(page)).toBeVisible()
  // Two nights later at 2:59 it is still Tuesday for someone who stays up late.
  await at(page, '/progress', '02:59', WEDNESDAY)
  await expect(card(page)).toBeVisible()
  await at(page, '/progress', '03:00', WEDNESDAY)
  await expect(page.getByRole('region', { name: 'Tasks' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  // An old address leads to Progress.
  await page.goto('/review')
  await expect(page).toHaveURL(/\/progress$/)
})

test('one that is open stays with its week when the time for it runs out', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveTasks({ server, me }, [{ title: 'Call home', done: 1 }])
  await openApp(page, [])
  await at(page, '/review', '23:58', TUESDAY)
  await expect(title(page, 'A quiet week')).toBeVisible()
  await timeIs(page, '00:01', WEDNESDAY)
  await expect(title(page, 'A quiet week')).toBeVisible()
  await button(page, 'Done').click()
  await expect(page).toHaveURL(/\/progress$/)
})

test('it waits for the check-in, and one tap puts it away', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveTasks({ server, me }, [{ title: 'Call home', done: 1 }])
  await openApp(page, [{ id: habitId(1), name: 'Read', done: [1, 2] }])
  await at(page)
  await expect(face(page, 'good')).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await face(page, 'good').click()
  await expect(checkIn(page).getByRole('textbox', { name: 'One win' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
  await expect(card(page)).toBeVisible()

  await button(page, 'Put your week away').click()
  await expect(card(page)).toHaveCount(0)
  await button(page, 'Undo').click()
  await expect(card(page)).toBeVisible()
  await button(page, 'Put your week away').click()
  await page.reload()
  await expect(checkIn(page)).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  // The next week has its own.
  await at(page, '/', '19:00', '2027-01-03')
  await answer(page)
  await expect(card(page)).toBeVisible()
})

test('a quiet week is short and warm, and says nothing about what was missed', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveTasks({ server, me }, [
    { title: 'Call Ana', done: 1 },
    { title: 'Long ago', done: 40 },
    { title: 'Late', due: 1 },
  ])
  await openApp(page, [{ id: habitId(1), name: 'Read', age: 30, done: [2] }])
  await at(page, '/progress')
  await expect(card(page)).toContainText('A short look back')
  await card(page).getByRole('link').click()
  await expect(title(page, 'A quiet week')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Done' }).getByRole('listitem')).toHaveText([
    'Read',
    'Call Ana',
  ])
  await expect(page.getByText('A new one begins tomorrow.')).toBeVisible()
  await expect(page.getByText(/missed|late|0/i)).toHaveCount(0)
  await expect(button(page, 'Next')).toHaveCount(0)
  await expect(button(page, 'Back')).toHaveCount(0)
  await button(page, 'Done').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Progress' })).toBeVisible()
})

test('a week with nothing in it has no list, and someone new has no review', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await openApp(page, [])
  await at(page, '/progress')
  await expect(page.getByRole('region', { name: 'Tasks' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  saveTasks({ server, me }, [{ title: 'Long ago', done: 40 }])
  await at(page, '/review', '09:00', MONDAY)
  // The task may arrive a moment later.
  await expect(async () => {
    await page.goto('/review')
    await expect(title(page, 'A quiet week')).toBeVisible({ timeout: 1500 })
  }).toPass()
  await expect(page.getByRole('list')).toHaveCount(0)
  await expect(page.getByText('A new one is just beginning.')).toBeVisible()
})

test('writing about it opens a reflection named after the week', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveFullWeek({ server, me })
  await openApp(page, HABITS)
  await at(page)
  await card(page).getByRole('link').click()
  for (let n = 0; n < 3; n++) await next(page)
  await button(page, 'Write about it').click()
  const name = page.getByRole('textbox', { name: 'Title' })
  await expect(name).toHaveValue(/^My week, 21 – 27 December$/)
  await expect(page.getByRole('button', { name: /Today · Reflection/ })).toBeVisible()
  // Nothing is kept until there are words of one's own.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await goTo(page, 'Journal')
  await expect(page.getByText('My week')).toHaveCount(0)

  await at(page, '/review')
  for (let n = 0; n < 3; n++) await next(page)
  await button(page, 'Write about it').click()
  const paper = page.locator('.ProseMirror')
  await paper.click()
  await page.keyboard.type('It was a good one.')
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
  const entries = () =>
    [...server.data.account(me.id).rows.values()].filter(({ table }) => table === 'journal_entries')
  await expect.poll(() => entries().length, { timeout: 15_000 }).toBe(1)
  expect(entries()[0]?.row).toMatchObject({
    kind: 'reflection',
    title: 'My week, 21 – 27 December',
    plain_text: 'It was a good one.',
    day: SUNDAY,
  })
})

test('an address of a new entry with a week that makes no sense is an ordinary new entry', async ({
  page,
  openApp,
}) => {
  await openApp(page, [])
  await page.goto('/journal/new?week=2026-02-31')
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('')
  expect(page.url()).not.toContain('week')
})

test('with the journal locked the wins stay hidden, and the rest is there', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveFullWeek({ server, me })
  await openApp(page, HABITS)
  await setPin(page)
  await at(page, '/review')
  await expect(page.getByText('1 of 3')).toBeVisible()
  await next(page)
  await expect(title(page, 'Pray')).toBeVisible()
  await next(page)
  await expect(title(page, 'Due next week')).toBeVisible()
  expect(await page.content()).not.toContain('Called my brother')
  // The faces are not journal text.
  await at(page, '/progress')
  await expect(page.getByRole('slider', { name: 'Mood by day' })).toBeVisible()
  expect(await page.content()).not.toContain('Called my brother')
  // Writing about it asks for the PIN first, and then still knows the week.
  await at(page, '/review')
  await next(page)
  await next(page)
  await button(page, 'Write about it').click()
  await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
})

test('late ticks still count on the days after', async ({ page, openApp, server, me }) => {
  saveTasks({ server, me }, [{ title: 'Call home', done: 1 }])
  const done = [2, 1, 0, -1, -2]
  await openApp(page, [{ id: habitId(1), name: 'Read', age: 30, done }])
  await at(page, `/?day=${SUNDAY}`, '09:00', MONDAY)
  await page.getByRole('main').getByRole('button', { name: /^Read/ }).click()
  await goTo(page, 'Progress')
  await expect(card(page)).toContainText('7 done')
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('works from start to end without a connection', async ({
    page,
    context,
    openApp,
    server,
    me,
  }) => {
    saveFullWeek({ server, me })
    await openApp(page, HABITS)
    await at(page)
    await expect(card(page)).toBeVisible()
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await card(page).getByRole('link').click()
    for (let n = 0; n < 3; n++) await next(page)
    await button(page, 'Write about it').click()
    await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(/^My week/)
  })
})

test('the keyboard alone goes through it', async ({ page, openApp, server, me, isMobile }) => {
  test.skip(isMobile, 'a desktop has the keyboard')
  saveFullWeek({ server, me })
  await openApp(page, HABITS)
  await at(page)
  const link = card(page).getByRole('link')
  await expect(link).toBeVisible()
  for (let n = 0; n < 40; n++) {
    if (await link.evaluate((node) => node === document.activeElement)) break
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await expect(title(page, '19 done')).toBeVisible()
  await button(page, 'Next').focus()
  for (const name of ['Pray', 'Your wins', 'Due next week']) {
    // A second tap right after the first is taken for part of it, and a key isn't.
    await page.keyboard.press('Enter')
    await expect(title(page, name)).toBeFocused()
    await page.keyboard.press('Tab')
  }
  await expect(button(page, 'Done')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  expect(daysAgo(0)).toBe('2026-12-23')
})
