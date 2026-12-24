/** Does the server still have what comes after the phone's own part? The phone only remembers this much of its list. */
import { reminderId } from './ids'
import type { ReminderSlot } from './slots'

/** What is sent to the server for one notification, as far as this file cares. */
interface Sent {
  id: number
  /** An ISO time. */
  at: string
  slots: readonly ReminderSlot[]
}

/** Small enough to keep: a moment and a number that stands for everything the user would see. */
export interface SavedList {
  items: [at: number, seen: number][]
  /** When it says that the reminders are over. Null when nothing more was coming. */
  end: number | null
}

const isLast = ({ slots }: Sent) => slots[0]?.type === 'paused'

export function listOf(items: readonly Sent[]): SavedList {
  const last = items.find(isLast)
  return {
    items: items
      .filter((item) => !isLast(item))
      .map((item) => [Date.parse(item.at), reminderId(JSON.stringify(item))]),
    end: last ? Date.parse(last.at) : null,
  }
}

export const isSameList = (a: SavedList, b: SavedList): boolean =>
  JSON.stringify(a) === JSON.stringify(b)

/**
 * True when what the server has after `until` is what it should send. Its list is usually from an earlier day, so it may
 * begin sooner and end sooner than `now`. Then its own last one says that the reminders are over.
 */
export function isCovered(saved: SavedList, now: SavedList, until: Date): boolean {
  const end = saved.end ?? Number.POSITIVE_INFINITY
  // At its last minute that one stood in for the app's own ones, so the two may differ there.
  const between = ({ items }: SavedList) => items.filter(([at]) => at > until.getTime() && at < end)
  return end > until.getTime() && JSON.stringify(between(saved)) === JSON.stringify(between(now))
}
