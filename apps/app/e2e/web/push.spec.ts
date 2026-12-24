import type { Page } from '@playwright/test'
import { press, Q, skip, title, write } from '../onboarding/open'
import { addHabit, PRAY, rowsOf } from '../phone'
import { signIn, welcomed } from '../signed-in'
import { onIPhone, pusher, shown, withFirebase } from './iphone'
import { test as base, expect, isKept } from './site'

// Noon in Lagos, on a Wednesday.
const NOON = new Date('2026-12-23T11:00:00Z')
const section = (page: Page) => page.getByRole('region', { name: 'Notifications', exact: true })
const all = (page: Page) => section(page).getByRole('switch', { name: 'All notifications' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

const test = base.extend<{ me: { id: string } }>({
  me: [
    async ({ page, server }, use) => {
      const me = server.auth.addUser('me@example.com', 'secret words')
      welcomed(server, me)
      await signIn(page, server, me)
      await page.clock.setSystemTime(NOON)
      await use(me)
    },
    { auto: true },
  ],
})

/** What the server would send to this iPhone. */
const plan = (server: Parameters<typeof welcomed>[0]) =>
  [...server.push.devices.values()].flatMap(({ items }) =>
    items.map(({ at, title }) => `${at.slice(5, 16)} ${title}`),
  )

test('one tap allows them, and the server has everything from the first minute on', async ({
  page,
  server,
  me,
}) => {
  await onIPhone(page)
  const { asked, address } = await withFirebase(page)
  await page.goto('/settings/reminders')
  await expect(section(page)).toBeVisible()
  await addHabit(page, server, me, { id: PRAY, name: 'Pray', time: '18:00' })
  await expect(section(page)).toContainText('Notifications aren’t allowed yet.')
  expect(asked).toEqual([])
  expect(await page.evaluate(() => localStorage.getItem('iphone.asked'))).toBeNull()

  await button(page, 'Allow notifications').click()
  await expect(section(page)).toContainText('On, with an internet connection')
  await expect.poll(() => server.push.devices.size).toBe(1)
  const [phone] = server.push.devices.values()
  expect(phone).toMatchObject({ user: me.id, platform: 'web', token: address() })
  // The Worker tells an installation id by its shape.
  expect(address()).toMatch(/^[\w-]{22}$/)
  expect(plan(server)[0]).toBe('12-23T17:00 Pray')
  expect(plan(server).at(-1)).toBe('01-12T19:00 Reminders are paused')
  expect(asked).toEqual(['POST firebaseinstallations', 'POST fcmregistrations'])
  // Nothing here is about Android.
  await expect(section(page).getByRole('button', { name: /arriving|exact/ })).toHaveCount(0)

  // A tick takes today's reminder back within seconds, without the app being put away.
  await page.goto('/')
  await page.getByRole('button', { name: /^Pray/ }).first().click()
  await expect.poll(() => plan(server)[0], { timeout: 8000 }).not.toBe('12-23T17:00 Pray')
  expect(plan(server)).toContain('12-24T17:00 Pray')

  await page.goto('/settings/reminders')
  await all(page).click()
  await expect.poll(() => plan(server), { timeout: 8000 }).toEqual([])
  expect(server.push.devices.size).toBe(1)
  // Firebase is not asked again on the same day.
  expect(asked.filter((each) => each === 'POST fcmregistrations')).toHaveLength(1)
})

test('a new subscription is told to Firebase, which would not notice', async ({ page, server }) => {
  await onIPhone(page, { permission: 'granted' })
  const { asked } = await withFirebase(page)
  await page.goto('/')
  await expect.poll(() => server.push.devices.size, { timeout: 8000 }).toBe(1)
  await page.evaluate(() => localStorage.removeItem('iphone.endpoint'))
  await page.reload()
  await expect.poll(() => asked.filter((each) => each === 'POST fcmregistrations').length).toBe(2)
})

test('a push shows what it says, and a tap opens the right place', async ({
  page,
  server,
  me,
  site,
}) => {
  const task = server.save(me, 'tasks', { title: 'Call Ada', due_date: '2026-12-23' })
  await onIPhone(page, { permission: 'granted' })
  await withFirebase(page)
  await page.goto('/')
  await isKept(page)
  await expect.poll(() => server.push.devices.size, { timeout: 8000 }).toBe(1)
  await expect.poll(async () => (await rowsOf(page, 'tasks')).length).toBe(1)
  const push = await pusher(page, site)
  const slots = [{ type: 'task', id: task, day: '2026-12-23', time: '13:00' }]
  const message = {
    v: '1',
    kind: 'show',
    user: me.id,
    id: '7',
    at: '2026-12-23T12:00:00.000Z',
    title: 'Call Ada',
    body: 'It’s time.',
    category: 'tasks',
    slots: JSON.stringify(slots),
  }
  await push(message)
  await push(message)
  await expect.poll(() => shown(page)).toEqual(['Call Ada: It’s time.'])

  // What is broken, or from a newer server, still shows something.
  await push({ ...message, id: '8', title: '' })
  await expect.poll(() => shown(page)).toContain('Goalwren: Open Goalwren to see what’s new.')
  // What is for someone else says nothing about them.
  await push({ ...message, id: '9', user: crypto.randomUUID(), title: 'A secret' })
  await expect.poll(async () => (await shown(page)).length).toBeGreaterThan(1)
  expect((await shown(page)).join()).not.toContain('secret')

  const [worker] = page.context().serviceWorkers()
  await worker?.evaluate(async () => {
    const registration: ServiceWorkerRegistration = Reflect.get(globalThis, 'registration')
    const notification = (await registration.getNotifications()).find(({ tag }) => tag === '7')
    const Tap = Reflect.get(globalThis, 'NotificationEvent')
    globalThis.dispatchEvent(new Tap('notificationclick', { notification }))
  })
  const sheet = page.getByRole('dialog', { name: 'Task', exact: true })
  await expect(sheet.getByRole('textbox', { name: 'Name' })).toHaveValue('Call Ada')
  await expect.poll(async () => (await shown(page)).join()).not.toContain('Call Ada')
})

test('signed out without a connection, nothing of theirs shows any more', async ({
  page,
  server,
  me,
  site,
}) => {
  await onIPhone(page, { permission: 'granted' })
  await withFirebase(page)
  await page.goto('/settings/account')
  await isKept(page)
  await expect.poll(() => server.push.devices.size, { timeout: 8000 }).toBe(1)
  const push = await pusher(page, site)
  const message = { v: '1', kind: 'show', user: me.id, id: '7', slots: '[]' }
  await push({ ...message, title: 'Before' })
  await expect.poll(() => shown(page)).toEqual(['Before: '])

  server.down = true
  await button(page, 'Sign out').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Goalwren' })).toBeVisible()
  expect(await shown(page)).toEqual([])
  expect(await page.evaluate(() => localStorage.getItem('iphone.endpoint'))).toBeNull()
  await push({ ...message, id: '8', title: 'After' })
  await page.waitForTimeout(500)
  expect(await shown(page)).toEqual([])
})

test.describe('Settings tells the truth', () => {
  test('in Safari: they need the home screen, and how that goes', async ({ page }) => {
    await onIPhone(page, { installed: false, hasPush: false })
    await page.goto('/settings/reminders')
    await expect(section(page)).toContainText('They need Goalwren on your home screen.')
    await button(page, 'Show me how').click()
    const sheet = page.getByRole('dialog', { name: 'Put Goalwren on your home screen' })
    await expect(sheet.getByRole('listitem')).toHaveCount(3)
    await page.goBack()
    await expect(sheet).toHaveCount(0)
  })

  test('on an iPhone that is too old', async ({ page }) => {
    await onIPhone(page, { hasPush: false })
    await page.goto('/settings/reminders')
    await expect(section(page)).toContainText('This iPhone needs an update.')
    await expect(button(page, 'Allow notifications')).toHaveCount(0)
  })

  test('when they were blocked', async ({ page }) => {
    await onIPhone(page, { permission: 'denied' })
    await page.goto('/settings/reminders')
    await expect(section(page)).toContainText('Open the iPhone’s Settings, then Notifications')
    // Switched off here, that no longer matters.
    await all(page).click()
    await expect(section(page)).not.toContainText('Blocked')
  })
})

test('the test goes through the server', async ({ page, server }) => {
  await onIPhone(page, { permission: 'granted' })
  await withFirebase(page)
  await page.goto('/settings/reminders')
  await expect.poll(() => server.push.devices.size, { timeout: 8000 }).toBe(1)
  await button(page, 'Send a test').click()
  await button(page, 'Send a test reminder').click()
  await expect(section(page).getByRole('list', { name: 'Test reminders' })).toContainText(
    'Arrives around 12:02',
  )
  const [phone] = server.push.devices.values()
  expect(phone?.items.at(-1)).toMatchObject({ title: 'Test reminder' })
})

base.describe('the welcome', () => {
  base('asks by the tap on "Remind me", and only then', async ({ page, server }) => {
    const me = server.auth.addUser('new@example.com', 'secret words')
    await signIn(page, server, me)
    await onIPhone(page)
    await withFirebase(page)
    await page.goto('/')
    await skip(page, Q.areas)
    await skip(page, Q.goal)
    await write(page, Q.habit, 'Read')
    await page.getByRole('radio', { name: 'Evening' }).check()
    await press(page, 'Next')
    await press(page, 'Later today')
    const asked = () => page.evaluate(() => localStorage.getItem('iphone.asked'))
    await expect(title(page, Q.end)).toBeVisible()
    expect(await asked()).toBeNull()
    await press(page, /^Remind me at/)
    await expect(page.getByText(/^Reminder on/)).toBeVisible()
    expect(await asked()).toBe('1')
    await expect.poll(() => plan(server).join(), { timeout: 8000 }).toContain('Read')
  })
})
