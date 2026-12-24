import type { Day } from './day'
import type { MilestoneStep, PlanStep, TaskStep } from './progress'

type Task = TaskStep & { dueDate: Day | null }
type Milestone<T> = Omit<MilestoneStep, 'tasks'> & { dueDate: Day | null; tasks: readonly T[] }

/** Everything directly under a goal, each list in the user's order. */
interface Work<T, M> {
  plans: readonly (Omit<PlanStep, 'milestones' | 'tasks'> & {
    milestones: readonly M[]
    tasks: readonly T[]
  })[]
  milestones: readonly M[]
  tasks: readonly T[]
}

export type NextStep<T, M> = { type: 'task'; item: T } | { type: 'milestone'; item: M }

const RESTING = ['cancelled', 'completed', 'on_hold']

/**
 * What is left to do under a goal: by date, then in the user's order, with undated things last. A milestone
 * stands for itself only when no open task is left in it. Until then its tasks come first, and those without a
 * date take the milestone's.
 */
export function nextSteps<T extends Task, M extends Milestone<T>>(
  work: Work<T, M>,
): NextStep<T, M>[] {
  const found: { step: NextStep<T, M>; day: Day | null }[] = []
  const addTasks = (tasks: readonly T[], day: Day | null = null) => {
    const open = tasks.filter((task) => task.status === 'todo' && !task.deletedAt)
    for (const item of open) {
      found.push({ step: { type: 'task', item }, day: item.dueDate ?? day })
    }
    return open.length > 0
  }
  const addMilestones = (milestones: readonly M[]) => {
    for (const item of milestones) {
      // What was in the trash with it stays usable, so its tasks go on.
      if (item.deletedAt) addTasks(item.tasks)
      else if (RESTING.includes(item.status)) continue
      else if (!addTasks(item.tasks, item.dueDate)) {
        found.push({ step: { type: 'milestone', item }, day: item.dueDate })
      }
    }
  }
  for (const plan of work.plans) {
    if (!plan.deletedAt && RESTING.includes(plan.status)) continue
    addMilestones(plan.milestones)
    addTasks(plan.tasks)
  }
  addMilestones(work.milestones)
  addTasks(work.tasks)
  // The sort is stable, so equal days keep the user's order.
  return found
    .sort((a, b) => (a.day ?? '9999').localeCompare(b.day ?? '9999'))
    .map(({ step }) => step)
}
