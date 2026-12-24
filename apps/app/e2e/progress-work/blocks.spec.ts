import type { Page } from '@playwright/test'
import { goTo } from '../signed-in'
import {
  block,
  daysAgo,
  expect,
  GOALS,
  goalId,
  openProgress,
  saveMoods,
  saveTasks,
  seeAll,
  test,
} from './open'

test.beforeEach(({ page }) => seeAll(page))

const goalNames = (page: Page) =>
  block(page, 'Goals').getByRole('list', { name: 'Goals in progress' }).getByRole('link')
const dates = (page: Page) =>
  block(page, 'Goals').getByRole('list', { name: 'Coming up' }).getByRole('link')

test('says what fills each block while there is nothing in it', async ({ page, openApp }) => {
  await openApp(page, [], '/progress')
  const words = {
    Goals: 'A goal shows its line here once its first step is done.',
    Tasks: 'Tasks you finish show up here.',
    Mood: 'Your evening check-in puts a face here for each day.',
  }
  for (const [name, line] of Object.entries(words)) {
    await expect(block(page, name).getByText(line)).toBeVisible()
  }
  await openProgress(page, 'month', '2026-10-10')
  for (const name of Object.keys(words)) {
    await expect(block(page, name).getByText('Nothing from this time.')).toBeVisible()
  }
})

test('goals say how far they moved in a week, a month and a year', async ({ page, openGoals }) => {
  await openGoals(page, GOALS, '/progress')
  // Moved furthest first. What went down is said as plainly.
  await expect(goalNames(page)).toHaveText([
    /^Run a half marathon.*\+12%$/,
    /^Finish the course\+3%$/,
    /^Learn to sing−14%$/,
  ])
  await openProgress(page, 'month')
  await expect(goalNames(page)).toHaveText([/course\+31%$/, /\+26%$/, /−14%$/])
  await openProgress(page, 'year')
  await expect(goalNames(page)).toHaveText([/course\+71%$/, /\+48%$/, /\+20%$/])
  // November: from 10% to 22%, from 5% to 34%, and from nothing to 40%.
  await openProgress(page, 'month', '2026-11-15')
  await expect(goalNames(page)).toHaveText([/course\+40%$/, /sing\+34%$/, /\+12%$/])
  await expect(dates(page)).toHaveCount(0)
  await goalNames(page).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Finish the course' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('radio', { name: 'Month' })).toBeChecked()
  await expect(goalNames(page)).toHaveCount(3)
})

test('each line tells the exact number of a day', async ({ page, openGoals }) => {
  await openGoals(page, GOALS, '/progress?unit=month')
  const line = page.getByRole('slider', { name: 'Progress of Learn to sing' })
  await expect(line).toHaveAttribute('aria-valuetext', 'Today, 20%')
  await line.focus()
  await page.keyboard.press('Home')
  await expect(line).toHaveAttribute('aria-valuetext', '30 Nov, 34%')
  await page.keyboard.press('ArrowRight')
  await expect(line).toHaveAttribute('aria-valuetext', '21 Dec, 20%')
  await expect(block(page, 'Goals').getByText('21 Dec').first()).toBeVisible()
})

test('a goal that grew says so, and a completed one is celebrated', async ({ page, openGoals }) => {
  const id = goalId(1)
  await openGoals(page, [
    {
      id,
      title: 'Move house',
      area: 'personal',
      tasks: [{ title: 'Pack', status: 'done' }],
      line: [[9, 100]],
    },
    {
      id: goalId(2),
      title: 'Paint the kitchen',
      area: 'financial',
      status: 'completed',
      line: [[1, 90]],
    },
  ])
  await page.goto(`/goals/${id}`)
  await page.getByRole('button', { name: 'Add task', exact: true }).click()
  for (const title of ['Call the movers', 'Clean the old flat', 'Change the address']) {
    await page.keyboard.type(title)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('checkbox', { name: title }).last()).toBeVisible()
  }
  await openProgress(page)
  await expect(goalNames(page)).toHaveText([
    'Paint the kitchenCompleted on 23 December',
    /^Move house−75%, with 3 new steps$/,
  ])
})

test('dates of goals and milestones come soonest first, and a late one says so', async ({
  page,
  openGoals,
}) => {
  const more = Array.from({ length: 4 }, (_, n) => ({
    id: goalId(10 + n),
    title: `Later ${n}`,
    deadline: daysAgo(-100 - n),
  }))
  await openGoals(page, [...GOALS, ...more], '/progress')
  await expect(dates(page)).toHaveText([
    /First ten kilometres.*3 days late20 Dec$/,
    /Hand in the last paperFinish the courseTomorrow24 Dec$/,
    /Finish the courseIn 9 days/,
    /Run a half marathon.*In 6 weeks/,
    /Later 0/,
  ])
  await block(page, 'Goals').getByRole('button', { name: 'Show all 8' }).click()
  await expect(dates(page)).toHaveCount(8)
  await dates(page).nth(1).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Hand in the last paper' }),
  ).toBeVisible()
})

test('many goals start short, and all of them have their line', async ({ page, openGoals }) => {
  const many = Array.from({ length: 9 }, (_, n) => ({
    id: goalId(n + 1),
    title: `Goal ${n + 1}`,
    percent: 50 + n,
    line: [[5, 20] as [number, number], [1, 50 + n] as [number, number]],
  }))
  await openGoals(page, many, '/progress')
  await expect(goalNames(page)).toHaveCount(6)
  await expect(goalNames(page).first()).toHaveText(/^Goal 9\+38%$/)
  await block(page, 'Goals').getByRole('button', { name: 'Show all 9' }).click()
  await expect(goalNames(page)).toHaveCount(9)
  await expect(page.getByRole('slider', { name: /^Progress of Goal/ })).toHaveCount(9)
})

test('tasks are counted by the day, week and month they were finished', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveTasks({ server, me }, [
    { done: 0, due: 0 },
    { done: 0 },
    { done: 2, due: 3 },
    { done: 10, due: 8 },
    { done: 40, due: 41 },
    { cancelled: true, due: 1 },
    { title: 'Open' },
    { title: 'Open next week', due: -7 },
    { title: 'Late', due: 4 },
  ])
  await openApp(page, [], '/progress')
  const tasks = block(page, 'Tasks')
  const bar = (name: string | RegExp) => tasks.getByRole('radio', { name })
  await expect(bar('Mon 21 Dec, 1 finished')).toBeVisible()
  await expect(bar('Tue 22 Dec, 0 finished')).toBeVisible()
  await expect(bar('Today so far, 2 finished')).toBeVisible()
  await expect(tasks.getByRole('listitem')).toHaveText(['1 of 2On time', '3Open', '1Overdue'])
  await openProgress(page, 'month')
  await expect(bar(/^7\s?–\s?13 Dec, 1 finished$/)).toBeVisible()
  await expect(bar(/27 Dec so far, 3 finished$/)).toBeVisible()
  await expect(tasks.getByRole('listitem').first()).toHaveText('2 of 3On time')
  await openProgress(page, 'year')
  await expect(bar('November, 1 finished')).toBeVisible()
  await expect(bar('December so far, 4 finished')).toBeVisible()
  await expect(tasks.getByRole('listitem').first()).toHaveText('2 of 4On time')
  // Another time says that these two are as they are now.
  await openProgress(page, 'month', '2026-11-10')
  await expect(tasks.getByRole('listitem')).toHaveText([
    '0 of 1On time',
    '3Open now',
    '1Overdue now',
  ])
  await openProgress(page, 'month', '2026-08-10')
  await expect(tasks.getByText('None finished in this month.')).toBeVisible()
  await expect(tasks.getByRole('radio')).toHaveCount(0)
  await tasks.getByRole('link', { name: /Overdue/ }).click()
  await expect(page.getByRole('heading', { name: /^Overdue/ })).toBeVisible()
  await page.goBack()
  await expect(tasks.getByText('None finished in this month.')).toBeVisible()
})

test('a finished task changes the numbers while the screen is open', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveTasks({ server, me }, [{ title: 'Call home', due: 0 }])
  await openApp(page, [], '/goals/tasks')
  await page.getByRole('checkbox', { name: 'Call home' }).click()
  await goTo(page, 'Progress')
  await expect(block(page, 'Tasks').getByRole('listitem')).toHaveText([
    '1 of 1On time',
    '0Open',
    '0Overdue',
  ])
})

test('faces stand on their days, and days without one are gaps', async ({
  page,
  openApp,
  server,
  me,
}) => {
  saveMoods({ server, me }, { 1: 4, 2: 1, 9: 5, 30: 5, 31: 3 })
  await openApp(page, [], '/progress')
  const mood = block(page, 'Mood')
  const slider = mood.getByRole('slider', { name: 'Mood by day' })
  await expect(mood.getByText('Checked in on 2 of 2 days')).toBeVisible()
  await expect(slider).toHaveAttribute('aria-valuetext', 'Tuesday 22 December, good')
  await slider.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Monday 21 December, awful')
  await page.keyboard.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Sunday 27 December, still ahead')
  await openProgress(page, 'month')
  // Since the 1st, because the first one ever was in November.
  await expect(mood.getByText('Checked in on 3 of 22 days')).toBeVisible()
  await mood.getByText('16', { exact: true }).click()
  await expect(slider).toHaveAttribute('aria-valuetext', 'Wednesday 16 December, no check-in')
  await openProgress(page, 'year')
  await expect(mood.getByRole('listitem')).toHaveText([
    'great2 days',
    'good1 day',
    'okay1 day',
    'bad0 days',
    'awful1 day',
  ])
  await expect(mood.getByText('Checked in on 5 of 31 days')).toBeVisible()
  await expect(mood).not.toContainText(/average/i)
  await openProgress(page, 'week', '2026-12-08')
  await expect(mood.getByText('Nothing from this time.')).toBeVisible()
})

test('every block says how it counts', async ({ page, openGoals, server, me }) => {
  saveTasks({ server, me }, [{ done: 0 }])
  saveMoods({ server, me }, { 1: 4 })
  await openGoals(page, GOALS, '/progress')
  for (const [name, words] of [
    ['Goals', /less the one it started with/],
    ['Tasks', /on the day you finished it/],
    ['Mood', /out of the days that have ended/],
  ] as const) {
    await block(page, name).getByRole('button', { name: 'How is this counted?' }).click()
    await expect(block(page, name).getByText(words)).toBeVisible()
  }
})

test.describe('offline', () => {
  // The browser itself logs each request that can't leave. That is no mistake of the app.
  test.use({ watched: undefined })

  test('counts without a connection', async ({ page, context, openGoals, server, me }) => {
    saveMoods({ server, me }, { 1: 4 })
    await openGoals(page, GOALS)
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)
    await goTo(page, 'Progress')
    await expect(goalNames(page)).toHaveCount(3)
    await expect(block(page, 'Mood').getByText('Checked in on 1 of 1 day')).toBeVisible()
  })
})
