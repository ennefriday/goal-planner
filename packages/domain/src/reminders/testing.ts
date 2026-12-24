/** What the tests of the reminders share. */
import type { Day } from '../day'
import { NOTIFY_DEFAULTS, NOTIFY_TYPES, type NotifySettings, type NotifyType } from '../notify'
import type { Schedule } from '../schedule'
import type { ReminderFacts, ReminderHabit, ReminderMoment, ReminderTask } from './facts'
import { planReminders } from './plan'

/** A Wednesday. */
export const TODAY = '2026-12-23'
export const at = (iso: string) => new Date(iso)
/** 05:30 in Lagos, one hour ahead of UTC. */
export const EARLY: ReminderMoment = {
  now: at('2026-12-23T04:30:00Z'),
  timeZone: 'Africa/Lagos',
  snoozes: [],
}

export type HabitOptions = {
  id?: string
  name?: string
  schedule?: Schedule
  startsOn?: string
  times?: string[]
  followUps?: number | null
  done?: string[]
  pauses?: { startsOn: string; endsOn: string | null }[]
  endedOn?: string
}

export const habit = ({
  id = 'pray',
  name = 'Pray',
  schedule = { type: 'daily' },
  startsOn = '2026-01-01',
  times = ['06:00'],
  followUps = null,
  done = [],
  pauses = [],
  endedOn,
}: HabitOptions = {}): ReminderHabit => ({
  id,
  name,
  times: times.map((time) => ({ time, followUps })),
  history: {
    firstDay: startsOn,
    versions: [{ ...schedule, startsOn, weekStart: 'monday' }],
    pauses,
    endedOn,
    logs: done.map((day) => ({ day, done: true })),
  },
})

export const task = (
  title: string,
  dueDate: Day | null = TODAY,
  dueTime: string | null = null,
  more: Partial<ReminderTask> = {},
): ReminderTask => ({
  id: title,
  title,
  dueDate,
  dueTime,
  remind: null,
  reminderAt: null,
  ...more,
})

type Change = { [T in keyof NotifySettings]?: Partial<NotifySettings[T]> }
/** The settings with only these types on, at their usual times. */
export function only(types: readonly NotifyType[], change: Change = {}): NotifySettings {
  const settings = structuredClone(NOTIFY_DEFAULTS)
  for (const type of NOTIFY_TYPES) settings[type].enabled = types.includes(type)
  for (const [key, value] of Object.entries(change)) {
    const old = settings[key as keyof NotifySettings]
    const isObject = typeof old === 'object' && old !== null
    Object.assign(settings, { [key]: isObject ? { ...old, ...(value as object) } : value })
  }
  return settings
}
export const ALL = only(NOTIFY_TYPES)
export const NIGHT = { from: '22:00', to: '07:00' }

export const facts = (change: Partial<ReminderFacts> = {}): ReminderFacts => ({
  settings: ALL,
  dayEndsAt: 0,
  weekStart: 'monday',
  habits: [],
  routines: [],
  tasks: [],
  lateTasks: 0,
  deadlines: [],
  checkIns: [],
  firstUse: null,
  ...change,
})

export type Planned = ReturnType<typeof planReminders>
/** Everything that is planned, but for the last one that says it is over. That has its own tests. */
export const plan = (change: Partial<ReminderFacts>, moment: Partial<ReminderMoment> = {}) =>
  planReminders(facts(change), { ...EARLY, ...moment }).filter(
    ({ parts }) => parts[0]?.type !== 'paused',
  )

const word = ({ type, names, late, inDays, day }: Planned[number]['parts'][number], on: Day) =>
  [
    type,
    names.join('+'),
    late && `${late} late`,
    inDays !== undefined && `in ${inDays}`,
    day !== on && day,
  ]
    .filter(Boolean)
    .join(' ')
/** Each as "12-23T07:00 morning Buy milk, goal Run in 7". The time is in UTC. */
export const lines = (planned: Planned) =>
  planned.map(
    ({ at, parts, on }) =>
      `${at.toISOString().slice(5, 16)} ${parts.map((part) => word(part, on)).join(', ')}`,
  )
