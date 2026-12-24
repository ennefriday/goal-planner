/** How plans, milestones and tasks are laid out under a goal, plan or milestone. */

interface Item {
  id: string
  deletedAt: string | null
  status: string
}
interface MilestoneItem extends Item {
  planId: string | null
}
interface TaskItem extends Item {
  milestoneId: string | null
  planId: string | null
}

export interface MilestoneBranch<M, T> {
  milestone: M
  tasks: T[]
}

export interface PlanBranch<P, M, T> {
  plan: P
  milestones: MilestoneBranch<M, T>[]
  /** Tasks directly under the plan. */
  tasks: T[]
}

export interface StepTree<P, M, T> {
  plans: PlanBranch<P, M, T>[]
  milestones: MilestoneBranch<M, T>[]
  tasks: T[]
}

/**
 * Puts everything under the nearest parent that is still there. Tasks of a trashed plan or milestone stay
 * usable, so they move up, just as progress counts them. The order of the rows is kept.
 */
export function stepTree<P extends Item, M extends MilestoneItem, T extends TaskItem>(rows: {
  plans: readonly P[]
  milestones: readonly M[]
  tasks: readonly T[]
}): StepTree<P, M, T> {
  const tree: StepTree<P, M, T> = { plans: [], milestones: [], tasks: [] }
  const plans = new Map<string | null, PlanBranch<P, M, T>>()
  const milestones = new Map<string | null, MilestoneBranch<M, T>>()
  const all = new Map<string | null, M>()
  const trashedPlans = new Set<string | null>()

  for (const plan of rows.plans) {
    if (plan.deletedAt) {
      trashedPlans.add(plan.id)
      continue
    }
    const branch = { plan, milestones: [], tasks: [] }
    plans.set(plan.id, branch)
    tree.plans.push(branch)
  }
  for (const milestone of rows.milestones) {
    all.set(milestone.id, milestone)
    if (milestone.deletedAt || trashedPlans.has(milestone.planId)) continue
    const branch = { milestone, tasks: [] }
    milestones.set(milestone.id, branch)
    const home = plans.get(milestone.planId) ?? tree
    home.milestones.push(branch)
  }
  for (const task of rows.tasks) {
    if (task.deletedAt) continue
    const planId = task.planId ?? all.get(task.milestoneId)?.planId ?? null
    const home = milestones.get(task.milestoneId) ?? plans.get(planId) ?? tree
    home.tasks.push(task)
  }
  return tree
}

const FINISHED = new Set(['done', 'completed', 'cancelled'])
/** Nothing is left to do about it. Lists show it quieter, or hide it. */
export const isFinished = ({ status }: { status: string }): boolean => FINISHED.has(status)

/** How many rows fit comfortably without closing anything. */
const FEW = 12

/**
 * Which plans and milestones start open. A short tree is all open. In a long one, only the first plan and
 * milestone that still need something are.
 */
export function openAtFirst<P extends Item, M extends MilestoneItem, T extends TaskItem>({
  plans,
  milestones,
  tasks,
}: StepTree<P, M, T>): Set<string> {
  const openPlans = plans.filter(({ plan }) => !isFinished(plan))
  const withTasks = (branches: MilestoneBranch<M, T>[]) =>
    branches.filter((b) => !isFinished(b.milestone) && b.tasks.some((task) => !isFinished(task)))

  const all = [...plans.flatMap((plan) => plan.milestones), ...milestones]
  const rows =
    plans.length +
    all.length +
    tasks.length +
    [...plans, ...all].reduce((sum, branch) => sum + branch.tasks.length, 0)

  const shownPlans = rows <= FEW ? openPlans : openPlans.slice(0, 1)
  const inside = withTasks([...shownPlans.flatMap((plan) => plan.milestones), ...milestones])
  const shownMilestones = rows <= FEW ? inside : inside.slice(0, 1)
  return new Set([
    ...shownPlans.map(({ plan }) => plan.id),
    ...shownMilestones.map(({ milestone }) => milestone.id),
  ])
}

/** The new order of `all` when one of the `shown` moves past its neighbour. Hidden ones keep their place. */
export function moveStep(
  all: readonly string[],
  shown: readonly string[],
  id: string,
  by: 1 | -1,
): string[] {
  const from = shown.indexOf(id)
  const other = shown[from + by]
  if (from < 0 || other === undefined) return [...all]
  return all.map((each) => (each === id ? other : each === other ? id : each))
}

/**
 * Work that is going on doesn't say "Not started", even if nobody changed its status. A share of its tasks
 * being done says enough.
 */
export function milestoneState(
  status: 'not_started' | 'in_progress' | 'completed' | 'cancelled',
  progress: number,
): 'not_started' | 'in_progress' | 'completed' | 'cancelled' {
  return status === 'not_started' && progress > 0 ? 'in_progress' : status
}
