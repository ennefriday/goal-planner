import type { CheckInCard, Day } from '@goalwren/domain'
import { toast } from '@goalwren/ui/components'
import { useState } from 'react'
import { remember, remembered } from '../remember'

const KEY = 'goalwren.check-in.put-away'

type Half = CheckInCard['half']

/** What this device keeps out of the way for the day. The morning and the evening each go on their own. */
export function usePutAway(day: Day) {
  // Such as "2026-12-24 morning evening".
  const [kept, setKept] = useState(() => remembered(KEY) ?? '')
  const [keptDay, ...halves] = kept.split(' ')
  const set = (next: string) => {
    remember(KEY, next)
    setKept(next)
  }
  const away = keptDay === day ? (halves as Half[]) : []
  const putAway = (half: Half) => {
    set([day, ...away, half].join(' '))
    toast(half === 'morning' ? 'Put away for this morning' : 'Put away until tomorrow', {
      onUndo: () => set([day, ...away].join(' ')),
    })
  }
  return { away, putAway }
}
