import { addDays, type Day, dayOf, momentOf, monthOf } from './day'
import {
  type HabitHistory,
  isScheduledOn,
  LATE_DAYS,
  occasionsOf,
  unitOf,
  versionOn,
} from './schedule'

const DAYS_AHEAD = 7
const MINUTE = 60_000
/**
 * Minutes after the set time. Asleep, Android 11 and older let an app send only one reminder every nine
 * minutes, so they stay further apart than that.
 */
const FOLLOW_UPS_AFTER = [15, 45]
export const MAX_FOLLOW_UPS = FOLLOW_UPS_AFTER.length
/** Android refuses an app's 501st alarm. Half of that is days of reminders, and quick to go through. */
const MOST_AT_ONCE = 250

export interface ReminderHabit {
  id: string
  name: string
  history: HabitHistory
  /** Without times it shares the general reminder. `followUps` null means the usual number. */
  times: readonly { time: string; followUps: number | null }[]
}

export interface ReminderSettings {
  enabled: boolean
  /** When habits without a time are brought up, such as "20:00". */
  generalTime: string
  followUps: number
}

/** Everything saved that decides the reminders. */
export interface ReminderFacts {
  /** Active habits, in the user's order. */
  habits: readonly ReminderHabit[]
  settings: ReminderSettings
  dayEndsAt: number
}

/** One set time on one of the user's days. A first reminder, its follow-ups and its snooze share it. */
export interface ReminderSlot {
  /** Null for the general reminder. */
  habitId: string | null
  day: Day
  time: string
}

export interface Snooze extends ReminderSlot {
  until: Date
}

export interface ReminderMoment {
  now: Date
  timeZone: string
  snoozes: readonly Snooze[]
}

export interface PlannedReminder extends ReminderSlot {
  /** A positive 32-bit number. The same reminder has the same one every time. */
  id: number
  at: Date
  kind: 'first' | 'follow_up' | 'snooze' | 'general'
  /** The habit, or for the general reminder every habit still open. */
  names: string[]
}

type Draft = Omit<PlannedReminder, 'id'> & { key: string }

/** The first day whose logs count for reminders: this week's and this month's, also two days ago. */
export function firstReminderLog(today: Day): Day {
  return addDays(monthOf(addDays(today, -LATE_DAYS)).start, -6)
}

/** Every reminder of the next seven days, nearest first. */
export function planReminders(facts: ReminderFacts, moment: ReminderMoment): PlannedReminder[] {
  const { settings, dayEndsAt } = facts
  const { now, timeZone, snoozes } = moment
  if (!settings.enabled) return []
  const today = dayOf(now, timeZone, dayEndsAt)
  const isSnoozed = (slot: ReminderSlot) => snoozes.some((snooze) => isSameSlot(snooze, slot))
  const drafts: Draft[] = []

  for (const snooze of snoozes) {
    const open = openIn(facts, snooze, today)
    if (open.length === 0) continue
    const { until, ...slot } = snooze
    drafts.push(draft(slot, until, 'snooze', 'snooze', open))
  }

  for (let ahead = 0; ahead <= DAYS_AHEAD; ahead++) {
    const day = addDays(today, ahead)
    const dayEnd = momentOf(addDays(day, 1), clock(dayEndsAt), timeZone)
    // A time before the day ends, such as 00:30, comes on the next date.
    const momentIn = (time: string) =>
      momentOf(time < clock(dayEndsAt) ? addDays(day, 1) : day, time, timeZone)

    for (const habit of facts.habits) {
      if (habit.times.length === 0 || !isOpenOn(habit, day, today)) continue
      const times = [...new Map(habit.times.map((each) => [each.time, each])).values()]
        .map((each) => ({ ...each, at: momentIn(each.time) }))
        .sort((a, b) => a.at.getTime() - b.at.getTime())
      for (const [index, { time, followUps, at }] of times.entries()) {
        const slot = { habitId: habit.id, day, time }
        if (isSnoozed(slot)) continue
        drafts.push(draft(slot, at, 'first', '0', [habit]))
        const stop = times[index + 1]?.at ?? dayEnd
        FOLLOW_UPS_AFTER.slice(0, followUps ?? settings.followUps).forEach((minutes, step) => {
          const again = new Date(at.getTime() + minutes * MINUTE)
          if (again < stop) drafts.push(draft(slot, again, 'follow_up', `${step + 1}`, [habit]))
        })
      }
    }

    const general = { habitId: null, day, time: settings.generalTime }
    const open = openIn(facts, general, today)
    if (open.length > 0 && !isSnoozed(general)) {
      drafts.push(draft(general, momentIn(general.time), 'general', '0', open))
    }
  }

  const until = new Date(now.getTime() + DAYS_AHEAD * 24 * 60 * MINUTE)
  return withIds(
    drafts
      .filter(({ at }) => at > now && at < until)
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, MOST_AT_ONCE),
  )
}

/** Should a reminder that has already come stay on the screen? */
export function isReminderNeeded(
  facts: ReminderFacts,
  { now, timeZone, snoozes }: ReminderMoment,
  slot: ReminderSlot,
): boolean {
  if (!facts.settings.enabled) return false
  if (snoozes.some((snooze) => snooze.until > now && isSameSlot(snooze, slot))) return false
  return openIn(facts, slot, dayOf(now, timeZone, facts.dayEndsAt)).length > 0
}

const isSameSlot = (a: ReminderSlot, b: ReminderSlot) =>
  a.habitId === b.habitId && a.day === b.day && a.time === b.time

/** The habits a reminder is about that are still open on its day. */
function openIn({ habits }: ReminderFacts, { habitId, day }: ReminderSlot, today: Day) {
  if (day < addDays(today, -LATE_DAYS)) return []
  return habits.filter(
    (habit) =>
      (habitId === null ? habit.times.length === 0 : habit.id === habitId) &&
      isOpenOn(habit, day, today),
  )
}

/** Scheduled and not done, and for a weekly or monthly habit, its target not reached. */
function isOpenOn({ history }: ReminderHabit, day: Day, today: Day): boolean {
  if (!isScheduledOn(history, day)) return false
  if (history.logs.some((log) => log.done && log.day === day)) return false
  const version = versionOn(history.versions, day)
  if (!version || unitOf(version) === 'day') return true
  // Older weeks and months don't matter here, and walking through years of them would be slow.
  const from = firstReminderLog(today)
  const recent = history.firstDay < from ? { ...history, firstDay: from } : history
  const period = occasionsOf(recent, day > today ? day : today).find(
    (occasion) => occasion.unit !== 'day' && occasion.end >= day,
  )
  return !period || period.done < period.target
}

const draft = (
  slot: ReminderSlot,
  at: Date,
  kind: PlannedReminder['kind'],
  step: string,
  habits: readonly ReminderHabit[],
): Draft => ({
  ...slot,
  at,
  kind,
  names: habits.map((habit) => habit.name),
  key: [slot.habitId ?? 'general', slot.day, slot.time, step].join(' '),
})

function withIds(drafts: Draft[]): PlannedReminder[] {
  const taken = new Set<number>()
  return drafts.map(({ key, ...reminder }) => {
    let id = reminderId(key)
    while (taken.has(id)) id = (id % 0x7fffffff) + 1
    taken.add(id)
    return { id, ...reminder }
  })
}

/** A positive 32-bit number, always the same for the same text (FNV-1a). */
export function reminderId(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  }
  return hash >>> 1 || 1
}

/** Minutes after midnight as "03:00". */
function clock(minutes: number): string {
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`
}
