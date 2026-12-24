import { wholePercent } from './percent'

interface Removable {
  deletedAt?: string | null
}

export interface TaskStep extends Removable {
  status: 'todo' | 'done' | 'cancelled'
}

export interface MilestoneStep extends Removable {
  status: 'not_started' | 'in_progress' | 'completed' | 'cancelled'
  /** From 0 to 100. Used only while the milestone has no tasks. */
  manualProgress: number | null
  tasks: readonly TaskStep[]
}

export interface PlanStep extends Removable {
  status: 'draft' | 'active' | 'on_hold' | 'completed' | 'cancelled'
  milestones: readonly MilestoneStep[]
  /** Tasks directly under the plan, not those in its milestones. */
  tasks: readonly TaskStep[]
}

/** Everything directly under a goal. */
export interface Steps {
  plans: readonly PlanStep[]
  milestones: readonly MilestoneStep[]
  tasks: readonly TaskStep[]
}

export type GoalMeasure =
  | ({ mode: 'steps' } & Steps)
  /** `current` is the latest update, or null before the first one. */
  | { mode: 'number'; start: number | null; target: number | null; current: number | null }
  | { mode: 'manual'; percent: number | null }

/** A whole percentage, or null for "No steps yet". */
export function goalProgress(goal: GoalMeasure): number | null {
  if (goal.mode === 'steps') return stepsProgress(goal)
  if (goal.mode === 'manual') return wholePercent((goal.percent ?? 0) / 100)
  if (goal.target === null) return null
  const start = goal.start ?? 0
  const current = goal.current ?? start
  if (goal.target === start) return current === start ? 100 : 0
  return wholePercent((current - start) / (goal.target - start))
}

export function planProgress(plan: PlanStep): number | null {
  return stepsProgress({ plans: [], milestones: plan.milestones, tasks: plan.tasks })
}

export function milestoneProgress(milestone: MilestoneStep): number {
  return wholePercent(milestoneShare(milestone))
}

interface Count {
  done: number
  total: number
}

/** What `goalProgress` counts: the milestones, and the tasks outside them. */
export function partsOf(steps: Steps): { milestones: Count; tasks: Count } {
  const { milestones, looseTasks } = gather(steps)
  const tasks = looseTasks.filter(counts)
  return {
    milestones: {
      done: milestones.filter((milestone) => milestoneShare(milestone) === 1).length,
      total: milestones.length,
    },
    tasks: { done: tasks.filter((task) => task.status === 'done').length, total: tasks.length },
  }
}

/** Each milestone counts equally, and all loose tasks together count as one more. */
function stepsProgress(steps: Steps): number | null {
  const { milestones, looseTasks } = gather(steps)
  const shares = milestones.map(milestoneShare)
  const loose = tasksShare(looseTasks)
  if (loose !== null) shares.push(loose)
  if (shares.length === 0) return null
  return wholePercent(shares.reduce((sum, share) => sum + share, 0) / shares.length)
}

/**
 * Brings the contents of plans up to the goal. A cancelled plan or milestone takes its
 * contents with it. A trashed one doesn't: its tasks stay usable, so they already count as loose,
 * as they will when it is gone.
 */
function gather(steps: Steps): { milestones: MilestoneStep[]; looseTasks: TaskStep[] } {
  const milestones: MilestoneStep[] = []
  const looseTasks = [...steps.tasks]
  const add = (milestone: MilestoneStep, trashed: boolean) => {
    if (trashed || milestone.deletedAt) looseTasks.push(...milestone.tasks)
    else if (counts(milestone)) milestones.push(milestone)
  }
  for (const milestone of steps.milestones) add(milestone, false)
  for (const plan of steps.plans) {
    const trashed = Boolean(plan.deletedAt)
    if (!trashed && !counts(plan)) continue
    looseTasks.push(...plan.tasks)
    for (const milestone of plan.milestones) add(milestone, trashed)
  }
  return { milestones, looseTasks }
}

function milestoneShare(milestone: MilestoneStep): number {
  if (milestone.status === 'completed') return 1
  const share = tasksShare(milestone.tasks)
  if (share !== null) return share
  return Math.min(100, Math.max(0, milestone.manualProgress ?? 0)) / 100
}

function tasksShare(tasks: readonly TaskStep[]): number | null {
  const counted = tasks.filter(counts)
  if (counted.length === 0) return null
  return counted.filter((task) => task.status === 'done').length / counted.length
}

function counts(item: Removable & { status: string }): boolean {
  return item.status !== 'cancelled' && !item.deletedAt
}
