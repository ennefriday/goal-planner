import type { Day } from '@goalwren/domain'
import type { Area } from '@goalwren/ui/areas'
import { createContext, useContext } from 'react'
import type { Parent } from '../links/belongs-to'

/** What every line in a list of steps needs to know. */
export interface StepList {
  today: Day
  area: Area
  /** Showing up and down buttons in place of the rest. */
  ordering: boolean
  isOpen: (id: string) => boolean
  setOpen: (id: string, open: boolean) => void
  /** False for what was finished before, while "Show done" is off. */
  isShown: (item: { id: string; status: string }) => boolean
  onOpenTask: (id: string) => void
  onAdd: (what: 'milestone' | 'plan', parent: NonNullable<Parent>) => void
}

export const StepListContext = createContext<StepList | null>(null)

export function useStepList(): StepList {
  const list = useContext(StepListContext)
  if (!list) throw new Error('useStepList needs a list of steps above it')
  return list
}
