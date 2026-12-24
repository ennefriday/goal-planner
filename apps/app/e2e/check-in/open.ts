import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, expect, restart, settled, TODAY, test as tasks } from '../tasks/open'

export { daysAgo, expect, restart, settled, TODAY }

export type SeedCheckIn = {
  /** Days ago. */
  day: number
  mood?: number
  win?: string
  improve?: string
  top?: string[]
}
type Account = { server: FakeSupabase; me: { id: string } }

/** A check-in this user already has. */
export function plantCheckIn({ server, me }: Account, { day, top, ...row }: SeedCheckIn) {
  const date = daysAgo(day)
  const at = `${date}T06:00:00Z`
  server.save(
    me,
    'check_ins',
    { day: date, ...row, top_task_ids: top, morning_at: top && at, evening_at: row.mood && at },
    fixedId('check_ins', me.id, date),
  )
}

/** The check-ins as the server has them, by day. */
export const savedCheckIns = ({ server, me }: Account) =>
  Object.fromEntries(
    [...server.data.account(me.id).rows.values()]
      .filter(({ table }) => table === 'check_ins')
      .map(({ row }) => [row.day, row]),
  ) as Record<string, Record<string, unknown>>

/** Moves the clock, as when the app is opened again later. The time is in Lagos. */
export async function timeIs(page: Page, time: string, day = TODAY) {
  await page.clock.setFixedTime(`${day}T${time}:00+01:00`)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

export const checkIn = (page: Page) => page.getByRole('region', { name: 'Check-in' })
export const ask = (page: Page) =>
  checkIn(page).getByRole('button', { name: /^What matters today\?/ })
export const face = (page: Page, name: string) =>
  checkIn(page).getByRole('radio', { name, exact: true })
export const line = (page: Page) => checkIn(page).getByRole('button', { name: /Change$/ })

/** Opens "What matters today?" */
export async function choose(page: Page) {
  await ask(page).or(line(page)).click()
  const sheet = page.getByRole('dialog', { name: 'What matters today?' })
  await expect(sheet).toBeVisible()
  return sheet
}

export const test = tasks
