import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { daysAgo, expect, test as habits, settled, TODAY } from '../habits/open'

export { daysAgo, expect, settled, TODAY }

export type SeedEntry = {
  text: string
  title?: string
  /** Tiptap's document. Made from the text when left out. */
  body?: object
  /** How many days ago. */
  ago?: number
  mood?: number
  kind?: 'daily' | 'reflection'
  tags?: string[]
  goal?: string
}

const paragraphs = (text: string) => ({
  type: 'doc',
  content: text.split('\n').map((line) => ({
    type: 'paragraph',
    ...(line && { content: [{ type: 'text', text: line }] }),
  })),
})

/** The columns of a text, as the editor saves it. */
export const wordsOf = (text: string, title: string | null = null, body?: object) => ({
  title,
  body: body ?? paragraphs(text),
  plain_text: text,
})

/** Seeds entries with their tags and goals. Returns the entries' ids in the same order. */
export function plant(server: FakeSupabase, me: { id: string }) {
  const made = new Map<string, string>()
  const once = (key: string, make: () => string) => {
    const id = made.get(key) ?? make()
    made.set(key, id)
    return id
  }
  return (entries: SeedEntry[]) =>
    entries.map(
      ({ text, title, body, ago = 0, mood = null, kind = 'daily', tags = [], goal }, n) => {
        const goal_id =
          goal && once(`goal ${goal}`, () => server.save(me, 'goals', { title: goal }))
        // The later in the list, the older.
        const at = new Date(Date.parse(`${daysAgo(ago)}T07:00:00Z`) - n * 1000).toISOString()
        const fields = {
          ...wordsOf(text, title ?? null, body),
          day: daysAgo(ago),
          mood,
          kind,
          goal_id,
        }
        const id = server.save(me, 'journal_entries', fields, undefined, at)
        for (const name of tags) {
          const tag_id = once(`tag ${name}`, () => server.save(me, 'tags', { name }))
          const link = { entry_id: id, tag_id }
          server.save(me, 'journal_entry_tags', link, fixedId('journal_entry_tags', id, tag_id))
        }
        return id
      },
    )
}

/** Goes to an address and waits for its screen. While someone writes on a phone there are no tabs to wait for. */
export async function go(page: Page, path: string) {
  await page.goto(path)
  await opened(page)
}
/** Opens the app again, as after closing it. */
export async function restart(page: Page) {
  await page.reload()
  await opened(page)
}
async function opened(page: Page) {
  await expect(page.locator('main h1').first()).toBeAttached()
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
}

type OpenJournal = (page: Page, entries?: SeedEntry[], path?: string) => Promise<string[]>

/** Opens the journal, or another path, with entries this user already has. Gives their ids. */
export const test = habits.extend<{ openJournal: OpenJournal }>({
  openJournal: ({ server, me, openApp }, use) =>
    use(async (page, entries = [], path = '/journal') => {
      const ids = plant(server, me)(entries)
      await openApp(page)
      await go(page, path)
      return ids
    }),
})

export const paper = (page: Page) => page.getByRole('textbox', { name: 'Text', exact: true })
export const title = (page: Page) => page.getByRole('textbox', { name: 'Title' })
export const styles = (page: Page) => page.getByRole('toolbar', { name: 'Text style' })
/** An entry in a list, by any of its words. */
export const card = (page: Page, words: string | RegExp) =>
  page.getByRole('main').getByRole('link').filter({ hasText: words })

/** Starts a new entry with the button the screen offers. */
export async function newEntry(page: Page) {
  await page
    .getByRole('link', { name: /^(New entry|Write something)$/ })
    .or(page.getByRole('button', { name: 'New entry' }))
    .filter({ visible: true })
    .first()
    .click()
  await expect(paper(page)).toBeFocused()
}

/** The entries as the server has them: their words, oldest first. */
export const saved = (server: FakeSupabase, me: { id: string }) =>
  [...server.data.account(me.id).rows.values()]
    .filter(({ table, row }) => table === 'journal_entries' && !row.deleted_at)
    .map(({ row }) => [row.title, row.plain_text].filter(Boolean).join(': '))

/** Pretends that the app goes out of sight, or comes back. */
export const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (hidden ? 'hidden' : 'visible'),
    })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)

export async function typePin(page: Page, pin: string) {
  for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click()
}

export const PIN = '4826'

/** Sets a PIN in Settings, as the user would. */
export async function setPin(page: Page, pin = PIN) {
  await go(page, '/settings/lock')
  await page.getByRole('button', { name: 'Set a PIN' }).click()
  await typePin(page, pin)
  await page.getByRole('button', { name: 'Next' }).click()
  await typePin(page, pin)
  await expect(page.getByText('Your journal has a lock now')).toBeVisible()
  // The sheet takes its step out of the history as it closes. A page that is opened in that moment is refused, so
  // this waits as long as a hand would.
  await page.waitForFunction(() => !history.state?.goalwrenSheets)
  await page.waitForTimeout(300)
}
