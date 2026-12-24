import { useCallback, useEffect, useState } from 'react'
import { showProblem } from './problem'

interface Wish<T> {
  value: T
  saved: boolean
}

/**
 * What taps asked for, by item. Each is shown at once, and until storage has it. `stored` is what storage says
 * now: once that changes after a wish was saved, it speaks for itself again.
 */
export function useWishes<T>(stored: unknown) {
  const [wishes, setWishes] = useState<Record<string, Wish<T>>>({})

  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs for each new answer from storage
  useEffect(() => {
    setWishes((now) => {
      const waiting = Object.entries(now).filter(([, wish]) => !wish.saved)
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
      settle({ value, saved: true })
    } catch (error) {
      settle()
      showProblem(error)
    }
  }, [])

  return { wishes, ask }
}
