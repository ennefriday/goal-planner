import { useCallback, useEffect, useRef, useState } from 'react'
import { showProblem } from './problem'

interface Wish<T> {
  value: T
  saved: boolean
}

/** An answer from storage that was on its way while a wish was being saved has arrived by then. */
const ON_ITS_WAY = 300

/**
 * What taps asked for, by item. Each is shown at once, and until storage has it. `stored` is what storage says
 * now: once that changes after a wish was saved, it speaks for itself again.
 */
export function useWishes<T>(stored: unknown) {
  const [wishes, setWishes] = useState<Record<string, Wish<T>>>({})
  /** Saved a moment ago. The next answer may still be from before that, and would flip the item back. */
  const fresh = useRef(new Set<Wish<T>>())

  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs for each new answer from storage
  useEffect(() => {
    const kept = fresh.current
    fresh.current = new Set()
    setWishes((now) => {
      const waiting = Object.entries(now).filter(([, wish]) => !wish.saved || kept.has(wish))
      return waiting.length === Object.keys(now).length ? now : Object.fromEntries(waiting)
    })
  }, [stored])

  const ask = useCallback(async (id: string, value: T, save: () => Promise<void>) => {
    const wish: Wish<T> = { value, saved: false }
    const settle = (next?: Wish<T>) =>
      setWishes((now) => {
        // A later tap has its own wish by now.
        if (now[id] !== wish) return now
        const { [id]: _, ...others } = now
        return next ? { ...others, [id]: next } : others
      })
    setWishes((now) => ({ ...now, [id]: wish }))
    try {
      await save()
      const saved = { value, saved: true }
      fresh.current.add(saved)
      setTimeout(() => fresh.current.delete(saved), ON_ITS_WAY)
      settle(saved)
    } catch (error) {
      settle()
      showProblem(error)
    }
  }, [])

  return { wishes, ask }
}
