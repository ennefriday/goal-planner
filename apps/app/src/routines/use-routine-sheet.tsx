import type { RoutineDetails } from '@goalwren/data'
import { useState } from 'react'
import type { StartName } from './form'
import { RoutineSheet } from './routine-sheet'

type Opened = { open: boolean; key: number; details?: RoutineDetails; start?: StartName }

/** Opens the form, empty, from a starting point or for a routine there is. */
export function useRoutineSheet() {
  const [opened, setOpened] = useState<Opened>({ open: false, key: 0 })
  const show = (what: Pick<Opened, 'details' | 'start'>) =>
    setOpened(({ key }) => ({ ...what, open: true, key: key + 1 }))
  const { key, ...sheet } = opened
  return {
    add: (start?: StartName) => show({ start }),
    edit: (details: RoutineDetails) => show({ details }),
    sheet: (
      <RoutineSheet key={key} {...sheet} onClose={() => setOpened({ ...opened, open: false })} />
    ),
  }
}
