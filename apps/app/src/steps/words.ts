import type { MilestoneNode, PlanNode, Row } from '@goalwren/data'
import {
  type Day,
  dayOf,
  daysBetween,
  deadlineWords,
  distanceWords,
  isFinished,
  longDate,
  milestoneState,
  periodWords,
  spanWords,
} from '@goalwren/domain'

type Plan = Row<'plans'>
type Milestone = Row<'milestones'>

/** "1 task", "3 tasks" */
export const plural = (count: number, thing: string) => `${count} ${thing}${count === 1 ? '' : 's'}`

/** "3 tasks and 1 habit". Leaves out what there is none of. */
export function listWords(counts: readonly (readonly [number, string])[]): string {
  const parts = counts.filter(([count]) => count > 0).map(([count, thing]) => plural(count, thing))
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

/** One small line under a name. */
export interface Line {
  /** What is overdue. It comes first, and stands out. */
  overdue?: string
  text: string
}

type Words = string | false | null | undefined
const line = (...parts: Words[]): Line => ({ text: parts.filter(Boolean).join(' · ') })

/** Cancelled tasks don't count, so they aren't counted here either. */
export function taskCount(tasks: MilestoneNode['tasks']) {
  const counted = tasks.filter(({ task }) => task.status !== 'cancelled')
  return {
    done: counted.filter(({ task }) => task.status === 'done').length,
    total: counted.length,
  }
}

/** "3 of 5 tasks", "All 5 tasks done", "40%", or nothing before the start. */
export function progressWords({ progress, tasks }: MilestoneNode): string {
  const { done, total } = taskCount(tasks)
  if (total === 0) return progress > 0 ? `${progress}%` : ''
  if (done < total) return `${done} of ${plural(total, 'task')}`
  return total === 1 ? '1 task done' : `All ${total} tasks done`
}

const isLate = (item: { status: string }, due: Day | null, today: Day): due is Day =>
  due !== null && due < today && !isFinished(item) && item.status !== 'on_hold'

export function milestoneLine(node: MilestoneNode, today: Day): Line {
  const { milestone } = node
  const { status, dueDate } = milestone
  if (isFinished(milestone)) return line(MILESTONE_STATUS[status])
  const due = dueDate && deadlineWords(dueDate, today)
  if (isLate(milestone, dueDate, today)) {
    return { ...line(progressWords(node)), overdue: `Overdue, ${due}` }
  }
  return line(due && `Due ${due}`, progressWords(node))
}

/** "Due Friday 8 January, in 2 weeks", or how it ended. For the milestone's own page. */
export function milestoneDetail(node: MilestoneNode, today: Day): Line {
  const { dueDate, completedAt } = node.milestone
  const status = statusOf(node)
  if (status === 'completed' && completedAt) {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    return line(`Completed on ${longDate(dayOf(new Date(completedAt), timeZone), today)}`)
  }
  const date = dueDate && `${longDate(dueDate, today)}, ${distanceWords(dueDate, today)}`
  if (isLate(node.milestone, dueDate, today)) {
    return { ...line(MILESTONE_STATUS[status]), overdue: `Overdue, ${date}` }
  }
  return line(date && `Due ${date}`, MILESTONE_STATUS[status])
}

/** On the timeline the date stands beside it already. */
export function timelineLine(node: MilestoneNode, today: Day): Line {
  const { milestone } = node
  const { status, dueDate } = milestone
  if (isFinished(milestone)) return line(MILESTONE_STATUS[status])
  const distance = dueDate && distanceWords(dueDate, today)
  if (isLate(milestone, dueDate, today)) {
    return { ...line(progressWords(node)), overdue: `Overdue, ${distance}` }
  }
  return line(distance && capital(distance), progressWords(node))
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1)

export function planLine({ plan }: PlanNode, today: Day): Line {
  const status = plan.status !== 'active' && PLAN_STATUS[plan.status]
  if (isFinished(plan)) return line(status)
  const end = plan.endDate && deadlineWords(plan.endDate, today)
  if (isLate(plan, plan.endDate, today)) return { ...line(status), overdue: `Overdue, ${end}` }
  return line(status, end && `Until ${end}`)
}

/** "Active · 1 Dec to 12 Mar · 11 weeks left" */
export function planDetail(plan: Plan, today: Day): Line {
  const { status, startDate, endDate } = plan
  const late = isLate(plan, endDate, today)
  const left = endDate !== null && status === 'active' && daysBetween(today, endDate)
  const rest = line(
    PLAN_STATUS[status],
    periodWords(startDate, endDate, today),
    left !== false && left > 0 && `${spanWords(left)} left`,
    left === 0 && 'Ends today',
  )
  return late ? { ...rest, overdue: `Overdue, ended ${distanceWords(endDate, today)}` } : rest
}

/** "2 of 5 milestones done", or the tasks when there are no milestones. */
export function planCount({ milestones, tasks }: Pick<PlanNode, 'milestones' | 'tasks'>): string {
  const counted = milestones.filter(({ milestone }) => milestone.status !== 'cancelled')
  if (counted.length > 0) {
    const done = counted.filter(({ progress }) => progress === 100).length
    return `${done} of ${plural(counted.length, 'milestone')} done`
  }
  const { done, total } = taskCount(tasks)
  return total > 0 ? `${done} of ${plural(total, 'task')} done` : ''
}

/** The spaces keep the words on one line. */
export const PLAN_STATUS: Record<Plan['status'], string> = {
  draft: 'Draft',
  active: 'Active',
  on_hold: 'On\u00a0hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const MILESTONE_STATUS: Record<Milestone['status'], string> = {
  not_started: 'Not\u00a0started',
  in_progress: 'In\u00a0progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const statusOf = ({ milestone, progress }: MilestoneNode) =>
  milestoneState(milestone.status, progress)

export const NAMES = { goals: 'goal', plans: 'plan', milestones: 'milestone' } as const
