import { habitId } from '../habits/open'
import { setPin, typePin } from '../journal/open'
import { goTo } from '../signed-in'
import {
  ask,
  checkIn,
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
