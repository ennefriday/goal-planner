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
        error: (error) => setLatest({ question, value: undefined, error }),
      })
    return () => watching.unsubscribe()
  }, [data, question])

  return latest?.question === question ? latest : LOADING
}

const CHECK_DAY_EVERY = 30_000

/** The user's "today". It moves on by itself when their day ends, or when they travel. */
export function useToday(): Day | undefined {
  const data = useData()
  const [day, setDay] = useState<Day>()

  useEffect(() => {
    const watching = data.watch(data.today).subscribe({ next: setDay })
    const look = () => void data.today().then(setDay)
    const timer = setInterval(look, CHECK_DAY_EVERY)
    document.addEventListener('visibilitychange', look)
    return () => {
      watching.unsubscribe()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [data])

  return day
}

export function useSyncStatus(sync: Sync): SyncStatus {
  return useSyncExternalStore(sync.subscribe, sync.status)
}
