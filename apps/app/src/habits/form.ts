import type { HabitDetails, HabitTime } from '@goalwren/data'
import {
  numberWords,
  parseNumber,
  type Schedule,
  scheduleWords,
  timeWords,
  type Weekday,
  type WeekStart,
} from '@goalwren/domain'
import type { Parent } from '../links/belongs-to'
import type { AreaChoice } from './area'

/** How often, as it is typed. Numbers stay text until they are saved. */
export interface RhythmForm {
  rhythm: Schedule['type']
  weekdays: Weekday[]
  perWeek: string
  perMonth: string
  everyDays: string
}

/** The habit form as it is typed. */
export interface HabitForm extends AreaChoice, RhythmForm {
  name: string
  times: HabitTime[]
  target: string
  unit: string
  /** What one tap adds. Empty means 1. */
  step: string
  /** What the habit belongs to. Null is nothing. */
  parent: Parent
}

/** The form's fields for a schedule. The other kinds keep a sensible start, for when one is chosen. */
export const rhythmOf = (schedule: Schedule): RhythmForm => ({
  rhythm: schedule.type,
  weekdays: schedule.type === 'weekdays' ? [...schedule.weekdays] : [1, 2, 3, 4, 5],
  perWeek: schedule.type === 'weekly' ? String(schedule.timesPerPeriod) : '3',
  perMonth: schedule.type === 'monthly' ? String(schedule.timesPerPeriod) : '4',
  everyDays: schedule.type === 'every_n_days' ? String(schedule.everyNDays) : '3',
})

const NEW: HabitForm = {
  name: '',
  ...rhythmOf({ type: 'daily' }),
  times: [],
  target: '',
  unit: '',
  step: '1',
  categoryId: null,
  parent: null,
  newArea: null,
}

/** An item keeps only its nearest parent, so at most one of these is set. */
export function parentOf({ goalId, planId, milestoneId, taskId }: HabitDetails['habit']): Parent {
  if (taskId) return { type: 'tasks', id: taskId }
  if (milestoneId) return { type: 'milestones', id: milestoneId }
  if (planId) return { type: 'plans', id: planId }
  return goalId ? { type: 'goals', id: goalId } : null
}

/** `parent` is what a new habit belongs to at first. */
export function formOf(details?: HabitDetails, parent: Parent = null): HabitForm {
  if (!details) return { ...NEW, parent }
  const { habit, schedule, targetAmount, times } = details
  return {
    ...NEW,
    name: habit.name,
    ...rhythmOf(schedule),
    times,
    target: targetAmount === null ? '' : String(targetAmount),
    unit: habit.unit ?? '',
    step: String(habit.step ?? 1),
    categoryId: habit.categoryId,
    parent: parentOf(habit),
  }
}

export function scheduleOf(form: RhythmForm) {
  switch (form.rhythm) {
    case 'weekdays':
      return { type: form.rhythm, weekdays: form.weekdays }
    case 'weekly':
      return { type: form.rhythm, timesPerPeriod: parseNumber(form.perWeek) }
    case 'monthly':
      return { type: form.rhythm, timesPerPeriod: parseNumber(form.perMonth) }
    case 'every_n_days':
      return { type: form.rhythm, everyNDays: parseNumber(form.everyDays) }
    default:
      return { type: form.rhythm }
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const isChanged = (form: HabitForm, before: HabitForm) => !same(form, before)

/** Counting is on as soon as something is typed. A unit without a number is then told apart as a mistake. */
export const counts = (form: HabitForm) => form.target.trim() !== '' || form.unit.trim() !== ''

export const changesSchedule = (form: HabitForm, before: HabitForm) =>
  !same(scheduleOf(form), scheduleOf(before)) || form.target !== before.target

/** As it is stored: null for the usual 1. */
function stepOf({ step }: HabitForm): number | null {
  const value = step.trim() === '' ? 1 : parseNumber(step)
  return value === 1 ? null : value
}

/** Only what differs, so an edit never undoes what another device changed in the meantime. */
export function changesOf(form: HabitForm, before: HabitForm) {
  return {
    ...(form.name !== before.name && { name: form.name }),
    ...(form.unit !== before.unit && { unit: form.unit }),
    ...(form.categoryId !== before.categoryId && { categoryId: form.categoryId }),
    ...(!same(form.parent, before.parent) && { parent: form.parent }),
    ...(!same(scheduleOf(form), scheduleOf(before)) && { schedule: scheduleOf(form) }),
    ...(form.target !== before.target && { targetAmount: parseNumber(form.target) }),
    ...(!Object.is(stepOf(form), stepOf(before)) && { step: stepOf(form) }),
    ...(!same(form.times, before.times) && { times: form.times }),
  }
}

export const newHabitOf = (form: HabitForm) => ({
  name: form.name,
  unit: form.unit,
  categoryId: form.categoryId,
  parent: form.parent,
  schedule: scheduleOf(form),
  times: form.times,
  ...(counts(form) && {
    kind: 'amount' as const,
    targetAmount: parseNumber(form.target),
    step: stepOf(form),
  }),
})

/** The parts of the form that open and close. */
export type Part = 'schedule' | 'times' | 'target' | 'belongs' | 'area'

/** Which part holds a wrong field, by the name the storage layer gives it. */
export function partOf(field: string): Part | undefined {
  if (field.startsWith('schedule')) return 'schedule'
  if (field.startsWith('times')) return 'times'
  if (field === 'targetAmount' || field === 'unit' || field === 'step') return 'target'
  if (field.startsWith('parent')) return 'belongs'
  if (field === 'categoryId' || field === 'newArea') return 'area'
  return undefined
}

export function rhythmWords(form: RhythmForm, weekStart: WeekStart): string {
  const schedule = scheduleOf(form)
  const number = schedule.timesPerPeriod ?? schedule.everyNDays ?? 1
  if (!(number >= 1) || (form.rhythm === 'weekdays' && form.weekdays.length === 0)) {
    return 'Not chosen yet'
  }
  return scheduleWords(schedule, { weekStart })
}

export const timesWords = (times: readonly HabitTime[]) =>
  times.length ? times.map(({ time }) => (time ? timeWords(time) : '…')).join(', ') : 'Any time'

export function targetWords(form: HabitForm): string {
  const target = parseNumber(form.target)
  return target > 0 ? `${numberWords(target)} ${form.unit}`.trim() : 'Off'
}

/** Times people often want, offered in this order as the starting point of a new one. */
const USUAL = ['08:00', '12:00', '18:00', '21:00', '06:00', '15:00']
export const nextTime = (times: readonly HabitTime[]): HabitTime => ({
  time: USUAL.find((time) => !times.some((given) => given.time === time)) ?? '',
  followUps: null,
})
