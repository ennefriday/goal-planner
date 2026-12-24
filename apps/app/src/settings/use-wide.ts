import { useSyncExternalStore } from 'react'

/** From here on the list of pages stays beside the open one. */
const wide = matchMedia('(min-width: 48rem)')

const watch = (change: () => void) => {
  wide.addEventListener('change', change)
  return () => wide.removeEventListener('change', change)
}

export const useWide = (): boolean => useSyncExternalStore(watch, () => wide.matches)
