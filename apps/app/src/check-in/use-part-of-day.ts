import { type Day, type PartOfDay, partOfDay } from '@goalwren/domain'
import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { afterPress } from '../after-press'

const LOOK_EVERY = 30_000

function subscribe(listener: () => void) {
  // The card moves everything below it, so never in the middle of a tap.
  const look = () => afterPress(listener)
  const timer = setInterval(look, LOOK_EVERY)
  document.addEventListener('visibilitychange', look)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', look)
  }
}

/** The day whose evening began early, because its check-in was opened from a notification. */
const useStarted = create(() => ({ day: '' }))
export const startEvening = (day: Day) => useStarted.setState({ day })

/** Morning, midday or evening of the user's own day, by this device's clock. */
export function usePartOfDay(day: Day): PartOfDay {
  const isStarted = useStarted((started) => started.day === day)
  const part = useSyncExternalStore(subscribe, () =>
    partOfDay(day, new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone),
  )
  return isStarted ? 'evening' : part
}
