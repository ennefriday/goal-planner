import type { MilestoneNode, PlanNode, Row } from '@goalwren/data'
import {
  type Day,
  dayOf,
  daysBetween,
  dayWords,
  deadlineWords,
  distanceWords,
  isFinished,
  milestoneState,
  periodWords,
  shortDate,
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

/** One small line under a name. An overdue one also gets an icon. */
export interface Line {
  text: string
  overdue: boolean
}

const line = (overdue: boolean, ...parts: (string | false | null | undefined)[]): Line => ({
  overdue,
  text: parts.filter(Boolean).join(' · '),
})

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

export function milestoneLine(node: MilestoneNode, today: Day): Line {
  const { status, dueDate } = node.milestone
  if (isFinished(node.milestone)) return line(false, MILESTONE_STATUS[status])
  const overdue = dueDate !== null && dueDate < today
  const due = dueDate && deadlineWords(dueDate, today)
  return line(overdue, due && (overdue ? `Overdue, ${due}` : `Due ${due}`), progressWords(node))
}

/** "Friday 8 January, in 2 weeks", or how it ended. For the milestone's own page. */
export function milestoneDetail(node: MilestoneNode, today: Day): Line {
  const { dueDate, completedAt } = node.milestone
  const status = statusOf(node)
  if (status === 'completed' && completedAt) {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    return line(false, `Completed on ${shortDate(dayOf(new Date(completedAt), timeZone), today)}`)
  }
  const overdue = !isFinished(node.milestone) && dueDate !== null && dueDate < today
  const date =
    dueDate &&
    dayWords(dueDate, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: dueDate.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
    })
  return line(
    overdue,
    dueDate && `${overdue ? 'Overdue' : 'Due'} ${date}, ${distanceWords(dueDate, today)}`,
    MILESTONE_STATUS[status],
  )
}

/** On the timeline the date stands beside it already. */
export function timelineLine(node: MilestoneNode, today: Day): Line {
  const { status, dueDate } = node.milestone
  if (isFinished(node.milestone)) return line(false, MILESTONE_STATUS[status])
  const overdue = dueDate !== null && dueDate < today
  const distance = dueDate && distanceWords(dueDate, today)
  return line(overdue, overdue ? `Overdue, ${distance}` : distance, progressWords(node))
}

const isLate = ({ status, endDate }: Plan, today: Day) =>
  (status === 'active' || status === 'draft') && endDate !== null && endDate < today

export function planLine({ plan }: PlanNode, today: Day): Line {
  const status = plan.status !== 'active' && PLAN_STATUS[plan.status]
  if (isFinished(plan)) return line(false, status)
  const overdue = isLate(plan, today)
  const end = plan.endDate && deadlineWords(plan.endDate, today)
  return line(overdue, overdue ? `Overdue, ${end}` : end && `Until ${end}`, status)
}

/** "Active · 1 Dec to 12 Mar 2027 · 11 weeks left" */
export function planDetail(plan: Plan, today: Day): Line {
  const { status, startDate, endDate } = plan
  const overdue = isLate(plan, today)
  const ahead = endDate !== null && endDate > today && status === 'active'
  return line(
    overdue,
    overdue && endDate && `Overdue since ${shortDate(endDate, today)}`,
    PLAN_STATUS[status],
    periodWords(startDate, endDate, today),
    ahead && `${spanWords(daysBetween(today, endDate))} left`,
  )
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

export const PLAN_STATUS: Record<Plan['status'], string> = {
  draft: 'Draft',
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const MILESTONE_STATUS: Record<Milestone['status'], string> = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const statusOf = ({ milestone, progress }: MilestoneNode) =>
  milestoneState(milestone.status, progress)

export const NAMES = { goals: 'goal', plans: 'plan', milestones: 'milestone' } as const
