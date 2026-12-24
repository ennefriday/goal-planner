import type { GoalSummary } from './goals'

export type GoalFilter = 'all' | GoalSummary['goal']['status'] | 'archived'
export type GoalSort = 'own' | 'deadline' | 'progress' | 'newest'

export interface GoalChoice {
  status: GoalFilter
  /** The id of a life area, or null for all of them. */
  areaId: string | null
  sort: GoalSort
}

const isOver = ({ goal }: GoalSummary) => goal.status === 'completed' || goal.status === 'cancelled'

const ORDER: Record<GoalSort, (a: GoalSummary, b: GoalSummary) => number> = {
  own: () => 0,
  // A finished goal has no deadline to watch any more.
  deadline: (a, b) =>
    Number(isOver(a)) - Number(isOver(b)) ||
    (a.goal.targetDate ?? '9999').localeCompare(b.goal.targetDate ?? '9999'),
  progress: (a, b) => (b.progress ?? -1) - (a.progress ?? -1),
  newest: (a, b) => b.goal.createdAt.localeCompare(a.goal.createdAt),
}

/** The goals a choice leaves, in the order it asks for. Give them in the user's own order, archived ones too. */
export function arrangeGoals(goals: readonly GoalSummary[], choice: GoalChoice): GoalSummary[] {
  return goals
    .filter(({ goal, area }) => {
      if (Boolean(goal.archivedAt) !== (choice.status === 'archived')) return false
      if (choice.areaId !== null && area?.id !== choice.areaId) return false
      return ['all', 'archived', goal.status].includes(choice.status)
    })
    .sort(ORDER[choice.sort])
}
