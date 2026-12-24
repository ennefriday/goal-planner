import { useEffect, useState } from 'react'
import { create } from 'zustand'

export type View = 'tiles' | 'rows'
/** More than this many tiles don't fit a phone screen well. */
const MOST_TILES = 8
const VIEW_KEY = 'goalwren.today.view'
const HELD_KEY = 'goalwren.today.held'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function keep(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage is blocked. The choice still applies until the app closes.
  }
}

type Choices = {
  /** Null until the user chooses. */
  view: View | null
  setView: (view: View) => void
  /** Has the user found press and hold? Then the hint goes away for good. */
  held: boolean
  setHeld: () => void
}

const savedView = read(VIEW_KEY)

/** What this device remembers about Today. */
export const useChoices = create<Choices>((set) => ({
  view: savedView === 'tiles' || savedView === 'rows' ? savedView : null,
  setView: (view) => {
    keep(VIEW_KEY, view)
    set({ view })
  },
  held: read(HELD_KEY) !== null,
  setHeld: () => {
    keep(HELD_KEY, 'yes')
    set({ held: true })
  },
}))

/** Text on this device compared with the usual size. Measured, because phones scale it in different ways. */
function textScale(): number {
  const probe = document.createElement('span')
  probe.textContent = 'x'
  probe.style.cssText =
    'position:absolute;visibility:hidden;font-size:1rem;line-height:1;display:block'
  document.body.append(probe)
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height / 16
}

/** The user's choice, or rows for a long day or large text. */
export function useView(count: number): View {
  const chosen = useChoices((choices) => choices.view)
  const [large, setLarge] = useState(false)
  useEffect(() => {
    const look = () => setLarge(textScale() >= 1.3)
    look()
    addEventListener('resize', look)
    return () => removeEventListener('resize', look)
  }, [])
  return chosen ?? (count > MOST_TILES || large ? 'rows' : 'tiles')
}
