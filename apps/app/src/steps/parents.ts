import type { Row } from '@goalwren/data'
import type { Parent } from '../links/belongs-to'

export const parentOfPlan = ({ goalId }: Row<'plans'>) =>
  goalId ? { type: 'goals' as const, id: goalId } : null

export const parentOfMilestone = ({ planId, goalId }: Row<'milestones'>) => {
  if (planId) return { type: 'plans' as const, id: planId }
  return goalId ? { type: 'goals' as const, id: goalId } : null
}

/** What a plan can be under. */
export const toGoal = (parent: Parent) =>
  parent?.type === 'goals' ? { type: parent.type, id: parent.id } : null

/** What a milestone can be under. */
export const toGoalOrPlan = (parent: Parent) =>
  parent?.type === 'goals' || parent?.type === 'plans' ? { type: parent.type, id: parent.id } : null
