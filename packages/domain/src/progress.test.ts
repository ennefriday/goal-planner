import { describe, expect, it } from 'vitest'
import {
  goalProgress,
  type MilestoneStep,
  milestoneProgress,
  type PlanStep,
  planProgress,
  type Steps,
  type TaskStep,
} from './progress'

const trashed = { deletedAt: '2026-12-20T10:00:00Z' }
const archived = { archivedAt: '2026-12-20T10:00:00Z' }

/** The given number of done tasks out of a total. */
const tasks = (done: number, total: number): TaskStep[] =>
  Array.from({ length: total }, (_, i) => ({ status: i < done ? 'done' : 'todo' }))

const milestone = (own: Partial<MilestoneStep> = {}): MilestoneStep => ({
  status: 'in_progress',
  manualProgress: null,
  tasks: [],
  ...own,
})
const byHand = (manualProgress: number) => milestone({ manualProgress })
const plan = (own: Partial<PlanStep> = {}): PlanStep => ({
  status: 'active',
  milestones: [],
  tasks: [],
  ...own,
})
const steps = (own: Partial<Steps>) =>
  goalProgress({ mode: 'steps', plans: [], milestones: [], tasks: [], ...own })

describe('milestoneProgress', () => {
  it('is the share of its tasks that are done', () => {
    expect(milestoneProgress(milestone({ tasks: tasks(6, 10) }))).toBe(60)
    expect(milestoneProgress(milestone({ tasks: tasks(0, 8) }))).toBe(0)
  })

  it('ignores the value set by hand and the status while it has tasks', () => {
    const own = { tasks: tasks(1, 2), manualProgress: 90 }
    expect(milestoneProgress(milestone(own))).toBe(50)
    expect(milestoneProgress(milestone({ ...own, status: 'completed' }))).toBe(50)
  })

  it('without tasks is 0, 100 once completed, or the value set by hand', () => {
    expect(milestoneProgress(milestone({ status: 'not_started' }))).toBe(0)
    expect(milestoneProgress(milestone({ status: 'completed' }))).toBe(100)
    expect(milestoneProgress(byHand(40))).toBe(40)
    expect(milestoneProgress({ ...byHand(40), status: 'completed' })).toBe(100)
    expect(milestoneProgress(byHand(140))).toBe(100)
  })

  it('leaves out cancelled, trashed and archived tasks', () => {
    const left = [
      { status: 'cancelled' },
      { status: 'todo', ...trashed },
      { status: 'todo', ...archived },
    ]
    expect(milestoneProgress(milestone({ tasks: [...tasks(1, 2), ...left] as TaskStep[] }))).toBe(
      50,
    )
    expect(milestoneProgress(milestone({ tasks: left as TaskStep[], manualProgress: 30 }))).toBe(30)
  })
})

describe('goal progress by tasks and milestones', () => {
  it('counts each milestone equally and all loose tasks together as one more', () => {
    const milestones = [milestone({ tasks: tasks(6, 10) }), milestone({ tasks: tasks(0, 8) })]
    expect(steps({ milestones, tasks: tasks(1, 2) })).toBe(37)
  })

  it('averages five milestones', () => {
    expect(steps({ milestones: [100, 60, 30, 20, 0].map(byHand) })).toBe(42)
  })

  it('works with only milestones or only loose tasks', () => {
    expect(steps({ milestones: [milestone({ status: 'completed' }), milestone()] })).toBe(50)
    expect(steps({ tasks: tasks(3, 4) })).toBe(75)
  })

  it('counts the milestones and tasks of its plans as its own', () => {
    // Milestones 100 and 0, and one group of four loose tasks with one done.
    const plans = [
      plan({ milestones: [milestone({ status: 'completed' })], tasks: tasks(0, 1) }),
      plan({ tasks: tasks(1, 2) }),
    ]
    expect(steps({ plans, milestones: [milestone()], tasks: tasks(0, 1) })).toBe(42)
  })

  it('has no value when there is nothing to measure', () => {
    expect(steps({})).toBeNull()
    expect(steps({ plans: [plan()] })).toBeNull()
    expect(steps({ tasks: [{ status: 'cancelled' }], milestones: [milestone(trashed)] })).toBeNull()
  })

  it('leaves out cancelled and archived milestones and plans with everything in them', () => {
    for (const out of [{ status: 'cancelled' as const }, archived]) {
      const milestones = [byHand(80), milestone({ ...out, tasks: tasks(0, 3) })]
      const plans = [plan({ ...out, milestones: [milestone()], tasks: tasks(0, 3) })]
      expect(steps({ plans, milestones })).toBe(80)
    }
  })

  it('counts the tasks of a trashed milestone or plan as loose, since they stay usable', () => {
    expect(
      steps({ milestones: [byHand(100), milestone({ ...trashed, tasks: tasks(1, 2) })] }),
    ).toBe(75)
    const inPlan = plan({
      ...trashed,
      milestones: [milestone({ tasks: tasks(1, 1) })],
      tasks: tasks(0, 1),
    })
    expect(steps({ milestones: [byHand(100)], plans: [inPlan] })).toBe(75)
  })

  it('stays at 99 until the last step is done', () => {
    expect(steps({ tasks: tasks(299, 300) })).toBe(99)
    expect(steps({ tasks: tasks(300, 300) })).toBe(100)
  })

  it('counts plans that are drafts, on hold or completed', () => {
    for (const status of ['draft', 'on_hold', 'completed'] as const) {
      expect(steps({ plans: [plan({ status, tasks: tasks(1, 2) })] })).toBe(50)
    }
  })
})

describe('planProgress', () => {
  it('uses the same rule on its own contents', () => {
    const milestones = [milestone({ tasks: tasks(6, 10) }), milestone({ tasks: tasks(0, 8) })]
    expect(planProgress(plan({ milestones, tasks: tasks(1, 2) }))).toBe(37)
    expect(planProgress(plan())).toBeNull()
  })

  it('still shows the progress of a plan that is itself cancelled', () => {
    expect(planProgress(plan({ status: 'cancelled', tasks: tasks(1, 2) }))).toBe(50)
  })
})

describe('goal progress by number', () => {
  const number = (start: number | null, target: number | null, current: number | null) =>
    goalProgress({ mode: 'number', start, target, current })

  it('is how far the number has come from start to target', () => {
    expect(number(0, 500_000, 125_000)).toBe(25)
    expect(number(10, 20, 15)).toBe(50)
    expect(number(-10, 10, 0)).toBe(50)
  })

  it('works for going down', () => {
    expect(number(90, 70, 90)).toBe(0)
    expect(number(90, 70, 85)).toBe(25)
    expect(number(90, 70, 70)).toBe(100)
  })

  it('stays between 0 and 100', () => {
    expect(number(0, 24, 30)).toBe(100)
    expect(number(90, 70, 95)).toBe(0)
    expect(number(90, 70, 60)).toBe(100)
  })

  it('is 0 before the first update, and starts from 0 when no start is set', () => {
    expect(number(90, 70, null)).toBe(0)
    expect(number(null, 24, 6)).toBe(25)
  })

  it('has no value without a target', () => {
    expect(number(0, null, 5)).toBeNull()
  })

  it('is all or nothing when the target equals the start', () => {
    expect(number(70, 70, 70)).toBe(100)
    expect(number(70, 70, 72)).toBe(0)
  })

  it('reaches exactly 100 with decimals', () => {
    expect(number(0.1, 0.7, 0.7)).toBe(100)
  })
})

describe('goal progress by hand', () => {
  it('is the value the user set, held between 0 and 100', () => {
    expect(goalProgress({ mode: 'manual', percent: 45 })).toBe(45)
    expect(goalProgress({ mode: 'manual', percent: 120 })).toBe(100)
    expect(goalProgress({ mode: 'manual', percent: -5 })).toBe(0)
    expect(goalProgress({ mode: 'manual', percent: null })).toBe(0)
  })
})
