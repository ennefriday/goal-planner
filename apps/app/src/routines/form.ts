import type { RoutineDetails } from '@goalwren/data'
import { type RhythmForm, rhythmOf, scheduleOf } from '../habits/form'
import type { Parent } from '../links/belongs-to'

export interface FormStep {
  /** Tells the steps apart on the form. */
  key: string
  /** Only a saved step has one. */
  id?: string
  /** Null for a simple step. */
  habitId: string | null
  title: string
}

export interface RoutineForm extends RhythmForm {
  name: string
  steps: FormStep[]
  /** What is typed in the line for a new step, and not added yet. */
  typed: string
  /** Null is any time. Empty while it is being typed. */
  time: string | null
  goal: Parent<'goals'>
}

export type StartName = keyof typeof STARTS

/** Starting points. Everything in them can be changed before they are saved. */
export const STARTS = {
  Morning: ['Drink a glass of water', 'Make the bed', 'Stretch for five minutes', 'Plan the day'],
  Evening: ['Tidy up for five minutes', 'Lay out clothes for tomorrow', 'Put the phone away'],
}

export const newStep = (title: string, habitId: string | null = null): FormStep => ({
  key: crypto.randomUUID(),
  habitId,
  title: title.trim(),
})

export const startOf = (name: StartName) => ({
  name,
  steps: STARTS[name].map((title) => newStep(title)),
})

export function formOf(details?: RoutineDetails, start?: StartName): RoutineForm {
  if (!details) {
    return {
      name: '',
      steps: [],
      typed: '',
      time: null,
      goal: null,
      ...rhythmOf({ type: 'daily' }),
      ...(start && startOf(start)),
    }
  }
  const { routine, schedule, allSteps } = details
  return {
    name: routine.name,
    steps: allSteps.map((step) => ({ ...step, key: step.id })),
    typed: '',
    time: routine.time,
    goal: routine.goalId ? { type: 'goals', id: routine.goalId } : null,
    ...rhythmOf(schedule),
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export const isChanged = (form: RoutineForm, before: RoutineForm) => !same(form, before)

/** Adds what is still in the line for a new step. */
export const withTyped = (form: RoutineForm): RoutineForm =>
  form.typed.trim()
    ? { ...form, typed: '', steps: [...form.steps, newStep(form.typed)] }
    : { ...form, typed: '' }

/** The steps as they are saved. One without a name was emptied, so it goes. */
const stepsOf = ({ steps }: RoutineForm) =>
  steps
    .filter(({ habitId, title }) => habitId || title.trim())
    .map(({ id, habitId, title }) => ({
      ...(id && { id }),
      ...(habitId ? { habitId } : { title }),
    }))

export type SavedStep = { id?: string } & ({ habitId: string } | { title: string })

export const newRoutineOf = (form: RoutineForm) => ({
  input: {
    name: form.name,
    schedule: scheduleOf(form),
    time: form.time,
    goalId: form.goal?.id ?? null,
  },
  steps: stepsOf(form) as SavedStep[],
})

/** Only what differs, so an edit never undoes what another device changed in the meantime. */
export function changesOf(form: RoutineForm, before: RoutineForm) {
  const [now, old] = [newRoutineOf(form), newRoutineOf(before)]
  const fields = ['name', 'schedule', 'time', 'goalId'] as const
  const changed = fields.filter((field) => !same(now.input[field], old.input[field]))
  return {
    patch: Object.fromEntries(changed.map((field) => [field, now.input[field]])) as Partial<
      typeof now.input
    >,
    steps: same(now.steps, old.steps) ? undefined : now.steps,
  }
}

/** The parts of the form that open and close. */
export type Part = 'schedule' | 'time' | 'goal'

/** Which part holds a wrong field, by the name the storage layer gives it. */
export function partOf(field: string): Part | undefined {
  if (field.startsWith('schedule')) return 'schedule'
  if (field === 'time') return 'time'
  if (field === 'goalId') return 'goal'
  return undefined
}

/** What is wrong with the steps. The storage layer names them by their place, and the whole list by nothing. */
export const stepsError = (errors: Record<string, string>): string | undefined =>
  Object.entries(errors).find(([field]) => /^(\d|$)/.test(field))?.[1]
