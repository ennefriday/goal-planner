/** What a notification is about. It is kept on the phone, so older shapes stay readable. */
import { type Day, parseDay } from '../day'
import type { NotifyType } from '../notify'

/** Which switch each kind belongs to. The one that says the reminders are over belongs to all of them. */
const TYPES = {
  habit: 'habits',
  routine: 'habits',
  /** Every habit without a time, once a day. */
  general: 'habits',
  task: 'tasks',
  morning: 'morning',
  goal: 'deadlines',
  milestone: 'deadlines',
  evening: 'evening',
  review: 'review',
  paused: null,
} as const satisfies Record<string, NotifyType | null>
export type SlotType = keyof typeof TYPES

/** One thing to remind about on one of the user's days. A first reminder, its follow-ups and its snooze share it. */
export interface ReminderSlot {
  type: SlotType
  /** Of the habit, routine, task, goal or milestone. */
  id?: string
  day: Day
  time: string
}

export const notifyTypeOf = ({ type }: ReminderSlot): NotifyType | null => TYPES[type]

export const isSameSlot = (a: ReminderSlot, b: ReminderSlot): boolean =>
  a.type === b.type && a.id === b.id && a.day === b.day && a.time === b.time

/** A habit, routine or task: the user set it, so it stays apart from the app's own ones. */
export const isUsersOwn = ({ type }: ReminderSlot): boolean =>
  type === 'habit' || type === 'routine' || type === 'task'

/**
 * What the phone kept. Before there were tasks it was one slot, with the id of a habit, a routine or neither. On Android
 * another app can hand over anything as a tap, so what makes no sense is left out.
 */
export function readSlots(saved: unknown): ReminderSlot[] {
  if (Array.isArray(saved)) return saved.flatMap(readSlot)
  return readSlot(saved)
}

function readSlot(saved: unknown): ReminderSlot[] {
  if (typeof saved !== 'object' || saved === null) return []
  const { type, id, habitId, routineId, day, time } = saved as Record<string, unknown>
  if (typeof day !== 'string' || !parseDay(day)) return []
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return []
  if (typeof type === 'string') {
    if (!Object.hasOwn(TYPES, type)) return []
    return [{ type: type as SlotType, ...(typeof id === 'string' && { id }), day, time }]
  }
  if (typeof habitId === 'string') return [{ type: 'habit', id: habitId, day, time }]
  if (typeof routineId === 'string') return [{ type: 'routine', id: routineId, day, time }]
  return [{ type: 'general', day, time }]
}
