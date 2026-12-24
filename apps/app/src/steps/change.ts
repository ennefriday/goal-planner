import type { Row } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { tapFeedback } from '@goalwren/platform/haptics'
import { toast } from '@goalwren/ui/components'
import { showProblem } from '../problem'
import { COMPLETE_MILESTONE, type StatusChange } from './status'
import { plural } from './words'

/** Saves a change, then says so with a way back. */
export async function change(
  work: () => Promise<void>,
  done: string,
  undo: () => Promise<void>,
): Promise<void> {
  try {
    await work()
    toast(done, { onUndo: () => void undo().catch(showProblem) })
  } catch (error) {
    showProblem(error)
  }
}

/** Changes the status of a plan or milestone, with Undo. */
export function useStatus() {
  const { plans, milestones } = useData()
  const setMilestone = (
    { id, status }: Row<'milestones'>,
    { to, done }: StatusChange<Row<'milestones'>['status']>,
    openTasks = 0,
  ) => {
    if (to === 'completed') tapFeedback()
    const left = openTasks === 1 ? '1 task is' : `${plural(openTasks, 'task')} are`
    return change(
      () => milestones.setStatus(id, to),
      to === 'completed' && openTasks > 0 ? `${done}. ${left} still open.` : done,
      () => milestones.setStatus(id, status),
    )
  }
  return {
    setPlan: ({ id, status }: Row<'plans'>, { to, done }: StatusChange<Row<'plans'>['status']>) =>
      change(
        () => plans.setStatus(id, to),
        done,
        () => plans.setStatus(id, status),
      ),
    setMilestone,
    /** The tick beside a milestone. Ticking again takes it back, so only open tasks need a word. */
    tickMilestone: (milestone: Row<'milestones'>, openTasks: number) => {
      if (milestone.status === 'completed') {
        return milestones.setStatus(milestone.id, 'not_started').catch(showProblem)
      }
      if (openTasks > 0) return setMilestone(milestone, COMPLETE_MILESTONE, openTasks)
      tapFeedback()
      return milestones.setStatus(milestone.id, 'completed').catch(showProblem)
    },
  }
}
