import { useNavigate, useRouterState } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useEffectEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { keptSearch } from '../../search/words'
import { useTaskSheet } from '../../tasks/use-task-sheet'
import { PLACES, takesWholeScreen } from '../nav'
import { COVERED, commandOf, isTyping } from './commands'
import { isMac, openSearch, showKeys, useKeys } from './store'

const loadSearch = () => import('../../search/search-panel')
// The tab bar stays, so a later moment could fall where the connection is already gone.
const prepare = () => Promise.all([loadSearch(), import('../../tasks/task-sheet')])
const SearchPanel = lazy(async () => ({ default: (await loadSearch()).SearchPanel }))
const ShortcutsSheet = lazy(async () => ({
  default: (await import('./shortcuts-sheet')).ShortcutsSheet,
}))
const NewHabit = lazy(async () => ({
  default: (await import('../../habits/habit-sheet')).HabitSheet,
}))

/** Counts the openings, so that each starts afresh, and stays in place while it closes. */
function useOpening(open: boolean): number {
  const [last, setLast] = useState({ open, key: open ? 1 : 0 })
  if (open !== last.open) setLast({ open, key: open ? last.key + 1 : last.key })
  return last.key
}

/** The keyboard, and what it opens over any screen: the search, a new task and the list of keys. */
export function Keys() {
  const navigate = useNavigate()
  const path = useRouterState({ select: ({ location }) => location.pathname })
  const search = useKeys((keys) => keys.search)
  const list = useKeys((keys) => keys.list)
  const searches = useOpening(search)
  const lists = useOpening(list)
  const task = useTaskSheet()
  const [habit, setHabit] = useState({ open: false, key: 0 })

  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing || path === '/welcome') return
    const command = commandOf(event, isMac(), PLACES.length)
    if (!command) return
    const covered = document.querySelector(COVERED)
    if (command.does === 'search') {
      // Never the browser's own search, also when nothing opens.
      event.preventDefault()
      // A sheet may hold something half written, which going elsewhere would lose. The list of keys holds nothing.
      if (!event.repeat && (!covered || list)) openSearch()
      return
    }
    // The search was asked for, and its field isn't there yet: what is typed was meant for it.
    if (useKeys.getState().search) return
    // A screen with no menu has its own way out, and a stray key must not be one.
    if (!useKeys.getState().on || covered || takesWholeScreen(path) || isTyping(event.target))
      return
    event.preventDefault()
    if (event.repeat) return
    if (command.does === 'list') showKeys()
    else if (command.does === 'task') task.add()
    else {
      const to = command.does === 'today' ? '/' : PLACES[command.at]?.to
      if (to) void navigate({ to })
    }
  })

  /** Back from something that was found: the browser lands on the search's own step, and it opens again. */
  const back = useEffectEvent(() => {
    // At once, before the step is taken for a sheet that has closed.
    if (!search && keptSearch() !== undefined) flushSync(openSearch)
  })

  useEffect(() => {
    const down = (event: KeyboardEvent) => press(event)
    const popped = () => back()
    addEventListener('keydown', down)
    addEventListener('popstate', popped)
    // Also after a reload with the search open.
    if (keptSearch() !== undefined) openSearch()
    // After the first screen. If this fails, opening tries again.
    prepare().catch(() => {})
    return () => {
      removeEventListener('keydown', down)
      removeEventListener('popstate', popped)
      useKeys.setState({ search: false, list: false })
    }
  }, [])

  return (
    <>
      <Suspense>
        {searches > 0 && (
          <SearchPanel
            key={searches}
            open={search}
            onClose={() => useKeys.setState({ search: false })}
            onAddTask={task.add}
            onAddHabit={() => setHabit(({ key }) => ({ open: true, key: key + 1 }))}
          />
        )}
      </Suspense>
      <Suspense>
        {lists > 0 && (
          <ShortcutsSheet
            key={lists}
            open={list}
            onClose={() => useKeys.setState({ list: false })}
          />
        )}
      </Suspense>
      {task.sheet}
      {habit.key > 0 && (
        <Suspense>
          <NewHabit
            key={habit.key}
            open={habit.open}
            onClose={() => setHabit((now) => ({ ...now, open: false }))}
          />
        </Suspense>
      )}
    </>
  )
}
