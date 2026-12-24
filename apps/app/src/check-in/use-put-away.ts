import type { Day } from '@goalwren/domain'
import { toast } from '@goalwren/ui/components'
import { useState } from 'react'
import { remember, remembered } from '../remember'

const KEY = 'goalwren.check-in.put-away'

/** Whether this device keeps the check-in out of the way for the day. */
export function usePutAway(day: Day) {
  const [away, setAway] = useState(() => remembered(KEY) === day)
  const set = (next: boolean) => {
    remember(KEY, next ? day : '')
    setAway(next)
  }
  const putAway = () => {
    set(true)
    toast('Put away until tomorrow', { onUndo: () => set(false) })
  }
  return { away, putAway }
}
