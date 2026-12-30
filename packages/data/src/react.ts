/** The hooks screens use. Everything else in this package works without React. */
import type { Day } from '@goalwren/domain'
import {
  createContext,
  type DependencyList,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import type { Data } from './open'
import type { Sync, SyncStatus } from './sync/engine'

const DataContext = createContext<Data | null>(null)
export const DataProvider = DataContext.Provider

export function useData(): Data {
  const data = useContext(DataContext)
  if (!data) throw new Error('useData needs a DataProvider above it')
  return data
}

export interface Live<T> {
  /** Undefined while loading, and after an error. */
  value: T | undefined
  error: unknown
}

const LOADING = { value: undefined, error: undefined }

/** The result of a read, kept up to date. `deps` are the values that `read` uses, as in `useEffect`. */
export function useLive<T>(read: (data: Data) => Promise<T>, deps: DependencyList): Live<T> {
  const data = useData()
  // Stands for one set of `deps`, so the answer to an earlier question is never shown for this one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the caller names what `read` depends on
  const question = useMemo(() => ({ read }), [data, ...deps])
  const [latest, setLatest] = useState<{ question: object } & Live<T>>()

  useEffect(() => {
    const watching = data
      .watch(() => question.read(data))
      .subscribe({
        next: (value) => setLatest({ question, value, error: undefined }),
        error: (error) => {
          setLatest({ question, value: undefined, error })
          // The screen says so in its own words. For everything else it is an error that nobody caught.
          reportError(error)
        },
      })
    return () => watching.unsubscribe()
  }, [data, question])

  return latest?.question === question ? latest : LOADING
}

const CHECK_DAY_EVERY = 30_000

interface DayClock {
  subscribe: (listener: () => void) => () => void
  now: () => Day | undefined
}
const clocks = new WeakMap<Data, DayClock>()

/** One for all of the screen, so that every row of a long list can ask for today. */
function clockOf(data: Data): DayClock {
  const known = clocks.get(data)
  if (known) return known
  const listeners = new Set<() => void>()
  let day: Day | undefined
  let stop = () => {}
  const set = (next: Day) => {
    if (next === day) return
    day = next
    for (const listener of listeners) listener()
  }
  const start = () => {
    const watching = data.watch(data.today).subscribe({ next: set })
    const look = () => void data.today().then(set)
    const timer = setInterval(look, CHECK_DAY_EVERY)
    document.addEventListener('visibilitychange', look)
    return () => {
      watching.unsubscribe()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }
  const clock: DayClock = {
    now: () => day,
    subscribe: (listener) => {
      if (listeners.size === 0) stop = start()
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) stop()
      }
    },
  }
  clocks.set(data, clock)
  return clock
}

/** The user's "today". It moves on by itself when their day ends, or when they travel. */
export function useToday(): Day | undefined {
  const { subscribe, now } = clockOf(useData())
  return useSyncExternalStore(subscribe, now)
}

export function useSyncStatus(sync: Sync): SyncStatus {
  return useSyncExternalStore(sync.subscribe, sync.status)
}
