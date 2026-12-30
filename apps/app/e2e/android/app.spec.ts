import { _android, type AndroidDevice, expect, type Page, test } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import { FakeSupabase } from '../fake-supabase'
import { goTo, welcomed } from '../signed-in'

const APP = 'app.goalwren.mobile.dev'
const READ = '00000000-0000-4000-8000-000000000001'
const WALK = '00000000-0000-4000-8000-000000000002'

const said = async (device: AndroidDevice, command: string) =>
  String(await device.shell(command)).trim()

/**
 * A test app also logs every "no" of a plugin, though the app expects these: nothing is stored yet, no export was left
 * behind, and what was asked before the made-up server was there. Nothing can reach a real one from here. That goes for
 * Google's push service too: the app then leaves all reminders to the phone, and the test waits for one of those.
 */
const EXPECTED =
  /Item with given key does not exist|'rmdir' failed because file at|FCM Registration failed|Failed to load|net::ERR/

/** Opens the app as a tap on its icon does, and gives its page. */
async function open(device: AndroidDevice, server: FakeSupabase, problems: string[]) {
  await said(device, `am start -W -n ${APP}/app.goalwren.mobile.MainActivity`)
  const page = await (await device.webView({ pkg: APP })).page()
  page.on('console', (message) => {
    if (message.type() === 'error' && !EXPECTED.test(message.text())) problems.push(message.text())
  })
  page.on('pageerror', (error) => problems.push(String(error)))
  await server.serve(page)
  return page
}

const title = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const back = (device: AndroidDevice) => said(device, 'input keyevent 4')

test('from the first opening to a reminder with the app closed', async () => {
  const { APK } = process.env
  if (!APK) throw new Error('APK has to name the test app')
  const [device] = await _android.devices()
  if (!device) throw new Error('adb sees no phone')
  const picture = async (name: string) =>
    device.screenshot({ path: test.info().outputPath(`${name}.png`) })
  const problems: string[] = []
  const server = new FakeSupabase()
  const me = server.auth.addUser('me@example.com', 'secret words')
  welcomed(server, me)

  await test.step('it installs, and may send notifications at the exact time', async () => {
    await said(device, `pm uninstall ${APP}`)
    await device.installApk(APK)
    await said(device, `pm grant ${APP} android.permission.POST_NOTIFICATIONS`)
    await said(device, `appops set ${APP} SCHEDULE_EXACT_ALARM allow`)
    await said(device, 'logcat -c')
  })

  // One habit with a time a few minutes from now, by the phone's own clock.
  const [day = '', now = ''] = (await said(device, 'date +"%Y-%m-%d %H:%M"')).split(' ')
  const [hours = 0, minutes = 0] = now.split(':').map(Number)
  const due = (hours * 60 + minutes + 4) % 1440
  const time = [Math.floor(due / 60), due % 60].map((part) => String(part).padStart(2, '0'))
  for (const [id, name] of [
    [READ, 'Read ten pages'],
    [WALK, 'Walk'],
  ] as const) {
    server.save(me, 'habits', { name, kind: 'tick', sort: 0 }, id)
    const schedule = { habit_id: id, starts_on: day, type: 'daily' }
    server.save(me, 'habit_schedules', schedule, fixedId('habit_schedules', id, day))
  }
  server.save(me, 'habit_times', { habit_id: READ, time: time.join(':') })

  let page = await open(device, server, problems)
  await test.step('it opens, with its security policy', async () => {
    await expect(title(page, 'Goalwren')).toBeVisible()
    await picture('1-first')
    expect(await page.evaluate(() => location.origin)).toBe('https://localhost')
    const policy = page.locator('meta[http-equiv="Content-Security-Policy"]')
    await expect(policy).toHaveAttribute('content', /default-src 'none'/)
  })

  await test.step('signing in', async () => {
    await page.getByRole('button', { name: 'Use email' }).click()
    await page.getByLabel('Email').fill('me@example.com')
    await page.getByRole('textbox', { name: 'Password' }).fill('secret words')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(title(page, 'Today')).toBeVisible()
    await expect(page.getByText('Read ten pages')).toBeVisible()
    await picture('2-today')
  })

  await test.step('Back goes one screen back, and not out of the app', async () => {
    await goTo(page, 'Goals')
    await expect(title(page, 'Goals')).toBeVisible()
    await back(device)
    await expect(title(page, 'Today')).toBeVisible()
  })

  await test.step('a tick is saved', async () => {
    await page.getByRole('main').getByRole('button', { name: /Walk/ }).first().click()
    await expect
      .poll(() => [...server.data.account(me.id).rows.values()].map(({ table }) => table))
      .toContain('habit_logs')
  })

  await test.step('the reminder is set with Android', async () => {
    await expect.poll(() => said(device, `dumpsys alarm | grep -c ${APP}`)).not.toBe('0')
  })

  await test.step('with the app gone, the reminder comes', async () => {
    await said(device, 'input keyevent 3')
    await expect
      .poll(async () => {
        await said(device, `am kill ${APP}`)
        return said(device, `pidof ${APP}`)
      })
      .toBe('')
    await expect
      .poll(() => said(device, 'dumpsys notification --noredact'), {
        timeout: 6 * 60_000,
        intervals: [5000],
      })
      .toContain('Read ten pages')
    await said(device, 'cmd statusbar expand-notifications')
    await page.waitForTimeout(1500).catch(() => {})
    await picture('3-reminder')
    await said(device, 'cmd statusbar collapse')
  })

  await test.step('opened again, it is still signed in and knows the tick', async () => {
    page = await open(device, server, problems)
    await expect(title(page, 'Today')).toBeVisible()
    await expect(page.getByText(/1 of 2 done/)).toBeVisible()
    await picture('4-again')
  })

  const crashes = await said(device, `logcat -d -b crash | grep -A20 ${APP} || true`)
  expect(crashes, 'the app never crashed').toBe('')
  expect(problems, 'and logged no error').toEqual([])
  await device.close()
})
