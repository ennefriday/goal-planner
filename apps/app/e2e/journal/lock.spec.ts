import type { Page } from '@playwright/test'
import { openPage } from '../settings/open'
import { goTo, test as plain } from '../signed-in'
import { onPhoneWithFinger } from './finger'
import {
  card,
  expect,
  go,
  newEntry,
  PIN,
  paper,
  plant,
  restart,
  saved,
  setHidden,
  setPin,
  test,
  typePin,
} from './open'

const SECRET = 'The secret garden'
const asksForPin = (page: Page) => page.getByRole('heading', { name: 'Enter your PIN' })

test('a PIN hides the journal everywhere until it is typed', async ({
  page,
  server,
  openJournal,
}) => {
  const [id = ''] = await openJournal(page, [
    { title: SECRET, text: 'Roses', tags: ['Hidden tag'] },
    { title: `${SECRET}, deleted`, text: 'Thorns' },
  ])
  await card(page, `${SECRET}, deleted`).click()
  await page.getByRole('button', { name: 'Entry actions' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(page.getByText('Entry deleted')).toBeVisible()
  await setPin(page)
  // It was open for the person who set it. Closing the app locks it.
  await openPage(page, 'Your data')
  await expect(page.getByRole('list', { name: 'Trash' })).toContainText(SECRET)
  await restart(page)
  await expect(page.getByRole('list', { name: 'Trash' })).toContainText('Journal entry')

  const nothing = async () => {
    expect(await page.content()).not.toMatch(/secret|Roses|Thorns|Hidden tag/i)
    expect(await page.title()).not.toContain(SECRET)
  }
  await nothing()
  for (const path of [
    '/',
    '/goals',
    '/journal',
    '/journal/search',
    `/journal/${id}`,
    '/journal/new',
  ]) {
    await go(page, path)
    if (path.startsWith('/journal')) await expect(asksForPin(page)).toBeVisible()
    await nothing()
  }
  // The rest of the app works as usual, and its search knows nothing of the journal.
  await go(page, '/goals')
  await page.keyboard.press('ControlOrMeta+k')
  await page.getByRole('combobox', { name: 'Search' }).fill('secret')
  await expect(page.getByText('Nothing found.')).toBeVisible()

  // A title in the list of refused changes would give it away too.
  server.refusing.add('journal_entries')
  await go(page, `/journal/${id}`)
  await typePin(page, PIN)
  await paper(page).click()
  await page.keyboard.type('More ')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible()
  await go(page, '/settings/account')
  await expect(page.getByText('1 change couldn’t sync')).toBeVisible()
  await nothing()
})

test('a wrong PIN is refused, and after five it waits, also after closing the app', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [{ text: SECRET }])
  await setPin(page)
  await go(page, '/journal')
  await typePin(page, '1111')
  await expect(page.getByRole('alert')).toHaveText('Wrong PIN')
  for (let n = 0; n < 4; n++) await typePin(page, '1111')
  await expect(page.getByText(/Too many tries/)).toBeVisible()
  await expect(page.getByRole('button', { name: '4', exact: true })).toBeDisabled()
  await page.keyboard.type(PIN)
  await expect(asksForPin(page)).toBeVisible()
  // Another date doesn't help either.
  await page.clock.setFixedTime('2027-06-01T09:00:00')
  await restart(page)
  await expect(page.getByText(/Too many tries/)).toBeVisible()
  await expect(page.getByRole('button', { name: '4', exact: true })).toBeDisabled()
  await page.keyboard.type(PIN)
  await expect(asksForPin(page)).toBeVisible()
})

test('a keyboard works too, and the right PIN opens where you were', async ({
  page,
  openJournal,
}) => {
  const [id] = await openJournal(page, [{ text: SECRET }])
  await setPin(page, '123456')
  await go(page, `/journal/${id}`)
  await page.keyboard.type('12345')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('56')
  await expect(paper(page)).toHaveText(SECRET)
})

test('it locks when the app is away, and nothing is left on the screen meanwhile', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [{ text: SECRET }])
  await setPin(page)
  await goTo(page, 'Journal')
  await expect(card(page, SECRET)).toBeVisible()
  const covered = () => page.evaluate(() => getComputedStyle(document.body).opacity)

  // One minute is the choice at first: a short look elsewhere changes nothing.
  await setHidden(page, true)
  expect(await covered()).toBe('0')
  await setHidden(page, false)
  await expect.poll(covered).toBe('1')
  await expect(card(page, SECRET)).toBeVisible()

  // After it, the lock is there before anything is shown.
  await setHidden(page, true)
  await page.clock.setFixedTime('2026-12-23T09:01:00')
  const seen = await page.evaluate(async (secret) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
    const frames: string[] = []
    for (let n = 0; n < 5; n++) {
      await new Promise(requestAnimationFrame)
      const open = getComputedStyle(document.body).opacity === '1'
      if (open && document.body.textContent?.includes(secret)) frames.push(`frame ${n}`)
    }
    return frames
  }, SECRET)
  expect(seen).toEqual([])
  await expect(asksForPin(page)).toBeVisible()
})

test('locked at once while writing: no word is lost, and the same page opens again', async ({
  page,
  server,
  me,
  openJournal,
}) => {
  await openJournal(page)
  await setPin(page)
  await page.getByRole('radio', { name: 'At once' }).check()
  await goTo(page, 'Journal')
  await newEntry(page)
  await page.keyboard.type('In the middle of a')
  await setHidden(page, true)
  await expect(page.getByText('In the middle')).toHaveCount(0)
  await setHidden(page, false)
  await expect(asksForPin(page)).toBeVisible()
  await typePin(page, PIN)
  await expect(paper(page)).toHaveText('In the middle of a')
  await expect.poll(() => saved(server, me)).toEqual(['In the middle of a'])
})

test('a window that stays on the screen locks too once nobody is there, but not under someone who writes', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [{ text: SECRET }])
  await setPin(page)
  await goTo(page, 'Journal')
  await newEntry(page)
  // Two minutes, never one of them without a word.
  for (const time of ['09:00:40', '09:01:20', '09:02:00']) {
    await page.clock.setFixedTime(`2026-12-23T${time}`)
    await page.keyboard.type('word ')
  }
  // Longer than it takes to look again whether anyone is there.
  await page.waitForTimeout(5500)
  await expect(paper(page)).toHaveText('word word word')

  await page.clock.setFixedTime('2026-12-23T09:03:00')
  await expect(asksForPin(page)).toBeVisible({ timeout: 8000 })
  await expect(page.getByText('word word')).toHaveCount(0)
  await typePin(page, PIN)
  await expect(paper(page)).toHaveText('word word word')
})

test('Settings change the PIN and take the lock off, both only with the PIN', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [{ text: SECRET }])
  await setPin(page)
  await restart(page)
  await page.getByRole('button', { name: 'Unlock to change this' }).click()
  await typePin(page, PIN)
  await page.getByRole('button', { name: 'Change PIN' }).click()
  const sheet = page.getByRole('dialog', { name: 'Change PIN' })
  await typePin(page, '9999')
  await expect(sheet.getByRole('alert')).toHaveText('Wrong PIN')
  await typePin(page, PIN)
  await typePin(page, '12345')
  await sheet.getByRole('button', { name: 'Next' }).click()
  await typePin(page, '12346')
  await expect(sheet.getByRole('alert')).toContainText('not the same')
  await typePin(page, '12345')
  await sheet.getByRole('button', { name: 'Next' }).click()
  await typePin(page, '12345')
  await expect(page.getByText('PIN changed')).toBeVisible()
  await go(page, '/journal')
  await typePin(page, '12345')
  await expect(card(page, SECRET)).toBeVisible()
  await goTo(page, 'Settings')
  await openPage(page, 'Journal lock')
  await page.getByRole('button', { name: 'Turn off' }).click()
  await typePin(page, '12345')
  await expect(page.getByText('The journal lock is off')).toBeVisible()
  await go(page, '/journal')
  await expect(card(page, SECRET)).toBeVisible()
})

test('a sheet for a new PIN that was left open closes when the journal locks', async ({
  page,
  openJournal,
}) => {
  await openJournal(page, [{ text: SECRET }])
  await setPin(page)
  await page.getByRole('button', { name: 'Change PIN' }).click()
  await typePin(page, PIN)
  await expect(page.getByText('Choose a PIN of 4 to 6 digits.')).toBeVisible()
  await setHidden(page, true)
  await page.clock.setFixedTime('2026-12-23T10:00:00')
  await setHidden(page, false)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Unlock to change this' })).toBeVisible()
  // The old PIN is still the right one.
  await go(page, '/journal')
  await typePin(page, PIN)
  await expect(card(page, SECRET)).toBeVisible()
})

// Without the check for logged errors: a refused password and a lost connection are both logged by the browser.
plain(
  'a forgotten PIN: signing in as the same account takes the lock off',
  async ({ page, server, me }) => {
    plant(server, me)([{ text: SECRET }])
    await setPin(page)
    await go(page, '/journal')
    await page.getByRole('button', { name: 'Forgot PIN?' }).click()
    await expect(page.getByText('Signing in takes the lock off your journal.')).toBeVisible()
    // Going back, or a wrong password, opens nothing.
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(asksForPin(page)).toBeVisible()
    await page.getByRole('button', { name: 'Forgot PIN?' }).click()
    await expect(page.getByLabel('Email')).toHaveAttribute('readonly', '')
    // It needs the server: without a connection nobody can prove who they are.
    server.down = true
    await page.getByLabel('Password', { exact: true }).fill('not the password')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    server.down = false
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByText('That email and password don’t match.')).toBeVisible()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(asksForPin(page)).toBeVisible()
    await page.getByRole('button', { name: 'Forgot PIN?' }).click()
    await page.getByLabel('Password', { exact: true }).fill('secret words')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(card(page, SECRET)).toBeVisible()
    await restart(page)
    await expect(card(page, SECRET)).toBeVisible()
  },
)

test('signing out takes the lock along', async ({ page, openJournal }) => {
  await openJournal(page, [{ text: SECRET }])
  await setPin(page)
  await openPage(page, 'Account')
  await expect(page.getByText('Nothing', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Use email' })).toBeVisible()
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((key) => /lock/.test(key))),
  ).toEqual([])
})

test('the PIN itself is kept nowhere', async ({ page, openJournal }) => {
  await openJournal(page)
  await setPin(page, '739164')
  const kept = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))
  expect(kept).toContain('journal-lock')
  expect(kept).not.toContain('739164')
})

test('a lock is offered once, after the third entry', async ({ page, openJournal }) => {
  await openJournal(page, [{ text: 'One' }, { text: 'Two' }])
  const offer = page.getByRole('region', { name: 'Journal lock' })
  await expect(card(page, 'One')).toBeVisible()
  await expect(offer).toHaveCount(0)
  await newEntry(page)
  await page.keyboard.type('Three')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(offer).toBeVisible()
  await offer.getByRole('button', { name: 'Not now' }).click()
  await expect(offer).toHaveCount(0)
  await restart(page)
  await expect(card(page, 'Three')).toBeVisible()
  await expect(offer).toHaveCount(0)
})

test.describe('on an Android phone', () => {
  const finger = (page: Page) => page.getByRole('switch', { name: 'Open with your fingerprint' })
  const asked = (page: Page) => page.evaluate(() => window.finger.asked)
  const setFinger = (page: Page, right: boolean) =>
    page.evaluate((right) => {
      window.finger.right = right
    }, right)

  test('a fingerprint opens it, asked for once each time, and the PIN still works', async ({
    page,
    openJournal,
  }) => {
    await onPhoneWithFinger(page)
    await openJournal(page, [{ text: SECRET }])
    await setPin(page)
    // Tried before it is switched on, so a finger that doesn't work is noticed here.
    await setFinger(page, false)
    await finger(page).click()
    await expect(page.getByText('The fingerprint wasn’t recognised')).toBeVisible()
    await expect(finger(page)).not.toBeChecked()
    await setFinger(page, true)
    await finger(page).click()
    await expect(finger(page)).toBeChecked()

    await go(page, '/journal')
    await expect(card(page, SECRET)).toBeVisible()
    expect(await asked(page)).toBe(1)

    // Closed without a finger. It doesn't ask again by itself: the button does, or the PIN opens it.
    await setFinger(page, false)
    await page.getByRole('button', { name: 'Lock now' }).click()
    await expect.poll(() => asked(page)).toBe(2)
    await setHidden(page, true)
    await setHidden(page, false)
    await page.waitForTimeout(300)
    expect(await asked(page)).toBe(2)
    await setFinger(page, true)
    await page.getByRole('button', { name: 'Use fingerprint' }).click()
    await expect(card(page, SECRET)).toBeVisible()
    await setFinger(page, false)
    await page.getByRole('button', { name: 'Lock now' }).click()
    await typePin(page, PIN)
    await expect(card(page, SECRET)).toBeVisible()
  })

  test('the journal stays out of the recent apps while it has a lock, and only the journal', async ({
    page,
    openJournal,
  }) => {
    await onPhoneWithFinger(page)
    await openJournal(page, [{ text: SECRET }])
    const isPrivate = () => page.evaluate(() => window.finger.screenIsPrivate)
    await expect(card(page, SECRET)).toBeVisible()
    expect(await isPrivate()).toBe(false)
    await setPin(page)
    expect(await isPrivate()).toBe(false)
    await goTo(page, 'Journal')
    await expect.poll(isPrivate).toBe(true)
    await goTo(page, 'Today')
    await expect.poll(isPrivate).toBe(false)
  })

  test('a phone without a usable fingerprint doesn’t offer one', async ({ page, openJournal }) => {
    await onPhoneWithFinger(page, { ready: false })
    await openJournal(page)
    await setPin(page)
    await expect(page.getByRole('button', { name: 'Change PIN' })).toBeVisible()
    await expect(finger(page)).toHaveCount(0)
  })
})
