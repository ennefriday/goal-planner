import type { MilestoneNode, PlanNode, StepTask } from '@goalwren/data'
import { describe, expect, it } from 'vitest'
import {
  listWords,
  milestoneDetail,
  milestoneLine,
  planCount,
  planDetail,
  planLine,
  progressWords,
  timelineLine,
} from './words'

const TODAY = '2026-12-23'
type Status = 'todo' | 'done' | 'cancelled'
const tasks = (...all: Status[]) => all.map((status) => ({ task: { status } })) as StepTask[]
const milestone = (fields: object, progress = 0, inside: StepTask[] = []) =>
  ({
    milestone: { status: 'not_started', dueDate: null, completedAt: null, ...fields },
    progress,
    tasks: inside,
  }) as unknown as MilestoneNode
const plan = (fields: object) =>
  ({ status: 'active', startDate: null, endDate: null, ...fields }) as unknown as PlanNode['plan']

it('lists only what there is', () => {
  const all = (tasks: number, habits: number) =>
    listWords([
      [1, 'milestone'],
      [tasks, 'task'],
      [habits, 'habit'],
    ])
  expect(all(3, 2)).toBe('1 milestone, 3 tasks and 2 habits')
  expect(all(0, 2)).toBe('1 milestone and 2 habits')
  expect(all(0, 0)).toBe('1 milestone')
})

describe('progress in words', () => {
  it.each([
    [milestone({}), ''],
    [milestone({}, 40), '40%'],
    [milestone({}, 50, tasks('done', 'todo', 'cancelled')), '1 of 2 tasks'],
    [milestone({}, 100, tasks('done')), '1 task done'],
    [milestone({}, 100, tasks('done', 'done')), 'All 2 tasks done'],
    [milestone({}, 30, tasks('cancelled')), '30%'],
  ])('%#', (node, words) => expect(progressWords(node)).toBe(words))
})

describe('the line under a milestone', () => {
  it('says when it is due, and what is overdue first', () => {
    const due = (dueDate: string) => milestoneLine(milestone({ dueDate }, 40), TODAY)
    expect(due(TODAY)).toEqual({ text: 'Due today · 40%' })
    expect(due('2026-12-24').text).toBe('Due tomorrow · 40%')
    expect(due('2026-12-22')).toMatchObject({
      overdue: expect.stringMatching(/^Overdue, .*22/),
      text: '40%',
    })
  })

  it('is short once nothing is left to do', () => {
    const done = milestone({ status: 'completed', dueDate: '2026-12-01' }, 100)
    expect(milestoneLine(done, TODAY)).toEqual({ text: 'Completed' })
    expect(timelineLine(done, TODAY)).toEqual({ text: 'Completed' })
  })

  it('counts the distance on the timeline', () => {
    const line = (dueDate: string | null) => timelineLine(milestone({ dueDate }), TODAY)
    expect(line('2026-12-26')).toEqual({ text: 'In 3 days' })
    expect(line('2026-12-20')).toEqual({ overdue: 'Overdue, 3 days ago', text: '' })
    expect(line(null)).toEqual({ text: '' })
  })

  it('says how it stands on its own page', () => {
    expect(milestoneDetail(milestone({}, 20), TODAY).text).toBe('In\u00a0progress')
    expect(milestoneDetail(milestone({}), TODAY).text).toBe('Not\u00a0started')
  })
})

describe('the line under a plan', () => {
  it('leaves out what is usual', () => {
    const line = (fields: object) => planLine({ plan: plan(fields) } as PlanNode, TODAY)
    expect(line({})).toEqual({ text: '' })
    expect(line({ status: 'draft', endDate: '2026-12-24' }).text).toBe('Draft · Until tomorrow')
    expect(line({ endDate: '2026-12-20' }).overdue).toMatch(/^Overdue, /)
    // Nobody is late with something that is on hold.
    expect(line({ status: 'on_hold', endDate: '2026-12-20' }).overdue).toBeUndefined()
  })

  it('says how much time is left', () => {
    const left = (endDate: string, status = 'active') =>
      planDetail(plan({ endDate, status }), TODAY).text
    expect(left('2027-01-02')).toMatch(/· 10 days left$/)
    expect(left(TODAY)).toMatch(/· Ends today$/)
    expect(left('2027-01-02', 'on_hold')).not.toMatch(/left/)
    expect(planDetail(plan({ endDate: '2026-12-20' }), TODAY).overdue).toBe(
      'Overdue, ended 3 days ago',
    )
  })

  it('counts milestones, or tasks when there are none', () => {
    const nodes = [milestone({}, 100), milestone({}, 50), milestone({ status: 'cancelled' })]
    expect(planCount({ milestones: nodes, tasks: tasks('todo') })).toBe('1 of 2 milestones done')
    expect(planCount({ milestones: [], tasks: tasks('done', 'todo') })).toBe('1 of 2 tasks done')
  })
})
