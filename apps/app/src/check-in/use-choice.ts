import type { DayPlan } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { toggleTop } from '@goalwren/domain'
import { useRef, useState } from 'react'
import { showProblem } from '../problem'

/** The tasks chosen for today. Every change is saved at once. */
export function useChoice(
  { day, checkIn }: DayPlan,
  before: readonly string[],
  onFirst: () => void,
) {
  const data = useData()
  const [chosen, setChosen] = useState(before)
  /** Ahead of the state: a new task is chosen after a wait, when other taps may have come in between. */
  const latest = useRef(before)
  const saved = useRef<readonly string[] | null>(checkIn?.morningAt ? before : null)

  const show = (ids: readonly string[]) => {
    latest.current = ids
    setChosen(ids)
  }
  const save = async (ids: readonly string[]) => {
    show(ids)
    try {
      const { first } = await data.checkIns.saveMorning({ topTaskIds: [...ids] }, day)
      saved.current = ids
      if (first) onFirst()
    } catch (error) {
      if (latest.current === ids) show(saved.current ?? [])
      showProblem(error)
    }
  }

  return {
    chosen,
    /** False when there is no room for another. */
    toggle: (id: string): boolean => {
      const next = toggleTop(latest.current, id)
      if (next) void save(next)
      return next !== null
    },
    /** Choosing nothing is an answer too. */
    finish: () => {
      if (latest.current.length === 0 && !saved.current) void save([])
    },
  }
}
