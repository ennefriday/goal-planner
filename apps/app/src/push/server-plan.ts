import type { PushItem } from '@goalwren/data'
import {
  listOf,
  type NotifyType,
  type ReminderFacts,
  type ReminderMoment,
  type SavedList,
  type SharedPlan,
  shareReminders,
} from '@goalwren/domain'
import { forServer } from '@goalwren/platform/reminders'
import { toReminder } from '../reminders/words'

/** The server takes 200 KB, and Postgres counts up to a tenth more than this does. */
const MOST_BYTES = 170_000

export interface ServerPlan extends SharedPlan {
  items: PushItem[]
  list: SavedList
}

const bytesOf = (items: PushItem[]) => new TextEncoder().encode(JSON.stringify(items)).length

/** What the server gets, as much as it takes. What is too much goes from the far end. */
export function planForServer(
  facts: ReminderFacts,
  moment: ReminderMoment,
  silenced: readonly NotifyType[],
  { mostBytes = MOST_BYTES, serverOnly = false } = {},
): ServerPlan {
  let most: number | undefined
  for (;;) {
    const shared = shareReminders(facts, moment, most, serverOnly)
    const items = shared.server.map((planned) => forServer(toReminder(planned), silenced))
    if (items.length < 2 || bytesOf(items) <= mostBytes) {
      return { ...shared, items, list: listOf(items) }
    }
    most = Math.floor(items.length * 0.8)
  }
}
