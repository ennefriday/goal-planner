import type { Page } from '@playwright/test'
import { addHabit, onAndroid, type PhoneOptions, PRAY, rowsOf } from '../phone'
import { openPage } from '../settings/open'
import { expect, signIn, test, welcomed } from '../signed-in'

// Noon in Lagos, on a Wednesday.
const NOON = new Date('2026-12-23T11:00:00Z')
const LAST_EVENING = Date.parse('2026-12-29T19:00:00Z')
test.use({ timezoneId: 'Africa/Lagos', locale: 'en-GB' })

const section = (page: Page) => page.getByRole('region', { name: 'Notifications', exact: true })
const last = (page: Page) =>
  page.evaluate(() => {
    const all = Object.values(window.phone.records)
    const [one] = all.sort((a, b) => b.extra.at.localeCompare(a.extra.at))
    return one && `${one.extra.at.slice(5, 16)} ${one.title}`
  })
/** Waits until the phone reminds about the habit, so that it is in the plan that goes to the server. */
const isPlanned = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => Object.values(window.phone.records).map(({ title }) => title)))
    .toContain('Pray')
const hears = (page: Page) => page.evaluate(() => window.phone.hears())
const address = (page: Page) => page.evaluate(() => localStorage.getItem('phone.address'))

/** The user goes to another app, and comes back. */
async function show(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate((state) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
}

async function openPhone(page: Page, options: PhoneOptions = { pushToken: 'address-1' }) {
  await page.clock.setSystemTime(NOON)
  await onAndroid(page, options)
  await page.goto('/settings/reminders')
  await expect(section(page)).toBeVisible()
}

test.describe('the days after the phone’s own seven', () => {
  test('go to the server as the app is put away, and then it is the server that says when it is over', async ({
    page,
    server,
    me,
  }) => {
    await openPhone(page)
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await isPlanned(page)
    await expect.poll(() => last(page)).toBe('12-29T19:00 Reminders are paused')
    expect(await hears(page)).toEqual({ user: me.id })

    await show(page, 'hidden')
    await expect.poll(() => server.push.devices.size).toBe(1)
    const [phone] = server.push.devices.values()
    expect(phone).toMatchObject({ user: me.id, platform: 'android', token: 'address-1' })
    const items = phone?.items ?? []
    expect(items[0]).toMatchObject({ at: '2026-12-30T17:00:00.000Z', title: 'Pray' })
    expect(items.at(-1)).toMatchObject({
      at: '2027-01-12T19:00:00.000Z',
      title: 'Reminders are paused',
    })
    await expect.poll(() => last(page)).toBe('12-29T19:00 How was today?')
    expect(await hears(page)).toEqual({ user: me.id, after: LAST_EVENING })

    // The next day, the phone's own part has moved on, and the list is still right.
    await page.clock.setSystemTime(new Date('2026-12-24T11:00:00Z'))
    await page.reload()
    await expect.poll(() => last(page)).toBe('12-30T19:00 How was today?')
    expect(await hears(page)).toEqual({ user: me.id, after: LAST_EVENING + 86_400_000 })
  })
  test('stay with the phone while the server can’t have them', async ({ page, server, me }) => {
    await openPhone(page)
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await isPlanned(page)
    await expect.poll(() => last(page)).toBe('12-29T19:00 Reminders are paused')
    server.down = true
    const failed = page.waitForEvent('requestfailed', (request) =>
      request.url().endsWith('/rpc/save_push_plan'),
    )
    await show(page, 'hidden')
    await failed
    expect(await last(page)).toBe('12-29T19:00 Reminders are paused')
    expect(await hears(page)).toEqual({ user: me.id })

    server.down = false
    await show(page, 'visible')
    await show(page, 'hidden')
    await expect.poll(() => server.push.devices.size).toBe(1)
    await expect.poll(() => last(page)).toBe('12-29T19:00 How was today?')
  })

  test('stay with the phone after a change that the server hasn’t heard of', async ({
    page,
    server,
    me,
  }) => {
    await openPhone(page)
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await isPlanned(page)
    await expect.poll(() => last(page)).toBe('12-29T19:00 Reminders are paused')
    await show(page, 'hidden')
    await expect.poll(() => last(page)).toBe('12-29T19:00 How was today?')

    // Everything off. What the server still has must not come, and it is told an hour later.
    const all = section(page).getByRole('switch', { name: 'All notifications' })
    await all.click()
    await expect.poll(() => hears(page)).toEqual({ user: me.id })
    await show(page, 'visible')
    await show(page, 'hidden')
    expect(server.push.calls.filter(({ name }) => name === 'save_push_plan')).toHaveLength(1)
    await page.clock.setSystemTime(new Date(NOON.getTime() + 61 * 60_000))
    await show(page, 'visible')
    await show(page, 'hidden')
    await expect.poll(() => [...server.push.devices.values()][0]?.items).toEqual([])
  })

  test('without Google Play services everything works as before', async ({ page, server, me }) => {
    await openPhone(page, {})
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await isPlanned(page)
    await expect.poll(() => last(page)).toBe('12-29T19:00 Reminders are paused')
    await show(page, 'hidden')
    await section(page).getByRole('button', { name: 'Send a test', exact: true }).click()
    await expect(section(page).getByRole('button', { name: 'Send a test reminder' })).toBeVisible()
    await expect(section(page).getByRole('button', { name: /internet/ })).toHaveCount(0)
    expect(server.push.calls).toEqual([])
  })
})

test('a test goes to the server and comes back', async ({ page, server }) => {
  await openPhone(page)
  await section(page).getByRole('button', { name: 'Send a test', exact: true }).click()
  await section(page).getByRole('button', { name: 'Test over the internet' }).click()
  const tests = section(page).getByRole('list', { name: 'Test reminders' })
  await expect(tests).toContainText('Arrives around 12:02')
  const [phone] = server.push.devices.values()
  const sent = phone?.items.at(-1)
  expect(sent).toMatchObject({ title: 'Test reminder', slots: [{ type: 'test' }] })

  // The native service shows it with what it was sent, and hands over the tap as the plugin does.
  const { id, title, body, at, slots } = sent ?? { at: '' }
  const notification = { id, title, body, extra: { at, slots } }
  await page.evaluate((tap) => window.phone.tap(tap), { actionId: 'done', notification })
  await expect(tests).toContainText(/Done at 12:0\d/)

  server.push.error = { status: 429, message: 'too_often' }
  await section(page).getByRole('button', { name: 'Test over the internet' }).click()
  await expect(section(page).getByRole('alert')).toHaveText('Couldn’t send the test. Try again.')
})

test.describe('ticked on another device', () => {
  /** The user's phone, somewhere else. */
  const addPhone = (
    server: Parameters<typeof welcomed>[0],
    me: { id: string },
    seen = '2026-12-20T08:00:00Z',
  ) => {
    const id = server.save(me, 'devices', { platform: 'android', last_seen_at: seen })
    const slots = [{ type: 'habit', id: PRAY, day: '2026-12-23', time: '18:00' }]
    const item = { id: 1, at: '2026-12-23T17:00:00Z', title: 'Pray', body: '', slots }
    const phone = { user: me.id, platform: 'android', token: 'address-2', items: [item], told: [] }
    server.push.devices.set(id, phone)
    return id
  }
  const tick = async (page: Page, server: Parameters<typeof welcomed>[0], me: { id: string }) => {
    await page.clock.setSystemTime(NOON)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
    await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
    await page.getByRole('main').getByRole('button', { name: /^Pray/ }).click()
    await expect.poll(() => rowsOf(page, 'outbox')).toEqual([])
  }

  test('the browser tells the phone, without any names', async ({ page, server, me }) => {
    const id = addPhone(server, me)
    await tick(page, server, me)
    const done = [{ type: 'habit', id: PRAY, day: '2026-12-23' }]
    await expect.poll(() => server.push.devices.get(id)?.told).toEqual(done)
    expect(server.push.devices.get(id)?.items).toEqual([])
    const [call] = server.push.calls
    expect(call).toEqual({ name: 'tell_devices', args: { device: expect.any(String), done } })
    // The same id says that this device is in use, and what it is.
    const own = server.data.account(me.id).rows
    expect([...own.values()].map(({ row }) => row)).toContainEqual(
      expect.objectContaining({ id: call?.args.device, platform: 'web' }),
    )
  })

  test('nobody is told when no phone was used lately', async ({ page, server, me }) => {
    addPhone(server, me, '2026-11-20T08:00:00Z')
    await tick(page, server, me)
    await page.reload()
    await expect(page.getByRole('main').getByRole('button', { name: /^Pray/ })).toBeVisible()
    expect(server.push.calls).toEqual([])
  })
})

test.describe('signing out', () => {
  const signOut = async (page: Page) => {
    await openPage(page, 'Account')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
  }
  const open = async (page: Page, server: Parameters<typeof welcomed>[0]) => {
    await openPhone(page)
    await expect.poll(() => last(page)).toBe('12-29T19:00 Reminders are paused')
    await show(page, 'hidden')
    await expect.poll(() => server.push.devices.size).toBe(1)
    await show(page, 'visible')
    await expect.poll(async () => (await hears(page))?.after).toBe(LAST_EVENING)
  }

  test('takes the phone off the server, and the next account starts anew', async ({
    page,
    server,
  }) => {
    await open(page, server)
    const [first] = server.push.devices.keys()
    await signOut(page)
    expect(await hears(page)).toBeNull()
    expect(await address(page)).toBe('null')
    expect(server.push.devices.size).toBe(0)

    const other = server.auth.addUser('other@example.com', 'secret words')
    welcomed(server, other)
    await signIn(page, server, other)
    await page.goto('/settings/reminders')
    await expect.poll(() => hears(page)).toEqual({ user: other.id })
    await expect.poll(() => last(page)).toBe('12-29T19:00 Reminders are paused')
    await show(page, 'hidden')
    await expect.poll(() => server.push.devices.size).toBe(1)
    const [[id, phone] = ['', undefined]] = server.push.devices
    expect(id).not.toBe(first)
    expect(phone).toMatchObject({ user: other.id, token: 'address-1' })
  })

  test('offline, the phone still ignores everything from then on', async ({ page, server }) => {
    await open(page, server)
    server.down = true
    await signOut(page)
    expect(await hears(page)).toBeNull()
    // The server couldn't be told. Nothing it still sends is shown.
    expect(server.push.devices.size).toBe(1)
  })

  test('deleting the account does the same', async ({ page, server }) => {
    await open(page, server)
    await openPage(page, 'Account')
    await page.getByRole('button', { name: 'Delete account' }).click()
    const sheet = page.getByRole('dialog')
    await sheet.getByRole('textbox').fill('me@example.com')
    await sheet.getByRole('button', { name: /^Delete/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
    expect(await hears(page)).toBeNull()
    expect(server.push.devices.size).toBe(0)
  })
})
