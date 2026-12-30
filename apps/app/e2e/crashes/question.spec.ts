import app from '../../package.json' with { type: 'json' }
import { setPin } from '../journal/open'
import { onAndroid } from '../phone'
import { openPage } from '../settings/open'
import { expect, goTo, test } from '../signed-in'
import { onWindows } from '../windows/computer'
import { CRASH_REPORTS } from './address'
import {
  breaking,
  crash,
  eventIn,
  isOpen,
  later,
  open,
  openAgain,
  PRIVATE,
  question,
  say,
  service,
  WORDS,
} from './open'

test('after a crash full of private words, the next start asks, and only what it shows is sent', async ({
  page,
  server,
  me,
}) => {
  const got = await service(page)
  await open(page, server, me)
  await crash(page, { name: 'TypeError', message: `${PRIVATE.join(' ')}.map is not a function` })
  // Not in the middle of what someone is doing, and nothing goes by itself.
  await later(page)
  await expect(question(page)).toHaveCount(0)
  await openAgain(page)
  await expect(question(page)).toContainText('Send a crash report?')
  await later(page)
  expect(got).toHaveLength(0)

  await question(page).getByRole('button', { name: 'See what’s in it' }).click()
  const sheet = page.getByRole('dialog', { name: 'What’s in the report' })
  await expect(sheet).toContainText('TypeError: Something is not a function')
  await expect(sheet).toContainText(`Goalwren ${app.version}`)
  await expect(sheet).toContainText(/(Android 14|Windows 10), Chrome \d+/)
  await sheet.getByRole('button', { name: 'Word for word' }).click()
  const shown = await sheet.getByRole('region', { name: 'The whole report' }).innerText()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)

  await say(page, 'Send')
  await expect(page.getByText('Sent. Thank you.')).toBeVisible()
  await expect(question(page)).toHaveCount(0)
  expect(got).toHaveLength(1)
  const [request] = got
  expect(request?.method()).toBe('POST')
  expect(request?.url()).toBe(
    `${new URL(CRASH_REPORTS).origin}/api/7/envelope/?sentry_key=0123456789abcdef0123456789abcdef&sentry_version=7`,
  )
  // Word for word what was shown.
  expect(request?.postData()).toBe(shown.trim())
  const everything = JSON.stringify([
    request?.url(),
    await request?.allHeaders(),
    request?.postData(),
  ])
  for (const word of [...PRIVATE, me.id, 'Pray']) expect(everything).not.toContain(word)
  expect(Object.keys((await request?.allHeaders()) ?? {}).join()).not.toMatch(
    /cookie|referer|authorization|apikey/,
  )

  const event = eventIn(request)
  expect(Object.keys(event).sort()).toEqual([
    'contexts',
    'debug_meta',
    'event_id',
    'exception',
    'level',
    'platform',
    'release',
    'sdk',
  ])
  const [cause, error] = event.exception.values
  expect(cause).toMatchObject({ type: 'Error', value: '' })
  expect(error).toMatchObject({ type: 'TypeError', value: 'Something is not a function' })
  expect(error.stacktrace.frames).toEqual([
    expect.objectContaining({
      filename: expect.stringMatching(/^app:\/\/\/assets\/index-[\w-]{8}\.js$/),
      lineno: 1,
      colno: 4711,
    }),
  ])

  await openAgain(page)
  await later(page)
  await expect(question(page)).toHaveCount(0)
  expect(got).toHaveLength(1)
})

test('today stays free while it asks, and it asks once however often it crashes', async ({
  page,
  server,
  me,
}) => {
  const got = await service(page)
  await open(page, server, me)
  for (let n = 0; n < 5; n++) await crash(page)
  await openAgain(page)
  await expect(question(page)).toContainText('Send a crash report?')
  await page.getByRole('button', { name: 'Pray Others' }).click()
  await expect(page.getByText('1 of 1 done')).toBeVisible()
  await say(page, 'Don’t send')
  await expect(question(page)).toHaveCount(0)

  // The same one is not asked about again, and another one not on the same day.
  await crash(page)
  await crash(page, { column: 99 })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'All done today' })).toBeVisible()
  await later(page)
  await expect(question(page)).toHaveCount(0)
  expect(got).toHaveLength(0)
  await page.clock.fastForward('24:00:00')
  await openAgain(page)
  await expect(question(page)).toContainText('Send a crash report?')
})

test('a screen that broke: Today asks after the reload', async ({ page, server, me }) => {
  const got = await service(page)
  await open(page, server, me)
  await page.evaluate(breaking, WORDS)
  await goTo(page, 'Calendar')
  await expect(page.getByRole('alert')).toContainText('This screen couldn’t open')
  await expect(question(page)).toHaveCount(0)
  await page.goto('/')
  await isOpen(page)
  await say(page, 'Send')
  await expect.poll(() => got.length).toBe(1)
  const { values } = eventIn(got[0]).exception
  expect(values.at(-1)).toMatchObject({ type: 'RangeError', value: 'Invalid time value' })
  // A real error of the real app says where it was.
  expect(values.at(-1).stacktrace.frames.length).toBeGreaterThan(2)
  for (const word of PRIVATE) expect(got[0]?.postData()).not.toContain(word)
})

test('a screen that can’t read the device’s database says so itself, and it counts', async ({
  page,
  server,
  me,
}) => {
  await open(page, server, me)
  await page.evaluate((words) => {
    IDBObjectStore.prototype.getAll = () => {
      throw new DOMException(words, 'UnknownError')
    }
  }, WORDS)
  await goTo(page, 'Calendar')
  await expect(page.getByRole('alert')).toContainText('Your calendar couldn’t open')
  await page.goto('/')
  await isOpen(page)
  await question(page).getByRole('button', { name: 'See what’s in it' }).click()
  const sheet = page.getByRole('dialog', { name: 'What’s in the report' })
  await expect(sheet).toContainText('UnknownError')
  for (const word of PRIVATE) await expect(sheet).not.toContainText(word)
})

test('when Today itself can’t open, the question is under the words that say so', async ({
  page,
  server,
  me,
}) => {
  const got = await service(page)
  await open(page, server, me)
  await page.addInitScript(breaking, WORDS)
  await page.reload()
  const broken = page.getByRole('alert').filter({ hasText: 'This screen couldn’t open' })
  await expect(broken).toBeVisible()
  await expect(question(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Reload' }).click()
  await expect(broken).toBeVisible()
  await say(page, 'Send')
  await expect.poll(() => got.length).toBe(1)
  await expect(question(page)).toHaveCount(0)
  await expect(page.getByText('Sent. Thank you.')).toBeVisible()
})

test('without a connection a report waits, and goes out once there is one', async ({
  page,
  context,
  server,
  me,
}) => {
  const got = await service(page)
  await open(page, server, me)
  await crash(page)
  await openAgain(page)
  await context.setOffline(true)
  await say(page, 'Send')
  await expect(page.getByText('It goes out once you’re online.')).toBeVisible()
  await expect(question(page)).toHaveCount(0)
  expect(got).toHaveLength(0)
  await context.setOffline(false)
  await expect.poll(() => got.length).toBe(1)
})

test('it is forgotten after five days without a connection', async ({ page, server, me }) => {
  await service(page, 503)
  await open(page, server, me)
  await crash(page)
  await openAgain(page)
  await say(page, 'Send')
  await expect(page.getByText('It goes out a little later.')).toBeVisible()
  await page.unrouteAll()
  await server.serve(page)
  const got = await service(page)
  await page.clock.fastForward(121 * 3_600_000)
  await openAgain(page)
  await later(page)
  await expect(question(page)).toHaveCount(0)
  expect(got).toHaveLength(0)
})

test('"Always" sends the next one without asking, and Settings can take it back', async ({
  page,
  server,
  me,
}) => {
  const got = await service(page)
  await open(page, server, me)
  await crash(page)
  await openAgain(page)
  await say(page, 'Always')
  await expect(page.getByText('Sent from now on.')).toBeVisible()
  await expect.poll(() => got.length).toBe(1)
  await crash(page, { column: 5 })
  await openAgain(page)
  await expect(question(page)).toHaveCount(0)
  await later(page)
  await expect.poll(() => got.length).toBe(2)

  await goTo(page, 'Settings')
  await openPage(page, 'About')
  const choice = page.getByRole('group', { name: 'Send crash reports' })
  await expect(choice.getByRole('radio', { name: 'Always' })).toBeChecked()
  await choice.getByRole('radio', { name: 'Never' }).check()
  await crash(page, { column: 6 })
  await page.goto('/')
  await isOpen(page)
  await later(page)
  await expect(question(page)).toHaveCount(0)
  expect(got).toHaveLength(2)
  // What happened meanwhile is not kept for later either.
  await goTo(page, 'Settings')
  await openPage(page, 'About')
  await expect(choice.getByRole('radio', { name: 'Never' })).toBeChecked()
  await choice.getByRole('radio', { name: 'Ask me' }).check()
  await page.goto('/')
  await isOpen(page)
  await expect(question(page)).toHaveCount(0)
})

test('it waits while the check-in asks', async ({ page, server, me }) => {
  await open(page, server, me, { time: '09:00:00' })
  await crash(page)
  await openAgain(page)
  const card = page.getByRole('region', { name: 'Check-in' })
  await expect(card).toBeVisible()
  await later(page)
  await expect(question(page)).toHaveCount(0)
  await card.getByRole('button', { name: 'Put away for this morning' }).click()
  await expect(question(page)).toBeVisible()
})

test('it is never in front of the locked journal', async ({ page, server, me }) => {
  await open(page, server, me)
  await setPin(page)
  await crash(page)
  await page.goto('/journal')
  await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
  await later(page)
  await expect(question(page)).toHaveCount(0)
})

test('Android: the app itself ended, and says so the next time', async ({ page, server, me }) => {
  const got = await service(page)
  await onAndroid(page, {
    crashes: [
      {
        type: 'java.lang.IllegalStateException',
        message: PRIVATE.join(' '),
        places: [
          { name: 'app.goalwren.mobile.push.PushStore.remember', file: 'PushStore.kt', line: 33 },
        ],
      },
    ],
  })
  await open(page, server, me)
  await expect(question(page)).toHaveCount(0)
  await later(page)
  await say(page, 'Send')
  await expect.poll(() => got.length).toBe(1)
  const event = eventIn(got[0])
  expect(event.platform).toBe('java')
  expect(event.contexts).toMatchObject({
    device: { model: 'Samsung SM-A042F' },
    os: { name: 'Android', version: '14' },
  })
  expect(event.exception.values[0].type).toBe('java.lang.IllegalStateException')
  for (const word of PRIVATE) expect(got[0]?.postData()).not.toContain(word)
  await openAgain(page)
  await later(page)
  await expect(question(page)).toHaveCount(0)
})

test('Windows: a panic is asked about too', async ({ page, server, me }) => {
  const got = await service(page)
  await onWindows(page, {
    panic: { type: 'panic', places: [{ file: 'src\\updates.rs', line: 40, column: 9 }] },
  })
  await open(page, server, me)
  await later(page)
  await say(page, 'Send')
  await expect.poll(() => got.length).toBe(1)
  expect(eventIn(got[0]).exception.values[0].stacktrace.frames[0]).toMatchObject({
    filename: 'src/updates.rs',
    lineno: 40,
  })
})
