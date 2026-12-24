import type { Page } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { expect, test as habits, settled, TODAY } from '../habits/open'
import { rowsOf } from '../phone'
import { signIn } from '../signed-in'

export { expect, settled, TODAY }
export type Me = { id: string }

export const title = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { level: 1, name, exact: typeof name === 'string' })
export const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
export const field = (page: Page) => page.getByRole('textbox')
/** Skips this step once it has come. A second tap right after the first one doesn't count. */
export async function skip(page: Page, step: string) {
  await expect(title(page, step)).toBeVisible()
  await press(page, 'Skip')
}

/** Writes once this step has come. The field of the last one is there a moment longer. */
export async function write(page: Page, step: string, words: string) {
  await expect(title(page, step)).toBeVisible()
  await field(page).fill(words)
}
export const press = (page: Page, name: string | RegExp) => button(page, name).click()

export const Q = {
  areas: 'What do you want more of?',
  goal: 'One day I’ll…',
  habit: 'What small thing gets you there?',
  start: 'Start now?',
  end: 'That’s day one.',
  empty: 'You’re in.',
}

/** What this device has: goals, habits, and the days with a tick. */
export async function made(page: Page) {
  const live = async (table: string) =>
    (await rowsOf(page, table)).filter((row) => row.deletedAt === null)
  return {
    goals: (await live('goals')).map(({ title }) => title),
    habits: (await live('habits')).map(({ name }) => name),
    ticks: (await live('habit_logs')).filter(({ done }) => done).map(({ day }) => day),
  }
}

/** The account as the server has it. */
export const profileOf = (server: FakeSupabase, me: Me) =>
  server.data.account(me.id).get('profiles', me.id)

/** Closes the app and opens it again. */
export async function reopen(page: Page, path = '/') {
  await page.waitForTimeout(300)
  await page.goto(path)
}

/** Signed in with an account that was made just now: `me` has never seen the welcome. */
export const test = habits.extend<{ open: (path?: string) => Promise<void> }>({
  me: async ({ page, server }, use) => {
    const me = server.auth.addUser('new@example.com', 'secret words')
    await signIn(page, server, me)
    await use(me)
  },
  open: ({ page, me }, use) =>
    use(async (path = '/') => {
      expect(me.id).toBeTruthy()
      await page.clock.setFixedTime(`${TODAY}T09:00:00`)
      await page.goto(path)
      await expect(title(page, Q.areas)).toBeVisible()
    }),
})
