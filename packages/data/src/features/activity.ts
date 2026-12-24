import { type Day, dayOf } from '@goalwren/domain'
import type { Store } from '../store'
import type { Row } from '../tables'

export interface ActivityLine extends Row<'activity'> {
  /** The user's own day it happened on. */
  day: Day
}

/** What happened, newest first. Lines are added by the other features and never change. */
export const activity = (store: Store) => ({
  list: async (
    of: { goalId: string } | { itemId: string } | null,
    limit = 100,
  ): Promise<ActivityLine[]> => {
    const { db, device, userId } = store
    const [index, id] = !of
      ? []
      : 'goalId' in of
        ? ['[goalId+at]', of.goalId]
        : ['[itemId+at]', of.itemId]
    const lines = index
      ? db.activity.where(index).between([id, ''], [id, '\uffff'])
      : db.activity.orderBy('at')
    const dayEndsAt = (await db.profiles.get(userId))?.dayEndsAt ?? 0
    return (await lines.reverse().limit(limit).toArray()).map((line) => ({
      ...line,
      day: dayOf(new Date(line.at), device.timeZone(), dayEndsAt),
    }))
  },
})
