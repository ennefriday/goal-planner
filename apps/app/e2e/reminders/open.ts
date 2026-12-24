import type { Page } from '@playwright/test'
import '../phone'
import { expect, restart } from '../tasks/open'

/** What is set on the phone from now on, such as "12-23 14:00 tasks Call: It’s time." The time is in Lagos. */
export const planned = (page: Page) =>
  page.evaluate(() =>
    Object.values(window.phone.records)
      .filter(({ extra }) => Date.parse(extra.at) > Date.now())
      .sort((a, b) => a.extra.at.localeCompare(b.extra.at))
      .map(({ title, body, channelId, extra }) => {
        const local = new Date(Date.parse(extra.at) + 3_600_000).toISOString()
        return `${local.slice(5, 10)} ${local.slice(11, 16)} ${channelId} ${title}: ${body}`
      }),
  )

export const plannedFirst = (page: Page, count = 1) =>
  expect.poll(async () => (await planned(page)).slice(0, count))

/** Moves on to just after a notification has come, then taps it or one of its buttons. The app was closed. */
export async function tapWhenItComes(
  page: Page,
  title: string,
  actionId: 'tap' | 'done' | 'snooze' = 'tap',
) {
  const find = () =>
    page.evaluate((title) => {
      const all = Object.values(window.phone.records)
      return all
        .sort((a, b) => a.extra.at.localeCompare(b.extra.at))
        .find((each) => each.title === title && Date.parse(each.extra.at) > Date.now())
    }, title)
  await expect.poll(find).toBeDefined()
  const notification = await find()
  await page.clock.setFixedTime(Date.parse(notification?.extra.at ?? '') + 60_000)
  await restart(page)
  await page.evaluate((tap) => window.phone.tap(tap), { actionId, notification })
}
