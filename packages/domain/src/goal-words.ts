/** A goal's progress as people read it. */
import { type GoalMeasure, partsOf } from './progress'
import { amountWords, numberWords } from './words'

/** How a goal's percentage is worked out: what is done, and a rule where that needs one. */
export function progressWords(
  measure: GoalMeasure,
  unit: string | null = null,
  locale?: string,
): { done: string; rule?: string } {
  if (measure.mode === 'manual') return { done: 'Set by hand' }
  if (measure.mode === 'number') {
    const start = measure.start ?? 0
    const target = measure.target ?? 0
    const current = measure.current ?? start
    if (start === 0 && target > 0) return { done: amountWords(current, target, unit, locale) }
    const [now, from, to] = [current, start, target].map((value) => numberWords(value, locale))
    return { done: `${now} ${unit ?? ''}`.trim().concat(` now, from ${from} to ${to}`) }
  }
  const { milestones, tasks } = partsOf(measure)
  const count = ({ done, total }: { done: number; total: number }, name: string) =>
    `${done} of ${total} ${name}${total === 1 ? '' : 's'} done`
  if (milestones.total === 0) {
    return { done: tasks.total ? count(tasks, 'task') : 'No steps yet' }
  }
  if (tasks.total === 0) {
    const rule = milestones.total > 1 ? 'Each milestone counts the same.' : undefined
    return { done: count(milestones, 'milestone'), rule }
  }
  const allTasks = tasks.done === tasks.total
  return {
    done: count(
      { done: milestones.done + (allTasks ? 1 : 0), total: milestones.total + 1 },
      'part',
    ),
    rule: 'Each milestone is one part. Tasks outside a milestone are one part together.',
  }
}
