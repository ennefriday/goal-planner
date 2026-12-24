import type { Page } from '@playwright/test'
import { onAndroid, type PhoneOptions } from '../phone'
import { button, expect, press, Q, skip, test, title, write } from './open'

/** To the last screen, with a habit in the evening unless `when` says otherwise. */
async function toEnd(page: Page, when = 'Evening') {
  await skip(page, Q.areas)
  await skip(page, Q.goal)
  await write(page, Q.habit, 'Read')
  await page.getByRole('radio', { name: when }).check()
  await press(page, 'Next')
  await press(page, 'Later today')
  await expect(title(page, Q.end)).toBeVisible()
}
const asked = (page: Page) =>
  page.evaluate(() => window.phone.calls.filter((call) => call === 'requestPermissions').length)

test('the phone is asked by the tap on "Remind me", and only then', async ({ page, open }) => {
  await onAndroid(page, { display: 'prompt' })
  await open()
  await toEnd(page)
  await expect(button(page, 'Remind me at 20:00')).toBeVisible()
  expect(await asked(page)).toBe(0)
  await press(page, 'Remind me at 20:00')
  await expect(page.getByRole('status').getByText('Reminder on, 20:00')).toBeVisible()
  expect(await asked(page)).toBe(1)
  await expect
    .poll(() => page.evaluate(() => Object.values(window.phone.records).map(({ title }) => title)))
    .toContain('Read')
})

test('a habit without a time has nothing to remind at', async ({ page, open }) => {
  await onAndroid(page, { display: 'prompt' })
  await open()
  await toEnd(page, 'Any time')
  await expect(button(page, 'Open today')).toBeVisible()
  await expect(button(page, /^Remind me/)).toHaveCount(0)
})

for (const [display, words] of [
  ['granted', 'Reminder on, 20:00'],
  ['denied', 'Reminders are off on this phone.'],
] as const satisfies [PhoneOptions['display'], string][]) {
  test(`when the phone already said ${display}`, async ({ page, open }) => {
    await onAndroid(page, { display })
    await open()
    await toEnd(page)
    await expect(page.getByText(words)).toBeVisible()
    await expect(button(page, /^Remind me/)).toHaveCount(0)
    expect(await asked(page)).toBe(0)
  })
}
