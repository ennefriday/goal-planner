// biome-ignore-all lint: a tool, not a test. It takes the pictures of the app that the landing page shows:
//   SHOTS=<folder> npx playwright test e2e/landing
//   pnpm --filter @goalwren/landing images <folder>
// Without SHOTS it does nothing. The second line makes the page's pictures of them, in the sizes that it needs.
import { fixedId } from '../../../../packages/data/src/ids'
import { daysAgo, expect, habitId, settled, TODAY, test } from '../habits/open'

test.skip(!process.env.SHOTS)
test.use({ deviceScaleFactor: 2 })
const OUT = process.env.SHOTS ?? ''
const AREAS = [
  ['Health and fitness', 'heart-pulse', 'health'],
  ['Education', 'graduation-cap', 'education'],
  ['Career', 'briefcase', 'career'],
  ['Business', 'store', 'business'],
  ['Financial', 'wallet', 'financial'],
  ['Relationships', 'users', 'relationships'],
  ['Spiritual', 'flame', 'spiritual'],
  ['Mental', 'brain', 'mental'],
  ['Personal', 'user', 'personal'],
  ['Others', 'shapes', 'others'],
] as const
const HABITS: [string, number, string, number, Record<string, unknown>?][] = [
  ['Wake up', 8, '06:00', 0.93],
  ['Drink water', 0, '06:15', 0.9],
  ['Read 20 minutes', 1, '07:30', 0.8],
  ['Pray', 6, '12:00', 0.94],
  ['Run', 0, '18:00', 0.86, { type: 'weekdays', weekdays: [1, 3, 5] }],
  ['Call Mum', 5, '19:00', 0.7],
  ['Write down what I spend', 4, '20:30', 0.76],
]

function life(server: any, me: { id: string }, doneToday: number) {
  const changes: any[] = []
  const add = (table: string, fields: any, row_id: string = crypto.randomUUID()) => {
    changes.push({
      id: crypto.randomUUID(),
      table,
      row_id,
      edited_at: `${TODAY}T05:00:00Z`,
      fields,
    })
    return row_id
  }
  let at = 11
  const roll = () => (at = (at * 1_103_515_245 + 12_345) % 2_147_483_648) / 2_147_483_648
  const areas = AREAS.map(([name, icon, color], sort) =>
    add('categories', { name, icon, color, sort, is_default: true }),
  )
  const run = add(
    'goals',
    {
      title: 'Run 10 km',
      why: 'To finish the city race with my sister',
      category_id: areas[0],
      status: 'in_progress',
      start_date: daysAgo(96),
      target_date: '2027-03-14',
      sort: 0,
    },
    habitId(900),
  )
  const exam = add('goals', {
    title: 'Pass my exam',
    category_id: areas[1],
    status: 'in_progress',
    start_date: daysAgo(70),
    target_date: '2027-04-20',
    sort: 1,
  })
  const house = add('goals', {
    title: 'Save for a house',
    category_id: areas[4],
    status: 'in_progress',
    progress_mode: 'number',
    number_start: 0,
    number_target: 500000,
    number_unit: 'naira',
    sort: 2,
  })
  add('goal_updates', {
    goal_id: house,
    value: 175000,
    day: daysAgo(4),
    at: `${daysAgo(4)}T10:00:00Z`,
  })
  add('goals', {
    title: 'Call home more often',
    category_id: areas[5],
    status: 'in_progress',
    progress_mode: 'manual',
    manual_progress: 60,
    sort: 3,
  })
  const ms = (goal_id: string, title: string, status: string, due: number, sort: number) =>
    add('milestones', {
      goal_id,
      title,
      status,
      due_date: daysAgo(-due),
      sort,
      completed_at: status === 'completed' ? `${daysAgo(20)}T10:00:00Z` : null,
    })
  ms(run, 'Run 3 km without stopping', 'completed', -40, 0)
  ms(run, 'Run 5 km', 'completed', -12, 1)
  ms(run, 'Run 8 km', 'in_progress', 30, 2)
  ms(run, 'Race day', 'not_started', 81, 3)
  ms(exam, 'Finish the mathematics syllabus', 'completed', -8, 0)
  ms(exam, 'Sit 10 mock exams', 'in_progress', 60, 1)
  ms(exam, 'Final revision', 'not_started', 100, 2)
  const done = (yes: boolean, h: string) =>
    yes
      ? { status: 'done', completed_day: TODAY, completed_at: `${TODAY}T${h}:00Z` }
      : { status: 'todo' }
  add('tasks', {
    title: 'Buy running shoes',
    goal_id: run,
    due_date: TODAY,
    due_time: '10:00',
    sort: 0,
    ...done(doneToday > 2, '10:00'),
  })
  add('tasks', {
    title: 'Past questions: algebra',
    goal_id: exam,
    due_date: daysAgo(-1),
    sort: 1,
    status: 'todo',
  })
  add('tasks', {
    title: 'Book a dentist',
    category_id: areas[0],
    due_date: daysAgo(-3),
    sort: 2,
    status: 'todo',
  })
  add('tasks', {
    title: 'Sign up for the race',
    goal_id: run,
    due_date: daysAgo(-7),
    sort: 3,
    status: 'todo',
  })
  HABITS.forEach(([name, area, time, share, schedule = { type: 'daily' }], n) => {
    const id = habitId(n + 1)
    const starts_on = daysAgo(330)
    add(
      'habits',
      {
        name,
        kind: 'tick',
        category_id: areas[area],
        sort: n,
        goal_id: name === 'Run' ? run : null,
      },
      id,
    )
    add(
      'habit_schedules',
      { habit_id: id, starts_on, ...schedule },
      fixedId('habit_schedules', id, starts_on),
    )
    add('habit_times', { habit_id: id, time })
    const days = schedule.weekdays as number[] | undefined
    for (let ago = 330; ago >= 0; ago--) {
      const day = daysAgo(ago)
      if (days && !days.includes(new Date(day).getUTCDay())) continue
      if (
        ago === 0
          ? n >= doneToday
          : roll() > share + 0.12 * Math.sin((ago + n * 40) / 25) && ago > 24 - n
      )
        continue
      add('habit_logs', { habit_id: id, day, done: true }, fixedId('habit_logs', id, day))
    }
  })
  for (let ago = 200; ago > 0; ago--) {
    if (roll() < 0.6)
      add('check_ins', {
        day: daysAgo(ago),
        mood: 2 + Math.floor(roll() * 4),
        evening_at: `${daysAgo(ago)}T20:00:00Z`,
      })
    if (roll() < 0.4) {
      const day = daysAgo(ago)
      add('tasks', {
        title: `Task ${ago}`,
        status: 'done',
        category_id: areas[Math.floor(roll() * 10)],
        completed_day: day,
        completed_at: `${day}T10:00:00Z`,
      })
    }
  }
  const routine = add('routines', {
    name: 'Morning',
    time: '06:00',
    starts_on: daysAgo(60),
    type: 'daily',
    sort: 0,
  })
  ;['Wake up', 'Drink water', 'Stretch', 'Plan the day'].forEach((title, sort) =>
    add(
      'routine_steps',
      sort < 2
        ? { routine_id: routine, habit_id: habitId(sort + 1), sort }
        : { routine_id: routine, title, sort },
    ),
  )
  const entry = (day: string, title: string, text: string, mood: number) =>
    add('journal_entries', {
      day,
      kind: 'daily',
      title,
      mood,
      plain_text: text,
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] },
    })
  entry(
    TODAY,
    'Went anyway',
    'Nearly skipped the run. Went anyway, slowly. Tomorrow I’ll put my shoes by the door.',
    4,
  )
  entry(
    daysAgo(1),
    'Algebra, finally',
    'The third past question made sense today. Mum laughed when I told her.',
    5,
  )
  entry(daysAgo(3), 'A slow Sunday', 'Slept late. Read on the balcony until the light went.', 3)
  const answer = server.data.apply(me.id, changes)
  if (!answer.ok) throw new Error(JSON.stringify(answer.failed.slice(0, 5)))
}

const STEPS: [string, number, string][] = [
  ['day-0', 0, '05:58'],
  ['day-1', 1, '06:02'],
  ['day-2', 2, '06:16'],
  ['day-3', 3, '07:52'],
  ['day-4', 4, '12:06'],
  ['day-5', 5, '18:40'],
  ['day-6', 6, '19:20'],
  ['day-7', 7, '20:34'],
]
type Shot = {
  name: string
  path: string
  done: number
  at: string
  phone?: boolean
  desk?: boolean
  act?: (page: any) => Promise<void>
}
const close = async (page: any) => {
  const x = page
    .getByRole('main')
    .getByRole('button', { name: /^(Put away|Hide|Close)/ })
    .first()
  if (await x.isVisible().catch(() => false)) await x.click()
  await page.waitForTimeout(400)
  const toast = page.locator('[data-toast]').getByRole('button').last()
  if (await toast.isVisible().catch(() => false)) await toast.click()
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
}
const year = async (page: any) => {
  await page.getByRole('main').getByText('Year', { exact: true }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /All habits/ }).click()
  await page.getByText('Drink water', { exact: true }).last().click()
  await page.waitForTimeout(600)
  await page.evaluate(() => {
    const r = [...document.querySelectorAll('section,[role=region]')].find(
      (e) => /The year/.test(e.textContent ?? '') && e.getBoundingClientRect().height < 700,
    )
    r?.scrollIntoView({ block: 'start' })
    scrollBy(0, -24)
  })
}
const SHOTS: Shot[] = [
  ...STEPS.map(([name, done, at]) => ({ name, path: '/', done, at, phone: true, act: close })),
  { name: 'evening', path: '/', done: 7, at: '20:45', phone: true },
  { name: 'goal', path: `/goals/${habitId(900)}`, done: 3, at: '12:20', phone: true },
  { name: 'goals', path: '/goals', done: 3, at: '12:20', phone: true },
  { name: 'habit', path: `/habits/${habitId(2)}`, done: 7, at: '20:45', phone: true },
  { name: 'calendar', path: '/calendar', done: 3, at: '12:20', phone: true },
  { name: 'year', path: '/progress', done: 7, at: '20:45', phone: true, act: year },
  { name: 'today', path: '/', done: 4, at: '12:20', desk: true, act: close },
  {
    name: 'search',
    path: '/',
    done: 4,
    at: '12:20',
    desk: true,
    act: async (page) => {
      await close(page)
      await page.keyboard.press('Control+k')
      await page.getByRole('combobox', { name: 'Search' }).fill('run')
      await page.waitForTimeout(500)
    },
  },
]
for (const theme of ['light', 'dark'] as const)
  for (const { name, path, done, at, phone, desk, act } of SHOTS)
    test(`${name} ${theme}`, async ({ page, server, me, isMobile }) => {
      test.skip(isMobile ? !phone : !desk)
      await page.setViewportSize(
        isMobile ? { width: 390, height: 844 } : { width: 1240, height: 780 },
      )
      await page.emulateMedia({ colorScheme: theme })
      life(server, me, done)
      await page.clock.setSystemTime(`${TODAY}T${at}:00`)
      await page.goto(path)
      await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible()
      await page.waitForTimeout(3500)
      await expect(page.getByText('Syncing')).toHaveCount(0, { timeout: 20000 })
      if (name !== 'year')
        await expect(page.locator('main .animate-wait')).toHaveCount(0, { timeout: 15000 })
      await page.waitForTimeout(500)
      await act?.(page)
      await page.waitForTimeout(700)
      await settled(page)
      await page.screenshot({ path: `${OUT}/${isMobile ? 'p' : 'd'}-${name}-${theme}.png` })
    })
