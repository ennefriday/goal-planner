import { habitId } from '../habits/open'
import { card, paper } from '../journal/open'
import { goTo } from '../signed-in'
import {
  ask,
  checkIn,
  daysAgo,
  expect,
  face,
  line,
  plantCheckIn,
  restart,
  savedCheckIns,
  settled,
  TODAY,
  test,
  timeIs,
} from './open'

const HABIT = [{ id: habitId(1), name: 'Read' }]

test('one tap on a face is a whole check-in', async ({ page, openApp, server, me }) => {
  await openApp(page, HABIT)
  await timeIs(page, '13:00')
  await expect(checkIn(page)).toHaveCount(0)
  await timeIs(page, '17:00')
  await expect(face(page, 'good')).toBeVisible()
  await settled(page)
  const before = await face(page, 'good').boundingBox()
  await face(page, 'good').click()
  await expect(face(page, 'good')).toBeChecked()
  expect(await face(page, 'good').boundingBox()).toEqual(before)
  await expect(checkIn(page).getByText('That was your first check-in.')).toBeVisible()
  await expect
    .poll(() => savedCheckIns({ server, me })[TODAY], { timeout: 15_000 })
    .toMatchObject({ mood: 4 })
  await restart(page)
  await expect(line(page)).toHaveText(/Today was good/)
})

test('the two lines save themselves, and the check-in opens again', async ({
  page,
  openApp,
  server,
  me,
}) => {
  plantCheckIn({ server, me }, { day: 1, mood: 3 })
  await openApp(page, HABIT)
  await timeIs(page, '20:00')
  await face(page, 'bad').click()
  await expect(checkIn(page).getByText('Saved. Add a line or two if you like.')).toBeVisible()
  const win = checkIn(page).getByRole('textbox', { name: 'One win' })
  const improve = checkIn(page).getByRole('textbox', { name: 'One thing to do better tomorrow' })
  await win.fill('Called home')
  await improve.pressSequentially('Sleep earlier', { delay: 20 })
  // The mood can still change while the text is on its way.
  await face(page, 'okay').click()
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
  await expect(line(page)).toHaveText(/Today was okay/)
  await expect(line(page)).toBeFocused()
  await expect
    .poll(() => savedCheckIns({ server, me })[TODAY], { timeout: 15_000 })
    .toMatchObject({ mood: 3, win: 'Called home', improve: 'Sleep earlier' })

  await restart(page)
  await line(page).click()
  await expect(face(page, 'okay')).toBeFocused()
  await expect(win).toHaveValue('Called home')
  await win.fill('')
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
  await expect.poll(() => savedCheckIns({ server, me })[TODAY]?.win, { timeout: 15_000 }).toBeNull()
})

test('text typed a moment before leaving is kept', async ({ page, openApp, server, me }) => {
  await openApp(page, HABIT)
  await timeIs(page, '20:00')
  await face(page, 'great').click()
  const win = checkIn(page).getByRole('textbox', { name: 'One win' })
  await win.fill('Finished it')
  await goTo(page, 'Habits')
  await goTo(page, 'Today')
  await line(page).click()
  await expect(win).toHaveValue('Finished it')
  // The app goes to the background in the middle of a word.
  await win.fill('Finished it, and more')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect
    .poll(() => savedCheckIns({ server, me })[TODAY]?.win, { timeout: 15_000 })
    .toBe('Finished it, and more')
})

test('after midnight it is still that evening until the day ends', async ({
  page,
  openApp,
  server,
  me,
}) => {
  server.save(me, 'profiles', { day_ends_at: 180 }, me.id)
  await openApp(page, HABIT)
  await timeIs(page, '00:30', daysAgo(-1))
  await face(page, 'awful').click()
  await checkIn(page).getByRole('textbox', { name: 'One win' }).fill('Made it to bed')
  // The day ends while the words are still in the field.
  await timeIs(page, '03:01', daysAgo(-1))
  await expect(ask(page)).toBeVisible()
  await expect
    .poll(() => savedCheckIns({ server, me }), { timeout: 15_000 })
    .toMatchObject({ [TODAY]: { mood: 1, win: 'Made it to bed' } })
  expect(Object.keys(savedCheckIns({ server, me }))).toEqual([TODAY])
})

test('offline it is saved on the device, and sent later', async ({ page, openApp, server, me }) => {
  await openApp(page, HABIT)
  await timeIs(page, '19:00')
  // The device knows that it has no connection, so nothing is even tried.
  const online = (is: boolean) =>
    page.evaluate((now) => {
      Object.defineProperty(navigator, 'onLine', { get: () => now, configurable: true })
      dispatchEvent(new Event(now ? 'online' : 'offline'))
    }, is)
  await online(false)
  await face(page, 'good').click()
  await checkIn(page).getByRole('button', { name: 'Done' }).click()
  await expect(line(page)).toBeVisible()
  expect(savedCheckIns({ server, me })).toEqual({})
  await online(true)
  await expect.poll(() => savedCheckIns({ server, me })[TODAY]?.mood, { timeout: 15_000 }).toBe(4)
})

test('the keyboard is enough', async ({ page, openApp }) => {
  await openApp(page, HABIT)
  await timeIs(page, '19:00')
  await face(page, 'awful').focus()
  await page.keyboard.press('ArrowRight')
  await expect(face(page, 'bad')).toBeChecked()
  await page.keyboard.press('ArrowRight')
  await expect(face(page, 'okay')).toBeChecked()
  await page.keyboard.press('Tab')
  await page.keyboard.type('A calm day')
  await expect(checkIn(page).getByRole('textbox', { name: 'One win' })).toHaveValue('A calm day')
})

test('“Write more” takes the mood to a new journal entry', async ({ page, openApp }) => {
  await openApp(page, HABIT)
  await timeIs(page, '19:00')
  await face(page, 'great').click()
  const more = checkIn(page).getByRole('link', { name: 'Write more' })
  await expect(more).toHaveAttribute('href', '/journal/new?mood=5')
  await more.click()
  await expect(paper(page)).toBeFocused()
  await expect(page.getByText('Mood: great.')).toBeAttached()
  await page.keyboard.type('We finished the wall')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
  await goTo(page, 'Journal')
  await expect(card(page, 'We finished the wall')).toContainText('Mood: great')
  // The check-in itself is read there too, on its day.
  const today = page.getByRole('main').getByRole('region', { name: 'Today' })
  await expect(today.getByText('great').first()).toBeVisible()
})
