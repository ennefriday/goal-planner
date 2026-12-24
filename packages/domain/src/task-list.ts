import { addDays, type Day, type WeekStart, weekOf } from './day'

/** The headings of the task list, in the order they are shown. */
export const TASK_GROUPS = ['overdue', 'today', 'week', 'later', 'none'] as const
export type TaskGroup = (typeof TASK_GROUPS)[number]

/** Where an unfinished task belongs. "This week" ends with the user's own week. */
export function groupOf(dueDate: Day | null, today: Day, weekStart: WeekStart): TaskGroup {
  if (dueDate === null) return 'none'
  if (dueDate < today) return 'overdue'
  if (dueDate === today) return 'today'
  return dueDate <= weekOf(today, weekStart).end ? 'week' : 'later'
}

interface Ordered {
  sort: number | null
  dueDate: Day | null
  dueTime: string | null
  priority: number | null
  createdAt: string
}

/** Tasks the user has put in order come first, in that order. The rest go by date, time, priority and age. */
export function compareTasks(a: Ordered, b: Ordered): number {
  return (
    nullsLast(a.sort, b.sort) ||
    nullsLast(a.dueDate, b.dueDate) ||
    nullsLast(a.dueTime, b.dueTime) ||
    (b.priority ?? 0) - (a.priority ?? 0) ||
    nullsLast(a.createdAt, b.createdAt)
  )
}

function nullsLast<T extends number | string>(a: T | null, b: T | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return a < b ? -1 : 1
}

interface Placed {
  id: string
  sort: number | null
}

/**
 * The `sort` values to save after one item moved. `items` is the new order. Usually only the moved item
 * changes, so two devices that each move something rarely undo each other.
 */
export function sortsAfterMove(items: readonly Placed[], movedId: string): Placed[] {
  const at = items.findIndex(({ id }) => id === movedId)
  if (at < 0) return []
  const changes: Placed[] = []
  // Items without a place come after all others, so the ones that are now above it need a place too.
  let above: number | null = null
  for (const { id, sort } of items.slice(0, at)) {
    above = sort ?? (above ?? 0) + 1
    if (sort === null) changes.push({ id, sort: above })
  }
  const below = items[at + 1]?.sort ?? null
  const place = between(above, below)
  // No room is left between the two, or they never had different places.
  if (place === null) return items.map(({ id }, index) => ({ id, sort: index + 1 }))
  return [...changes, { id: movedId, sort: place }]
}

function between(above: number | null, below: number | null): number | null {
  if (above === null) return below === null ? 1 : below - 1
  if (below === null) return above + 1
  const middle = (above + below) / 2
  return above < middle && middle < below ? middle : null
}

/** The Monday, or the user's own first day, of next week. */
export const nextWeek = (today: Day, weekStart: WeekStart): Day =>
  addDays(weekOf(today, weekStart).end, 1)
