import type { Page } from '@playwright/test'
import { fixedId } from '../../../../packages/data/src/ids'
import type { FakeSupabase } from '../fake-supabase'
import { expect, TODAY } from '../habits/open'

export type SeedBadge = { key: string; day?: string; name?: string }

/** Badges that this user already has, from another device or an earlier day. */
export function saveBadges(server: FakeSupabase, user: { id: string }, badges: SeedBadge[]) {
  for (const { key, day = TODAY, name } of badges) {
    const row = { badge_key: key, earned_on: day, detail: name ? { name } : null }
    server.save(user, 'badges_earned', row, fixedId('badges_earned', user.id, key))
  }
}

/** The connection comes back, so the app looks for what other devices did. Again and again, until `then` is true. */
export const whenSynced = (page: Page, then: () => Promise<void>) =>
  expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await then()
  }).toPass({ timeout: 15_000 })

/** The card that rises when something is earned. */
export const card = (page: Page) => page.locator('[data-reward]')
