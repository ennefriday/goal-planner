import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { remember, remembered } from '../../remember'

const OFF = 'goalwren.keys'

type Keys = {
  /** The search is open. */
  search: boolean
  /** The list of shortcuts is open. */
  list: boolean
  /** Single keys work. They can be switched off on each device, as when speech input presses them by accident. */
  on: boolean
}

export const useKeys = create<Keys>(() => ({
  search: false,
  list: false,
  on: remembered(OFF) !== 'off',
}))

export const openSearch = () => useKeys.setState({ search: true, list: false })
export const showKeys = () => useKeys.setState({ list: true })

export function switchKeys(on: boolean) {
  remember(OFF, on ? 'on' : 'off')
  useKeys.setState({ on })
}

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform)
/** How the search key is written here. */
export const searchKey = () => (isMac() ? '⌘ K' : 'Ctrl+K')

const POINTER = '(hover: hover) and (pointer: fine)'
const watch = (changed: () => void) => {
  const query = matchMedia(POINTER)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/** A mouse or a touchpad: the only devices on which keys are spoken of. */
export const useComputer = () => useSyncExternalStore(watch, () => matchMedia(POINTER).matches)

/** Whether a button may name its key. */
export function useKeyHints(): boolean {
  const computer = useComputer()
  const on = useKeys((keys) => keys.on)
  return computer && on
}
