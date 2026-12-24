import { rowsOf } from '../phone'
import { signedOutTest } from '../signed-in'
import {
  button,
  expect,
  field,
  made,
  press,
  profileOf,
  Q,
  reopen,
  test,
  title,
  write,
} from './open'

test('closing the app halfway brings back the step and the words', async ({ page, open }) => {
  await open()
  await press(page, 'Mental')
  await reopen(page)
  await expect(button(page, 'Mental')).toHaveAttribute('aria-pressed', 'true')
  await press(page, 'Next')
  await field(page).pressSequentially('sleep under the st')
  await reopen(page)
  await expect(title(page, Q.goal)).toBeVisible()
  await expect(field(page)).toHaveValue('sleep under the st')
  await write(page, Q.goal, 'sleep under the stars')
  await press(page, 'Next')
  await page.getByRole('radio', { name: 'Afternoon' }).check()
  await field(page).pressSequentially('Look u')
  await reopen(page, '/goals')
  await expect(title(page, Q.habit)).toBeVisible()
  await expect(field(page)).toHaveValue('Look u')
  await expect(page.getByRole('radio', { name: 'Afternoon' })).toBeChecked()
  // The way back is there after a restart too.
  await page.goBack()
  await expect(title(page, Q.goal)).toBeVisible()
  await press(page, 'Next')
  await write(page, Q.habit, 'Look up')
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()
  await reopen(page)
  await button(page, /^Look up/).click()
  await expect(title(page, Q.end)).toBeVisible()
  await reopen(page)
  await expect(title(page, Q.end)).toBeVisible()
  expect(await made(page)).toMatchObject({ goals: ['Sleep under the stars'], habits: ['Look up'] })

  // Day one is over the next day.
  await page.clock.setFixedTime('2026-12-24T09:00:00')
  await reopen(page)
  await expect(title(page, 'Today')).toBeVisible()
})

test('without a connection from the second step on', async ({ page, open, server, me }) => {
  await open()
  await press(page, 'Career')
  await press(page, 'Next')
  await expect(title(page, Q.goal)).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.context().setOffline(true)
  server.down = true
  await write(page, Q.goal, 'lead a team')
  await press(page, 'Next')
  await write(page, Q.habit, 'Thank someone')
  await press(page, 'Next')
  await expect(title(page, Q.start)).toBeVisible()
  await button(page, /^Thank someone/).click()
  await expect(title(page, Q.end)).toBeVisible()
  await press(page, 'Open today')
  await expect(button(page, /^Thank someone/)).toHaveAttribute('aria-pressed', 'true')
  const rows = () => [...server.data.account(me.id).rows.values()].map(({ table }) => table)
  expect(rows()).not.toContain('goals')

  server.down = false
  await page.context().setOffline(false)
  await expect.poll(rows).toEqual(expect.arrayContaining(['goals', 'habits', 'habit_logs']))
  await expect.poll(() => profileOf(server, me)?.onboarding_done_at).toBeTruthy()
})

test('an error while saving is said on the step, and keeps the words', async ({ page, open }) => {
  await open()
  await press(page, 'Skip')
  await write(page, Q.goal, 'see the sea')
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = IDBObjectStore.prototype.add = () => {
      Object.assign(IDBObjectStore.prototype, { add, put })
      throw new DOMException('No room left', 'QuotaExceededError')
    }
    // The screen says it. The test only listens for what nobody expects.
    console.error = () => {}
  })
  await press(page, 'Next')
  await expect(page.getByRole('alert')).toHaveText('That couldn’t be saved. Try again.')
  await expect(field(page)).toHaveValue('see the sea')
  expect((await made(page)).goals).toEqual([])
  await press(page, 'Next')
  await expect(title(page, Q.habit)).toBeVisible()
  expect((await made(page)).goals).toEqual(['See the sea'])
})

signedOutTest('no connection right after signing up', async ({ page, server }) => {
  await page.goto('/')
  await press(page, 'Use email')
  await press(page, 'New here? Create an account')
  await page.getByLabel('Email').fill('new@example.com')
  await page.getByRole('textbox', { name: 'Password' }).fill('long enough')
  await press(page, 'Create account')
  await expect(title(page, 'Check your email')).toBeVisible()
  await page.getByRole('textbox', { name: 'Code' }).fill(server.auth.emails[0]?.code ?? '')
  // The code still gets through, and the first sync doesn't.
  let connect = () => {}
  server.hold = new Promise<void>((done) => {
    connect = done
  })
  await press(page, 'Confirm')
  await expect(title(page, 'Getting your things')).toBeVisible()
  server.down = true
  connect()
  await expect(page.getByText('It goes on by itself.')).toBeVisible()
  await expect(button(page, 'Try again')).toBeVisible()
  await expect(button(page, 'Sign out')).toHaveCount(0)
  await press(page, 'Start anyway')

  await expect(title(page, Q.areas)).toBeVisible()
  await press(page, 'Relationships')
  await press(page, 'Next')
  await write(page, Q.goal, 'call home more')
  await press(page, 'Next')
  await press(page, 'Not now')
  await expect(title(page, 'Today')).toBeVisible()
  await reopen(page)
  await expect(title(page, 'Today')).toBeVisible()

  server.down = false
  await reopen(page)
  await expect(title(page, 'Today')).toBeVisible()
  await expect.poll(async () => rowsOf(page, 'outbox')).toEqual([])
  expect((await made(page)).goals).toEqual(['Call home more'])
})

signedOutTest(
  'without a connection, someone who only signs in waits for their things',
  async ({ page, server }) => {
    server.auth.addUser('old@example.com', 'secret words')
    await page.goto('/')
    await press(page, 'Use email')
    await page.getByLabel('Email').fill('old@example.com')
    await page.getByRole('textbox', { name: 'Password' }).fill('secret words')
    let connect = () => {}
    server.hold = new Promise<void>((done) => {
      connect = done
    })
    await press(page, 'Sign in')
    await expect(title(page, 'Getting your things')).toBeVisible()
    server.down = true
    connect()
    await expect(button(page, 'Sign out')).toBeVisible()
    await expect(button(page, 'Start anyway')).toHaveCount(0)
  },
)
