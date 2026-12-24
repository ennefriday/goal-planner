import type { RoutineDetails, RoutineStep } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { type Day, nextOpen } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { useState } from 'react'
import { useWishes } from '../wishes'

type Answer = Pick<RoutineStep, 'state' | 'elsewhere' | 'amount'>

/**
 * Where a run is, and what each button does. Going back only looks: an answer changes when another one is given,
 * so no habit is ticked or unticked by leafing through.
 */
export function useRun(details: RoutineDetails, day: Day) {
  const { routines } = useData()
  const { wishes, ask } = useWishes<Answer>(details)
  const steps = details.steps.map((step) => ({ ...step, ...wishes[step.id]?.value }))
  const idAt = (index: number | null) => (index === null ? null : (steps[index]?.id ?? null))

  /** The step on the screen. Null is the end. */
  const [at, setAt] = useState(() => idAt(nextOpen(steps)))
  /** The steps seen before it since the screen opened, for the way back. */
  const [trail, setTrail] = useState<string[]>([])

  // A step can go while it is on the screen, when it is changed on another device.
  const found = steps.findIndex(({ id }) => id === at)
  const index = at === null ? null : found < 0 ? nextOpen(steps) : found
  const step = index === null ? undefined : steps[index]
  const before = trail.at(-1) ?? idAt((index ?? steps.length) - 1)

  const goOn = (now = steps) => {
    if (index === null || !step) return
    setTrail([...trail, step.id])
    setAt(idAt(nextOpen(now, index)))
  }

  return {
    steps,
    step,
    index,
    trail,
    goOn,
    /** Undefined when there is nothing before this step. */
    back: before
      ? () => {
          setTrail(trail.slice(0, -1))
          setAt(before)
        }
      : undefined,
    /** Shows the next step at once. If the answer can't be saved, this one comes back. */
    answer: (state: RoutineStep['state'], amount?: number) => {
      if (index === null || !step) return
      const counted = step.amount && {
        ...step.amount,
        now: amount ?? (state === 'done' ? step.amount.target : step.amount.now),
      }
      const given: Answer = { state, elsewhere: false, amount: counted }
      if (state === 'done') tapFeedback()
      void ask(step.id, given, async () => {
        try {
          await routines.markStep(details.routine.id, step.id, state, { day, amount })
        } catch (error) {
          setTrail([])
          setAt(step.id)
          throw error
        }
      })
      if (state !== 'open') goOn(steps.with(index, { ...step, ...given }))
    },
  }
}
