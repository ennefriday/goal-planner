import { expect, test } from 'vitest'
import { FIRST_GOAL, planFor, stepsTo } from './goals'

test('a known goal has its own plan, whatever its capitals', () => {
  expect(planFor(' Pass my EXAM ').area).toBe('education')
  expect(stepsTo(FIRST_GOAL, 2).map((step) => step.kind)).toEqual([
    'Habit',
    'Task',
    'Milestone',
    'Milestone',
    'Milestone',
    'Goal',
  ])
})

test('any other goal is met with questions', () => {
  const steps = stepsTo('learn the kora', 1)
  expect(steps.map((step) => step.name)).toEqual([
    'What could you do every day?',
    'What can you do this week?',
    'Learn the kora',
  ])
})

test('one habit is enough', () => {
  expect(stepsTo(FIRST_GOAL, 0)).toHaveLength(2)
})
