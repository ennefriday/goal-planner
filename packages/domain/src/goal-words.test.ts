import { describe, expect, it } from 'vitest'
import { addDays } from './day'
import { deadlineWords, progressWords } from './goal-words'
import { goalProgress } from './progress'

const TODAY = '2026-12-23'

it.each([
  [0, 'Today'],
  [1, 'Tomorrow'],
  [2, 'In 2 days'],
  [12, 'In 12 days'],
  [59, 'In 59 days'],
  [60, 'In 2 months'],
  [200, 'In 7 months'],
  [800, 'In 2 years'],
  [-1, '1 day late'],
  [-3, '3 days late'],
  [-90, '3 months late'],
])('a deadline %i days away reads "%s"', (days, words) => {
  expect(deadlineWords(addDays(TODAY, days), TODAY)).toBe(words)
})

describe('progressWords', () => {
  const tasks = (done: number, total: number) =>
    Array.from({ length: total }, (_, n) => ({ status: n < done ? 'done' : 'todo' }) as const)
  const milestone = (done: number, total: number) => ({
    status: 'in_progress' as const,
    manualProgress: null,
    tasks: tasks(done, total),
  })
  const steps = (more: object) =>
    ({ mode: 'steps', plans: [], milestones: [], tasks: [], ...more }) as const

  it('names what the percentage counts, in the example from DOMAIN-RULES.md', () => {
    const goal = steps({ milestones: [milestone(6, 10), milestone(0, 8)], tasks: tasks(2, 2) })
    expect(goalProgress(goal)).toBe(53)
    expect(progressWords(goal)).toEqual({
      done: '1 of 3 parts done',
      rule: 'Each milestone is one part. Tasks outside a milestone are one part together.',
    })
  })

  it('speaks of tasks or milestones when there is only one kind', () => {
    expect(progressWords(steps({ tasks: tasks(3, 8) }))).toEqual({ done: '3 of 8 tasks done' })
    expect(progressWords(steps({ tasks: tasks(0, 1) })).done).toBe('0 of 1 task done')
    expect(progressWords(steps({ milestones: [milestone(2, 2), milestone(0, 1)] }))).toEqual({
      done: '1 of 2 milestones done',
      rule: 'Each milestone counts the same.',
    })
    expect(progressWords(steps({})).done).toBe('No steps yet')
  })

  it('leaves out what goalProgress leaves out', () => {
    const cancelled = { ...milestone(0, 3), status: 'cancelled' }
    const plans = [{ status: 'active', milestones: [cancelled], tasks: tasks(1, 2) }]
    const goal = steps({ plans, tasks: [{ status: 'cancelled' }] })
    expect([progressWords(goal).done, goalProgress(goal)]).toEqual(['1 of 2 tasks done', 50])
  })

  it('reads numbers up, and down from a start', () => {
    const up = { mode: 'number', start: 0, target: 500_000, current: 45_000 } as const
    expect(progressWords(up, 'saved', 'en').done).toBe('45,000 of 500,000 saved')
    const down = { mode: 'number', start: 90, target: 75, current: null } as const
    expect(progressWords(down, 'kg', 'en').done).toBe('90 kg now, from 90 to 75')
    expect(progressWords({ mode: 'manual', percent: 20 }).done).toBe('Set by hand')
  })
})
