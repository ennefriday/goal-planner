/** The daily check-in: which half shows when, and what can be chosen in the morning. */
import { TZDate } from '@date-fns/tz'
import { type Day, dayOf } from './day'
import type { TaskGroup } from './task-list'

/** The five moods from low to high, stored as 1 to 5. They follow "Today was". */
export const MOODS = ['awful', 'bad', 'okay', 'good', 'great'] as const
/** How many tasks can matter on one day. */
export const MOST_TOP = 3

const NOON = 12
const EVENING = 17

export type PartOfDay = 'morning' | 'midday' | 'evening'

/**
 * How far the user's own `day` is at a moment. After midnight it is still evening, for as long as that day
 * lasts: the caller knows it hasn't ended, because it is on screen.
 */
export function partOfDay(day: Day, at: Date, timeZone: string): PartOfDay {
  const date = dayOf(at, timeZone)
  if (date > day) return 'evening'
  // Right after flying west the day on screen may not have begun yet.
  if (date < day) return 'midday'
  const hour = new TZDate(at, timeZone).getHours()
  return hour < NOON ? 'morning' : hour < EVENING ? 'midday' : 'evening'
}

export interface CheckInCard {
  half: 'morning' | 'evening'
  /** Then it is one quiet line. */
  done: boolean
}

/** What shows at the top of Today, if anything. `putAway` are the halves the user closed today. */
export function checkInCard(
  part: PartOfDay,
  checkIn: { morningAt: string | null; mood: number | null } | null,
  putAway: readonly CheckInCard['half'][],
): CheckInCard | null {
  const card = cardFor(part, checkIn)
  return card && !putAway.includes(card.half) ? card : null
}

function cardFor(part: PartOfDay, checkIn: Parameters<typeof checkInCard>[1]): CheckInCard | null {
  const felt = checkIn !== null && checkIn.mood !== null
  if (felt || part === 'evening') return { half: 'evening', done: felt }
  if (checkIn !== null && checkIn.morningAt !== null) return { half: 'morning', done: true }
  return part === 'morning' ? { half: 'morning', done: false } : null
}

interface Choice {
  task: { id: string; status: string }
}
const OFFERED: TaskGroup[] = ['today', 'overdue', 'none']

/** The tasks to choose from. `first` are on top in that order, whatever their date is. */
export function tasksToChoose<T extends Choice>(
  groups: readonly { group: TaskGroup; items: readonly T[] }[],
  first: readonly string[],
): T[] {
  const all = groups.flatMap(({ items }) => items)
  const top = first.flatMap((id) => all.find((item) => item.task.id === id) ?? [])
  const rest = OFFERED.flatMap((name) => groups.find(({ group }) => group === name)?.items ?? [])
  return [...top, ...rest.filter((item) => !top.includes(item))].filter(
    ({ task }) => task.status !== 'cancelled',
  )
}

/** The choice after a tap on a task, or null when there is no room for another. */
export function toggleTop(chosen: readonly string[], id: string): string[] | null {
  if (chosen.includes(id)) return chosen.filter((other) => other !== id)
  return chosen.length < MOST_TOP ? [...chosen, id] : null
}
