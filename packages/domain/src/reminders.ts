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

/** A routine with a set time. It reminds once for everything in it. */
export interface ReminderRoutine {
  id: string
  name: string
  /** A day is done once every step of it is done or skipped. */
  history: HabitHistory
  time: string
  habitIds: readonly string[]
  /** Has steps that are not habits, so there is something to do on every planned day. */
  hasSimpleSteps: boolean
}

/** Everything saved that decides the reminders. */
export interface ReminderFacts {
  /** Active habits, in the user's order. */
  habits: readonly ReminderHabit[]
  /** Those with a time and at least one step. */
  routines: readonly ReminderRoutine[]
  settings: ReminderSettings
  dayEndsAt: number
}

/** One set time on one of the user's days. A first reminder, its follow-ups and its snooze share it. */
export interface ReminderSlot {
  /** Null for a routine and for the general reminder. */
  habitId: string | null
  /** Only there for a routine. */
  routineId?: string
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
  /** The habit or routine, or for the general reminder every habit still open. */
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

    for (const item of timedOn(facts, day, today)) {
      const times = [...new Map(item.times.map((each) => [each.time, each])).values()]
        .map((each) => ({ ...each, at: momentIn(each.time) }))
        .sort((a, b) => a.at.getTime() - b.at.getTime())
      for (const [index, { time, followUps, at }] of times.entries()) {
        const slot = { ...item.about, day, time }
        if (isSnoozed(slot)) continue
        drafts.push(draft(slot, at, 'first', '0', [item]))
        const stop = times[index + 1]?.at ?? dayEnd
        FOLLOW_UPS_AFTER.slice(0, followUps ?? settings.followUps).forEach((minutes, step) => {
          const again = new Date(at.getTime() + minutes * MINUTE)
          if (again < stop) drafts.push(draft(slot, again, 'follow_up', `${step + 1}`, [item]))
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

export const isSameSlot = (a: ReminderSlot, b: ReminderSlot): boolean =>
  a.habitId === b.habitId && a.routineId === b.routineId && a.day === b.day && a.time === b.time

type About = Pick<ReminderSlot, 'habitId' | 'routineId'>
type Timed = { about: About; name: string; times: ReminderHabit['times'] }

/** The routines and habits that remind at their own times on a day and are still open on it. */
function timedOn(facts: ReminderFacts, day: Day, today: Day): Timed[] {
  const { habits, routines } = facts
  const inRoutines = habitsInRoutines(facts, day, today)
  return [
    ...routines
      .filter((routine) => isAsked(routine, habits, day) && isOpenOn(routine, day, today))
      .map(({ id, name, time }) => ({
        about: { habitId: null, routineId: id },
        name,
        times: [{ time, followUps: null }],
      })),
    ...habits
      .filter(({ id, times }) => times.length > 0 && !inRoutines.has(id))
      .filter((habit) => isOpenOn(habit, day, today))
      .map(({ id, name, times }) => ({ about: { habitId: id }, name, times })),
  ]
}

/** Is it a day of the routine, and is there anything in it that day? */
function isAsked(
  { history, habitIds, hasSimpleSteps }: ReminderRoutine,
  habits: readonly ReminderHabit[],
  day: Day,
): boolean {
  if (!isScheduledOn(history, day)) return false
  if (hasSimpleSteps) return true
  return habits.some((habit) => habitIds.includes(habit.id) && isScheduledOn(habit.history, day))
}

/**
 * The habits that a routine reminds about on a day, so they don't by themselves. A weekly routine that had its
 * times on other days asks for nothing more, and leaves its habits to their own times.
 */
function habitsInRoutines({ habits, routines }: ReminderFacts, day: Day, today: Day): Set<string> {
  return new Set(
    routines
      .filter((routine) => isAsked(routine, habits, day))
      .filter((routine) => isDoneOn(routine, day) || isOpenOn(routine, day, today))
      .flatMap(({ habitIds }) => habitIds),
  )
}

/** What a reminder is about, as far as it is still open on its day. */
function openIn(
  facts: ReminderFacts,
  { habitId, routineId, day }: ReminderSlot,
  today: Day,
): readonly { name: string }[] {
  if (day < addDays(today, -LATE_DAYS)) return []
  const { habits, routines } = facts
  if (routineId !== undefined) {
    return routines.filter(
      (routine) =>
        routine.id === routineId && isAsked(routine, habits, day) && isOpenOn(routine, day, today),
    )
  }
  const open = habits.filter((habit) => isOpenOn(habit, day, today))
  if (habitId !== null) return open.filter((habit) => habit.id === habitId)
  const inRoutines = habitsInRoutines(facts, day, today)
  return open.filter(({ id, times }) => times.length === 0 && !inRoutines.has(id))
}

type WithDays = Pick<ReminderHabit, 'history'>

const isDoneOn = ({ history }: WithDays, day: Day): boolean =>
  history.logs.some((log) => log.done && log.day === day)

/** Scheduled and not done, and for a weekly or monthly schedule, its target not reached. */
function isOpenOn(item: WithDays, day: Day, today: Day): boolean {
  const { history } = item
  if (!isScheduledOn(history, day) || isDoneOn(item, day)) return false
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
  about: readonly { name: string }[],
): Draft => ({
  ...slot,
  at,
  kind,
  names: about.map(({ name }) => name),
  key: [slot.habitId ?? slot.routineId ?? 'general', slot.day, slot.time, step].join(' '),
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
