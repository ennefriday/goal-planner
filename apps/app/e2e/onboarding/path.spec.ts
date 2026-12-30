import type { Page } from '@playwright/test'
import { rowsOf } from '../phone'
import {
  button,
  expect,
  field,
  made,
  press,
  Q,
  reopen,
  skip,
  TODAY,
  test,
  title,
  write,
} from './open'

const idea = (page: Page, name: string) => page.getByRole('listitem').getByRole('button', { name })
const steps = (page: Page) => page.getByRole('progressbar', { name: 'Welcome' })

test('from nothing to day one', async ({ page, open, server, me }) => {
  await open()
  await expect(page).toHaveURL('/welcome')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(button(page, 'Next')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('list').getByRole('button')).toHaveCount(10)

  // Three at most, and one can be swapped.
  for (const name of ['Health and fitness', 'Education', 'Mental', 'Career'])
    await press(page, name)
  await expect(page.getByRole('status')).toHaveText('That’s three. Tap one to swap it.')
  await expect(button(page, 'Career')).toHaveAttribute('aria-pressed', 'false')
  await press(page, 'Education')
  await press(page, 'Career')
  await expect(button(page, 'Career')).toHaveAttribute('aria-pressed', 'true')
  await press(page, 'Next')

  await expect(title(page, Q.goal)).toBeFocused()
  await expect(steps(page)).toHaveAttribute('aria-valuetext', 'Step 2 of 5')
  // One example for each area that was chosen, in the order of tapping.
  await expect(page.getByRole('listitem')).toHaveText([
    'run 5 km without stopping',
    'fill a notebook with my own thoughts',
    'give a talk without reading my notes',
  ])
  await idea(page, 'fill a notebook').click()
  await expect(field(page)).toHaveValue('fill a notebook with my own thoughts')
  await expect(page.getByRole('radio', { name: 'Mental' })).toBeChecked()
  await idea(page, 'run 5 km').click()
  // It can be changed after it was taken.
  await write(page, Q.goal, 'run 10 km without stopping')
  await expect(idea(page, 'run 5 km')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('radio', { name: 'Health and fitness' })).toBeChecked()
  await field(page).press('Enter')

  await expect(title(page, Q.habit)).toBeVisible()
  await expect(page.getByText('Run 10 km without stopping')).toBeVisible()
  await idea(page, 'Walk around the block').click()
  // The example brings a time that suits it.
  await expect(page.getByRole('radio', { name: 'Morning' })).toBeChecked()
  await expect(page.getByRole('status')).toHaveText('Every day at 7:00')
  // One that the user chose stays.
  await page.getByRole('radio', { name: 'Evening' }).check()
  await idea(page, 'Take the stairs').click()
  await expect(page.getByRole('radio', { name: 'Evening' })).toBeChecked()
  await press(page, 'Next')

  await expect(title(page, Q.start)).toBeVisible()
  const tile = button(page, /^Take the stairs/)
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
  await expect(button(page, 'Later today')).toBeVisible()
  await tile.click()
  await expect(title(page, Q.end)).toBeFocused()
  await expect(page.getByRole('definition')).toHaveText([
    'Run 10 km without stopping',
    'Take the stairs',
  ])
  await expect(page.getByText('Every day at 20:00, done today')).toBeVisible()
  // The browser gives no reminders, so none is offered.
  await expect(button(page, /^Remind me/)).toHaveCount(0)
  await press(page, 'Open today')

  await expect(title(page, 'All done today')).toBeVisible()
  await expect(page).toHaveURL('/')
  await expect(button(page, /^Take the stairs/)).toHaveAttribute('aria-pressed', 'true')
  expect(await made(page)).toEqual({
    goals: ['Run 10 km without stopping'],
    habits: ['Take the stairs'],
    ticks: [TODAY],
  })
  const saved = server.data.account(me.id)
  await expect.poll(() => [...saved.rows.values()].some((r) => r.table === 'habit_logs')).toBe(true)
  // When this device was last used goes along with the next sync. It doesn't start one.
  await expect
    .poll(async () => (await rowsOf(page, 'outbox')).filter(({ table }) => table !== 'devices'))
    .toEqual([])
  // It is in the area's colour, through the goal.
  const [goal] = await rowsOf(page, 'goals')
  const area = (await rowsOf(page, 'categories')).find(({ id }) => id === goal?.categoryId)
  expect(area).toMatchObject({ color: 'health', name: 'Health and fitness' })

  await reopen(page)
  await expect(title(page, 'All done today')).toBeVisible()
})

test('Enter in the field counts at once, however new the step is', async ({ page, open }) => {
  await open()
  await skip(page, Q.areas)
  await write(page, Q.goal, 'see the sea')
  await field(page).press('Enter')
  await expect(title(page, Q.habit)).toBeVisible()
})

test('skipping everything', async ({ page, open }) => {
  await open()
  for (const name of [Q.areas, Q.goal, Q.habit]) {
    await expect(title(page, name)).toBeVisible()
    await press(page, 'Skip')
  }
  // Without a habit there is nothing to start.
  await expect(title(page, Q.empty)).toBeVisible()
  await expect(page.getByText('Add your first thing whenever you like.')).toBeVisible()
  await press(page, 'Open today')
  await expect(page.getByText('Start with one small habit.')).toBeVisible()
  expect(await made(page)).toEqual({ goals: [], habits: [], ticks: [] })
  await reopen(page)
  await expect(title(page, 'Today')).toBeVisible()
})

test('"Not now" from each step keeps what was done, and nothing half-typed', async ({
  page,
  open,
  server,
  me,
}) => {
  const forward = [
    () => press(page, 'Skip'),
    async () => {
      await write(page, Q.goal, 'see the sea')
      await press(page, 'Next')
    },
    async () => {
      await write(page, Q.habit, 'Walk')
      await press(page, 'Next')
    },
  ]
  for (const [count, name] of [Q.areas, Q.goal, Q.habit, Q.start].entries()) {
    // As if the account were new each time: everything goes, on the server and here.
    await page.goto('/icon.svg')
    server.data.account(me.id).rows.clear()
    await page.evaluate(async () => {
      for (const { name = '' } of await indexedDB.databases()) {
        await new Promise((done) => {
          indexedDB.deleteDatabase(name).onsuccess = done
        })
      }
    })
    server.save(me, 'profiles', { onboarding_done_at: null }, me.id)
    await open()
    for (const go of forward.slice(0, count)) await go()
    await expect(title(page, name)).toBeVisible()
    if (count === 1 || count === 2) await field(page).fill('half a')
    await press(page, 'Not now')
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
    await expect(page).toHaveURL('/')
    const { goals, habits } = await made(page)
    expect(goals).toEqual(count > 1 ? ['See the sea'] : [])
    expect(habits).toEqual(count > 2 ? ['Walk'] : [])
    await reopen(page)
    await expect(title(page, 'Today')).toBeVisible()
  }
})

test('back and forward changes the same goal and habit', async ({ page, open }) => {
  await open()
  await press(page, 'Spiritual')
  await press(page, 'Next')
  await write(page, Q.goal, 'see the sea')
  await press(page, 'Next')
  await write(page, Q.habit, 'Walk')
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()

  await press(page, 'Back')
  await expect(field(page)).toHaveValue('Walk')
  // The phone's own back button does the same, once the step is out of the browser's history.
  const inHistory = () => page.evaluate(() => history.state.goalwrenSheets)
  await expect.poll(inHistory).toBe(2)
  await page.goBack()
  await expect(title(page, Q.goal)).toBeVisible()
  await expect(field(page)).toHaveValue('see the sea')
  await expect.poll(inHistory).toBe(1)
  // Until the step's own entry is taken out again, a second one in the same moment would be lost.
  await page.waitForTimeout(100)
  await page.goBack()
  await expect(button(page, 'Spiritual')).toHaveAttribute('aria-pressed', 'true')
  await press(page, 'Next')
  await write(page, Q.goal, 'live by the sea')
  await press(page, 'Next')
  await expect(field(page)).toHaveValue('Walk')
  await write(page, Q.habit, 'Walk on the beach')
  await press(page, 'Next')
  await expect(button(page, /^Walk on the beach/)).toBeVisible()
  expect(await made(page)).toMatchObject({
    goals: ['Live by the sea'],
    habits: ['Walk on the beach'],
  })

  // With the words taken out, they go too.
  await press(page, 'Back')
  await write(page, Q.habit, '')
  await press(page, 'Skip')
  await expect(title(page, Q.empty)).toBeVisible()
  expect(await made(page)).toMatchObject({ goals: ['Live by the sea'], habits: [] })
})

test('a tick by mistake can be taken back, and later is fine too', async ({ page, open }) => {
  await open()
  await skip(page, Q.areas)
  await skip(page, Q.goal)
  await write(page, Q.habit, 'Read')
  await press(page, 'Next')
  const tile = button(page, /^Read/)
  await tile.click()
  // Not `click`, which waits until the first tap has stopped moving.
  await tile.dispatchEvent('click')
  await page.waitForTimeout(1200)
  await expect(title(page, Q.start)).toBeVisible()
  await expect(tile).toHaveAttribute('aria-pressed', 'false')

  await tile.click()
  await expect(title(page, Q.end)).toBeVisible()
  await press(page, 'Back')
  await expect(tile).toHaveAttribute('aria-pressed', 'true')
  await tile.click()
  await press(page, 'Later today')
  await expect(title(page, Q.end)).toBeVisible()
  await expect(page.getByText('Every day', { exact: true })).toBeVisible()
  await press(page, 'Open today')
  await expect(tile).toHaveAttribute('aria-pressed', 'false')
  expect((await made(page)).ticks).toEqual([])
})

test('long words, line breaks and other scripts', async ({ page, open }) => {
  const words = 'أتعلم العزف على العود مع جدي في كل صيف'
  const long = `学会${'弹吉他'.repeat(40)}`
  await open()
  await press(page, 'Skip')
  await write(page, Q.goal, 'x'.repeat(301))
  await press(page, 'Next')
  await expect(page.getByRole('alert')).toHaveText('Keep it under 300 characters')
  await expect(field(page)).toHaveAccessibleDescription('Keep it under 300 characters')
  await expect(field(page)).toHaveValue('x'.repeat(301))
  await write(page, Q.goal, `One day I’ll\n ${words}`)
  await press(page, 'Next')
  await write(page, Q.habit, long)
  await press(page, 'Next')
  await expect(button(page, new RegExp(`^${long}`))).toBeVisible()
  await press(page, 'Later today')
  await expect(page.getByRole('definition')).toHaveText([words, long])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  )
  await press(page, 'Open today')
  expect(await made(page)).toMatchObject({ goals: [words], habits: [long] })
})
