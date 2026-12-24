import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { TODAY, test } from '../habits/open'

export type SeedBadge = { key: string; day?: string; name?: string }

/** Badges that this user already has, from another device or an earlier day. */
export function saveBadges(server: FakeSupabase, user: { id: string }, badges: SeedBadge[]) {
  for (const { key, day = TODAY, name } of badges) {
    const row = { badge_key: key, earned_on: day, detail: name ? { name } : null }
    server.save(user, 'badges_earned', row, fixedId('badges_earned', user.id, key))
  }
}

/** The card that rises when something is earned. */
export const card = (page: Page) => page.locator('[data-reward]')

/** Without a connection the browser itself logs every request that fails, so the log says nothing about the app. */
export const offlineTest = test.extend<{ watched: undefined }>({
  watched: [({ page: _ }, use) => use(undefined), { auto: true }],
})
