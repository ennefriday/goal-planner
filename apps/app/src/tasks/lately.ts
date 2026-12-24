import { create } from 'zustand'

/** How long a list waits after the last tick or touch before finished tasks leave it. */
const STAY = 2500

const ids = new Set<string>()
let timer: ReturnType<typeof setTimeout>

/** Goes up when the tasks that were kept in place may leave. */
const useRound = create(() => 0)

/** Tasks ticked a moment ago. Lists read them so that nothing jumps under the finger. */
export const lately: ReadonlySet<string> = ids

/** Starts the wait again, for as long as the list is being used. */
export function stayLonger() {
  if (ids.size === 0) return
  clearTimeout(timer)
  timer = setTimeout(() => {
    ids.clear()
    useRound.setState((round) => round + 1, true)
  }, STAY)
}

export function keepInPlace(id: string) {
  ids.add(id)
  stayLonger()
}

/** Changes when a list should read again, without the tasks it kept. */
export const useLatelyRound = () => useRound()
