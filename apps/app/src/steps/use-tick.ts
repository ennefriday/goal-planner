import type { Row } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { tapFeedback } from '@goalwren/platform/haptics'
import { useState } from 'react'
import { showProblem } from '../problem'
import { useStatus } from './change'
import { COMPLETE_MILESTONE } from './status'

/** A milestone's tick. It shows at once, and storage follows. */
export function useTick(milestone: Row<'milestones'>, openTasks: number) {
  const { milestones } = useData()
  const { setMilestone } = useStatus()
  const saved = milestone.status === 'completed'
  const [wish, setWish] = useState<boolean>()
  // Storage has caught up, so it speaks for itself again.
  if (wish === saved) setWish(undefined)

  const tick = async (done: boolean) => {
    setWish(done)
    // Ticking again takes it back, so only open tasks need a word.
    if (done && openTasks > 0) await setMilestone(milestone, COMPLETE_MILESTONE, openTasks)
    else {
      if (done) tapFeedback()
      await milestones
        .setStatus(milestone.id, done ? 'completed' : 'not_started')
        .catch((error) => {
          setWish(undefined)
          showProblem(error)
        })
    }
  }
  return { done: wish ?? saved, tick }
}
