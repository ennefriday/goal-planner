import type { Page } from '@playwright/test'
import { habitId } from '../habits/open'
import { onPhoneWithFinger } from '../journal/finger'
import { plant, setHidden, setPin, typePin } from '../journal/open'
import { openPage } from '../settings/open'
import { goTo } from '../signed-in'
import {
  ask,
  checkIn,
  choose,
  expect,
  face,
  line,
  plantCheckIn,
  restart,
  savedCheckIns,
  TODAY,
  test,
  timeIs,
} from './open'

const WIN = 'Called home at last'
const IMPROVE = 'Sleep before midnight'

test('while the journal is locked, its lines are hidden on Today, and new ones can be written', async ({
  page,
  openApp,
  server,
  me,
}) => {
  const account = { server, me }
  plantCheckIn(account, { day: 1, mood: 2, improve: IMPROVE })
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  await expect(ask(page)).toContainText(IMPROVE)
  await setPin(page)
  await page.goto('/')
  await expect(ask(page)).toBeVisible()
  await expect(page.getByText(IMPROVE)).toHaveCount(0)

  // The evening's words can be written without the PIN.
  await timeIs(page, '20:00')
  await face(page, 'good').click()
  const win = checkIn(page).getByRole('textbox', { name: 'One win' })
  await win.fill(WIN)
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
  await expect
    .poll(() => savedCheckIns(account)[TODAY], { timeout: 15_000 })
    .toMatchObject({ mood: 4, win: WIN })

  // Once written they are as private as the rest, also when the check-in is opened again.
  await restart(page)
  await line(page).click()
  await expect(checkIn(page).getByText(/are locked with your journal/)).toBeVisible()
  await expect(win).toHaveCount(0)
  expect(await page.content()).not.toMatch(new RegExp(`${WIN}|${IMPROVE}`))

  // The mood still changes with one tap, and leaves the hidden words alone.
  await face(page, 'great').click()
  await expect
    .poll(() => savedCheckIns(account)[TODAY], { timeout: 15_000 })
    .toMatchObject({ mood: 5, win: WIN })

  await goTo(page, 'Journal')
  await expect(page.getByRole('heading', { name: 'Enter your PIN' })).toBeVisible()
  expect(await page.content()).not.toMatch(new RegExp(`${WIN}|${IMPROVE}`))
  await typePin(page, '4826')
  await expect(page.getByText(WIN)).toBeVisible()
  await expect(page.getByText(IMPROVE)).toBeVisible()
})

/** Out of screenshots and recent apps, and covered the moment the app goes out of sight. */
async function isPrivate(page: Page) {
  const secure = await page.evaluate(() => window.finger.screenIsPrivate)
  await setHidden(page, true)
  const covered = await page.evaluate(() => getComputedStyle(document.body).opacity === '0')
  await setHidden(page, false)
  return { secure, covered }
}
const YES = { secure: true, covered: true }
const NO = { secure: false, covered: false }

test('on a phone, its lines are as private as the journal wherever they show, and only there', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await onPhoneWithFinger(page)
  plantCheckIn({ server, me }, { day: 1, mood: 2, win: WIN, improve: IMPROVE })
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  await expect(page.getByText(IMPROVE)).toBeVisible()
  // Without a lock nothing is kept from anyone.
  expect(await isPrivate(page)).toEqual(NO)
  await setPin(page)
  expect(await isPrivate(page)).toEqual(NO)

  await goTo(page, 'Today')
  await expect(page.getByText(IMPROVE)).toBeVisible()
  await expect.poll(() => isPrivate(page)).toEqual(YES)
  await goTo(page, 'Habits')
  await expect.poll(() => isPrivate(page)).toEqual(NO)
  await goTo(page, 'Today')
  // Two places show the line, and closing one of them doesn't uncover the other.
  const sheet = await choose(page)
  await expect(sheet.getByText(IMPROVE)).toBeVisible()
  expect(await isPrivate(page)).toEqual(YES)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
  expect(await isPrivate(page)).toEqual(YES)
  await page.getByRole('button', { name: 'Put away for this morning' }).click()
  await expect(page.getByText(IMPROVE)).toHaveCount(0)
  await expect.poll(() => isPrivate(page)).toEqual(NO)

  await timeIs(page, '20:00')
  await face(page, 'good').click()
  const win = checkIn(page).getByRole('textbox', { name: 'One win' })
  await expect(win).toBeVisible()
  expect(await isPrivate(page)).toEqual(NO)
  await win.fill('Swam')
  await expect.poll(() => isPrivate(page)).toEqual(YES)
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
  await expect.poll(() => isPrivate(page)).toEqual(NO)
})

test('on a phone, the calendar and the trash keep the journal’s words private too', async ({
  page,
  openApp,
  server,
  me,
}) => {
  await onPhoneWithFinger(page)
  plantCheckIn({ server, me }, { day: 1, mood: 2, win: WIN })
  const [entry] = plant(server, me)([{ title: 'The secret garden', text: 'Roses' }])
  server.save(me, 'journal_entries', { deleted_at: new Date().toISOString() }, entry)
  await openApp(page, [{ id: habitId(1), name: 'Read' }])
  await setPin(page)
  await openPage(page, 'Your data')
  await expect(page.getByText('The secret garden')).toBeVisible()
  await expect.poll(() => isPrivate(page)).toEqual(YES)

  await goTo(page, 'Today')
  await expect.poll(() => isPrivate(page)).toEqual(NO)
  await page.getByRole('link', { name: 'Calendar' }).filter({ visible: true }).first().click()
  await expect(page.getByRole('grid')).toBeVisible()
  expect(await isPrivate(page)).toEqual(NO)
  await page
    .getByRole('grid')
    .getByRole('button', { name: /^Tuesday 22\b/ })
    .click()
  await expect(page.getByText(WIN)).toBeVisible()
  await expect.poll(() => isPrivate(page)).toEqual(YES)
})
