import type { Found, FoundType } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import {
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  Skeleton,
  TextField,
} from '@goalwren/ui/components'
import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Screen } from '../shell/screen'
import { TaskSheet } from '../tasks/task-sheet'
import { Result } from './result'

const GROUPS: [FoundType, string][] = [
  ['goals', 'Goals'],
  ['plans', 'Plans'],
  ['milestones', 'Milestones'],
  ['tasks', 'Tasks'],
  ['habits', 'Habits'],
  ['routines', 'Routines'],
]
/** More of one kind than this is a sign to type more, not to scroll. */
const MOST = 20

/**
 * The words stay with this step of the browser's history, so Back from a result finds them again. They
 * are not kept anywhere else.
 */
export function useWords() {
  const [words, setWords] = useState<string>(() => history.state?.searchText ?? '')
  const keep = (next: string) => {
    setWords(next)
    // Called on the prototype because the router patches replaceState, and it would load the screen again.
    History.prototype.replaceState.call(history, { ...history.state, searchText: next }, '')
  }
  return [words, keep] as const
}

export function SearchScreen() {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  const [words, setWords] = useWords()
  const [tries, setTries] = useState(0)
  const { value: find, error } = useLive((data) => data.search.open(), [tries])
  const [task, setTask] = useState<{ id: string; open: boolean; key: number }>()
  const field = useRef<HTMLInputElement>(null)
  const found = useMemo(() => (words.trim() ? find?.(words) : undefined), [find, words])

  // Ready to type on arrival. Coming back to results, the keyboard stays out of their way.
  useEffect(() => {
    if (!field.current?.value) field.current?.focus({ preventScroll: true })
  }, [])

  const openTask = (id: string) =>
    setTask((last) => ({ id, open: true, key: (last?.key ?? 0) + 1 }))

  return (
    <Screen
      narrow
      title="Search"
      bar={
        <div className="-mx-2.5 flex pb-2">
          <IconButton
            icon={ArrowLeft}
            label="Back"
            onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/goals' }))}
          />
        </div>
      }
    >
      <search>
        <form noValidate onSubmit={(event) => event.preventDefault()}>
          <TextField
            ref={field}
            type="search"
            name="search"
            label="Name or note"
            enterKeyHint="search"
            value={words}
            onChange={(event) => setWords(event.target.value)}
          />
        </form>
      </search>
      <p role="status" className="pt-3 text-label text-muted empty:pt-0">
        {found && countWords(found.length)}
      </p>
      {error ? (
        <ErrorState title="Search couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. It is all still on this device.
        </ErrorState>
      ) : !words.trim() ? (
        <div className="pt-4">
          <EmptyState>Find your goals, plans, milestones, tasks, habits and routines.</EmptyState>
        </div>
      ) : !found ? (
        <Loading>
          <div className="flex flex-col gap-2 pt-3">
            <Skeleton shape="row" />
            <Skeleton shape="row" />
            <Skeleton shape="row" />
          </div>
        </Loading>
      ) : (
        <Groups found={found} onTask={openTask} />
      )}
      {task && (
        <TaskSheet
          key={task.key}
          id={task.id}
          open={task.open}
          onClose={() => setTask({ ...task, open: false })}
        />
      )}
    </Screen>
  )
}

export const countWords = (count: number) =>
  count === 0
    ? 'Nothing found. Try fewer or shorter words.'
    : count === 1
      ? '1 result'
      : `${count} results`

function Groups({ found, onTask }: { found: Found[]; onTask: (id: string) => void }) {
  return GROUPS.map(([type, name]) => {
    const all = found.filter((item) => item.type === type)
    if (all.length === 0) return null
    return (
      <section key={type} aria-labelledby={`found-${type}`} className="pt-6">
        <h2 id={`found-${type}`} className="pb-1 font-bold text-title">
          {name}
        </h2>
        <ul className="divide-y divide-line">
          {all.slice(0, MOST).map((item) => (
            <li key={item.id}>
              <Result found={item} onTask={onTask} />
            </li>
          ))}
        </ul>
        {all.length > MOST && (
          <p className="pt-2 text-label text-muted">
            {MOST} of {all.length} shown. Type more to narrow them down.
          </p>
        )}
      </section>
    )
  })
}
