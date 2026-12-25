import type { GoalSummary } from '@goalwren/data'
import { type Day, dayWords, numberWords, parseNumber } from '@goalwren/domain'
import { type Area, COLOUR_NAMES } from '@goalwren/ui/areas'
import type { AreaChoice } from '../habits/area'

/** The goal form as it is typed. Numbers stay text until they are saved. */
export interface GoalForm extends AreaChoice {
  title: string
  why: string
  /** The goal's own colour, or null for its area's. */
  colour: Area | null
  startDate: Day
  targetDate: Day
  measure: GoalSummary['goal']['progressMode']
  start: string
  target: string
  unit: string
  notes: string
}

const NEW: GoalForm = {
  title: '',
  why: '',
  categoryId: null,
  newArea: null,
  colour: null,
  startDate: '',
  targetDate: '',
  measure: 'steps',
  start: '',
  target: '',
  unit: '',
  notes: '',
}

const typed = (value: number | null) => (value === null ? '' : String(value))

export function formOf(goal?: GoalSummary['goal']): GoalForm {
  if (!goal) return NEW
  return {
    title: goal.title,
    why: goal.why ?? '',
    categoryId: goal.categoryId,
    newArea: null,
    colour: goal.color ?? null,
    startDate: goal.startDate ?? '',
    targetDate: goal.targetDate ?? '',
    measure: goal.progressMode,
    start: typed(goal.numberStart),
    target: typed(goal.numberTarget),
    unit: goal.numberUnit ?? '',
    notes: goal.notes ?? '',
  }
}

export const isChanged = (form: GoalForm, before: GoalForm) =>
  JSON.stringify(form) !== JSON.stringify(before)

const number = (text: string) => (text.trim() === '' ? null : parseNumber(text))

/** Only what differs, so an edit never undoes what another device changed in the meantime. */
export function changesOf(form: GoalForm, before: GoalForm) {
  const changed = (key: keyof GoalForm) => form[key] !== before[key]
  // The numbers are out of sight for the other two ways, so a mistake left in them must not block saving.
  const counts = form.measure === 'number'
  return {
    ...(changed('title') && { title: form.title }),
    ...(changed('why') && { why: form.why }),
    ...(changed('notes') && { notes: form.notes }),
    ...(changed('categoryId') && { categoryId: form.categoryId }),
    ...(changed('colour') && { color: form.colour }),
    ...(changed('startDate') && { startDate: form.startDate || null }),
    ...(changed('targetDate') && { targetDate: form.targetDate || null }),
    ...(changed('measure') && { progressMode: form.measure }),
    ...(counts && changed('start') && { numberStart: number(form.start) }),
    ...(counts && changed('target') && { numberTarget: number(form.target) }),
    ...(counts && changed('unit') && { numberUnit: form.unit }),
  }
}

export const newGoalOf = (form: GoalForm) => ({ ...changesOf(form, NEW), title: form.title })

/** The parts of the form that open and close. */
export type Part = 'why' | 'area' | 'colour' | 'dates' | 'measure' | 'notes'

const PARTS: Record<string, Part> = {
  why: 'why',
  notes: 'notes',
  categoryId: 'area',
  newArea: 'area',
  color: 'colour',
  startDate: 'dates',
  targetDate: 'dates',
  progressMode: 'measure',
  numberStart: 'measure',
  numberTarget: 'measure',
  numberUnit: 'measure',
}
/** Which part holds a wrong field, by the name the storage layer gives it. */
export const partOf = (field: string): Part | undefined => PARTS[field]

const DATE = { day: 'numeric', month: 'short', year: 'numeric' } as const

export function datesWords({ startDate, targetDate }: GoalForm): string {
  if (startDate && targetDate)
    return `${dayWords(startDate, DATE)} to ${dayWords(targetDate, DATE)}`
  if (targetDate) return `By ${dayWords(targetDate, DATE)}`
  return startDate ? `From ${dayWords(startDate, DATE)}` : 'No deadline'
}

/** What a goal without a colour of its own is. */
export const AREAS_COLOUR = 'Same as its area'
export const colourWords = ({ colour }: GoalForm): string =>
  colour ? COLOUR_NAMES[colour] : AREAS_COLOUR

export function measureWords({ measure, start, target, unit }: GoalForm): string {
  if (measure === 'steps') return 'By its steps'
  if (measure === 'manual') return 'By hand'
  const to = parseNumber(target)
  if (Number.isNaN(to)) return 'A number'
  return `${numberWords(parseNumber(start) || 0)} to ${numberWords(to)} ${unit}`.trim()
}
