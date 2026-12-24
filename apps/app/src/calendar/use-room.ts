import { useSyncExternalStore } from 'react'

/** From here on the chosen day fits beside the month, and a week as seven columns. */
const room = matchMedia('(min-width: 64rem)')

const watch = (change: () => void) => {
  room.addEventListener('change', change)
  return () => room.removeEventListener('change', change)
}

export const useRoom = (): boolean => useSyncExternalStore(watch, () => room.matches)
