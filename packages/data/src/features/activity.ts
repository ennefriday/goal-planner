import type { Store } from '../store'
import type { Row } from '../tables'

/** What happened, newest first. Lines are added by the other features and never change. */
export const activity = ({ db }: Store) => ({
  list: (
    of: { goalId: string } | { itemId: string } | null,
    limit = 100,
  ): Promise<Row<'activity'>[]> => {
    if (!of) return db.activity.orderBy('at').reverse().limit(limit).toArray()
    const [index, id] = 'goalId' in of ? ['[goalId+at]', of.goalId] : ['[itemId+at]', of.itemId]
    return db.activity
      .where(index)
      .between([id, ''], [id, '\uffff'])
      .reverse()
      .limit(limit)
      .toArray()
  },
})
