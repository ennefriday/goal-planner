/** What the steps of a routine show on a day, and which one comes next. */

export type StepState = 'open' | 'done' | 'skipped'

interface Step {
  title: string
  state: StepState
  /** Done outside the routine, such as a habit ticked on Today. */
  elsewhere: boolean
}

/**
 * A habit's own log decides whether its step is done, so unticking it elsewhere counts here too. A habit that
 * counts is done here once something is logged with "Done": one glass is a finished step, not a finished day.
 */
export function stepOf(
  isHabit: boolean,
  answer: StepState | undefined,
  log?: { done: boolean; amount: number | null },
): Pick<Step, 'state' | 'elsewhere'> {
  if (!isHabit) return { state: answer ?? 'open', elsewhere: false }
  if (log?.done) return { state: 'done', elsewhere: answer !== 'done' }
  if (answer === 'done' && !log?.amount) return { state: 'open', elsewhere: false }
  return { state: answer ?? 'open', elsewhere: false }
}

const isAnswered = ({ state }: Pick<Step, 'state'>) => state !== 'open'

/** Every step is done or skipped. */
export const isComplete = (steps: readonly Pick<Step, 'state'>[]): boolean =>
  steps.length > 0 && steps.every(isAnswered)

/** The next step still open after this place, or else the first one before it. Null when none is left. */
export function nextOpen(steps: readonly Pick<Step, 'state'>[], after = -1): number | null {
  const ahead = steps.findIndex((step, index) => index > after && !isAnswered(step))
  const any = ahead < 0 ? steps.findIndex((step) => !isAnswered(step)) : ahead
  return any < 0 ? null : any
}

/** The steps right before this one that need nothing, because they were done outside the routine. */
export function passedOver<T extends Step>(steps: readonly T[], index: number): T[] {
  const before = steps.slice(0, index)
  return before.slice(before.findLastIndex((step) => !step.elsewhere) + 1)
}

/** "3 of 5", or once it is over with something skipped, "4 done, 1 skipped". */
export function runWords(steps: readonly Pick<Step, 'state'>[]): string {
  const skipped = steps.filter(({ state }) => state === 'skipped').length
  if (isComplete(steps) && skipped > 0) return `${steps.length - skipped} done, ${skipped} skipped`
  return `${steps.filter(isAnswered).length} of ${steps.length}`
}

/** Set times first, in order. What has the same time, or none, keeps the order it came in. */
export const inTimeOrder = <T>(items: readonly T[], timeOf: (item: T) => string | null): T[] =>
  items.toSorted((a, b) => (timeOf(a) ?? '99').localeCompare(timeOf(b) ?? '99'))
