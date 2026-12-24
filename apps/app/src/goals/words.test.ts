import type { ActivityLine, GoalSummary } from '@goalwren/data'
import { expect, it } from 'vitest'
import { historyWords } from './history-words'
import { linePoints } from './line-points'
import { countOf, dateWords, isLate, joinWords, timeWords } from './words'

const TODAY = '2026-12-23'
const goal = (more: object) =>
  ({
    status: 'in_progress',
    archivedAt: null,
    targetDate: '2026-12-20',
    ...more,
  }) as GoalSummary['goal']

it('only an open goal can be late', () => {
  expect([isLate(goal({}), TODAY), timeWords(goal({}), TODAY)]).toEqual([true, '3 days late'])
  for (const [change, words] of [
    [{ status: 'completed' }, 'Completed'],
    [{ status: 'on_hold' }, 'On hold'],
    [{ archivedAt: 'x' }, 'Archived'],
  ] as const) {
    expect([isLate(goal(change), TODAY), timeWords(goal(change), TODAY)]).toEqual([false, words])
  }
  expect(timeWords(goal({ targetDate: null }), TODAY)).toBeNull()
})

it('writes days, counts and lists as people say them', () => {
  expect(dateWords(TODAY, TODAY)).toBe('Today')
  expect(dateWords('2026-12-22', TODAY)).toBe('Yesterday')
  expect(dateWords('2026-12-03', TODAY)).not.toContain('2026')
  expect(dateWords('2025-12-03', TODAY)).toContain('2025')
  expect(joinWords([countOf(1, 'plan'), countOf(0, 'milestone'), countOf(3, 'task')])).toBe(
    '1 plan and 3 tasks',
  )
  expect(joinWords(['a', 'b', 'c'])).toBe('a, b and c')
})

it('history names what it happened to, and survives actions it does not know', () => {
  const line = (more: object) =>
    ({ detail: { name: 'Buy shoes' }, ...more }) as unknown as ActivityLine
  expect(historyWords(line({ itemType: 'goals', action: 'created' }))).toBe('Goal added')
  expect(historyWords(line({ itemType: 'tasks', action: 'done' }))).toBe('Task done: Buy shoes')
  expect(historyWords(line({ itemType: 'plans', action: 'moved' }))).toBe('Plan changed: Buy shoes')
})

it('the line keeps a value until the day of the next one', () => {
  const days = [
    { day: '2026-12-01', percent: 0 },
    { day: '2026-12-06', percent: 40 },
    { day: '2026-12-11', percent: 40 },
  ]
  expect(linePoints(days)).toBe('L0 100 H50 V60 H100 V60')
})
