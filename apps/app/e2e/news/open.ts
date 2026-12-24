import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import { daysAgo, expect, settled, TODAY, test as work } from '../progress-work/open'

export { daysAgo, expect, settled, TODAY }
export const TOMORROW = daysAgo(-1)

type Account = { server: import('../fake-supabase').FakeSupabase; me: { id: string } }
type Table = Parameters<Account['server']['save']>[1]
type Fields = Parameters<Account['server']['save']>[2]

/** A row made a month ago, so that its deadlines have had their moments. */
const before = ({ server, me }: Account, table: Table, fields: Fields, id?: string) =>
  server.save(me, table, fields, id, `${daysAgo(29)}T08:00:00Z`)

export const id = (n: number) => `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`
export const LONG = 'Learn enough Portuguese to argue with the neighbours about the hedge'

/** One of everything the list can hold, except the week. */
export function saveNews(account: Account) {
  const { me } = account
  const area = before(account, 'categories', {
    name: 'Faith',
    color: 'spiritual',
    icon: 'flame',
    sort: 0,
  })
  const goal = (n: number, title: string, fields: Fields = {}) =>
    before(
      account,
      'goals',
      { title, status: 'in_progress', progress_mode: 'steps', sort: n, ...fields },
      id(n),
    )
  goal(1, 'Finish the course', { category_id: area, target_date: daysAgo(-7) })
  goal(2, LONG, { target_date: daysAgo(3) })
  goal(3, 'Paint the kitchen', { status: 'completed', completed_at: `${TODAY}T07:00:00Z` })
  before(account, 'milestones', {
    goal_id: id(1),
    title: 'Hand in the last paper',
    status: 'not_started',
    due_date: TOMORROW,
  })
  account.server.save(
    me,
    'badges_earned',
    { badge_key: 'first_goal_completed', earned_on: daysAgo(1), detail: null },
    fixedId('badges_earned', me.id, 'first_goal_completed'),
    `${daysAgo(1)}T09:00:00Z`,
  )
  const entry = { title: 'The long walk', day: daysAgo(2), kind: 'daily' }
  const words = (plain_text: string) => ({
    body: { type: 'doc', content: [] },
    plain_text,
  })
  before(account, 'journal_entries', { ...entry, ...words('One') }, id(20))
  before(account, 'journal_entries', {
    ...entry,
    ...words('Two'),
    conflict_of: id(20),
  })
}

export const bell = (page: Page) => page.getByRole('link', { name: /^News/ })
export const dot = (page: Page) => bell(page).locator('[data-dot]')
export const rows = (page: Page) =>
  page.locator('main li').locator('a, button').filter({ visible: true })
export const row = (page: Page, name: string | RegExp) => rows(page).filter({ hasText: name })
export const day = (page: Page, name: string) => page.getByRole('region', { name })

export async function openNews(page: Page) {
  await bell(page).click()
  await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible()
}

export const test = work
