import type { Row } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { tapFeedback } from '@goalwren/platform/haptics'
import { toast } from '@goalwren/ui/components'
import { showProblem } from '../problem'
import type { StatusChange } from './status'
import { plural } from './words'

type Work = () => Promise<void>

/** Saves a change, then says so with a way back. */
export async function change(work: Work, done: string, undo: Work): Promise<void> {
  try {
    await work()
    toast(done, { onUndo: () => void undo().catch(showProblem) })
  } catch (error) {
    showProblem(error)
  }
}

type Plan = Row<'plans'>
type Milestone = Row<'milestones'>

/** Changes the status of a plan or milestone, with Undo. */
export function useStatus() {
  const { plans, milestones } = useData()
  return {
    setPlan: ({ id, status }: Plan, { to, done }: StatusChange<Plan['status']>) =>
      change(
        () => plans.setStatus(id, to),
        done,
        () => plans.setStatus(id, status),
      ),
    setMilestone: (
      { id, status }: Milestone,
      { to, done }: StatusChange<Milestone['status']>,
      openTasks = 0,
    ) => {
      if (to === 'completed') tapFeedback()
      const left = `${plural(openTasks, 'task')} ${openTasks === 1 ? 'is' : 'are'} still open.`
      return change(
        () => milestones.setStatus(id, to),
        to === 'completed' && openTasks > 0 ? `${done}. ${left}` : done,
        () => milestones.setStatus(id, status),
      )
    },
  }
}
