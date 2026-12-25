import {
  beginsWords,
  type Data,
  type Find,
  type Found,
  type FoundType,
  foundKey,
} from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { cx, ErrorState, IconButton, Loading, Panel, Skeleton } from '@goalwren/ui/components'
import {
  ArrowLeft,
  Keyboard,
  type LucideIcon,
  NotebookPen,
  Plus,
  Repeat,
  Search,
} from 'lucide-react'
import { type KeyboardEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Key } from '../shell/keys/key-cap'
import { showKeys, useComputer } from '../shell/keys/store'
import { TaskSheet } from '../tasks/task-sheet'
import { lately, opened } from './lately'
import { type Choice, Option, optionId } from './option'
import { APP_PLACES, type AppPlace } from './places'
import { BADGE, pageOf, Words } from './result'
import { countWords, forgetSearch, keepSearch, keptSearch } from './words'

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

/** Of each account, what the last opening read. It answers at once, while this one reads again. */
const lastRead = new WeakMap<Data, Find>()

type Group = { name: string; choices: Choice[]; more?: number }

type SearchPanelProps = {
  open: boolean
  onClose: () => void
  onAddTask: () => void
  onAddHabit: () => void
}

/** The one search, over whatever screen is there: what the user has, the app's screens, and three things to add. */
export function SearchPanel({ open, onClose, onAddTask, onAddHabit }: SearchPanelProps) {
  const [words, setWords] = useState(() => keptSearch() ?? '')
  const [tries, setTries] = useState(0)
  const [chosen, setChosen] = useState<string>()
  /** Enter was pressed, and the list doesn't show what was typed yet. */
  const [entered, setEntered] = useState(false)
  const [recent] = useState(lately)
  const [task, setTask] = useState<{ id: string; open: boolean; key: number }>()
  const computer = useComputer()
  const field = useRef<HTMLInputElement>(null)
  const data = useData()
  const { value, error } = useLive((data) => data.search.open(), [tries])
  if (value) lastRead.set(data, value)
  const find = value ?? lastRead.get(data)
  // Typing stays quick with thousands of things: the list may be a moment behind the words.
  const wanted = useDeferredValue(words).trim()
  const found = useMemo(() => (wanted ? find?.(wanted) : undefined), [find, wanted])

  const keep = (next: string) => {
    setWords(next)
    setChosen(undefined)
    setEntered(false)
    keepSearch(next)
  }
  /** Leaves for a screen. Back comes back to where the search was opened, not to the search. */
  const leave = () => {
    forgetSearch()
    onClose()
  }

  const action = (key: string, label: string, Icon: LucideIcon, run: () => void): Choice => ({
    key: `action:${key}`,
    content: <Line label={label} Icon={Icon} strong />,
    run: () => {
      leave()
      run()
    },
  })
  const actions: (Choice & { words: string })[] = [
    { ...action('task', 'Add a task', Plus, onAddTask), words: 'Add a new task' },
    { ...action('habit', 'Add a habit', Repeat, onAddHabit), words: 'Add a new habit' },
    {
      ...action('entry', 'New entry', NotebookPen, () => {}),
      to: '/journal/new',
      replace: true,
      words: 'Add a new journal entry',
    },
  ]
  const keys = {
    ...action('keys', 'Keyboard shortcuts', Keyboard, showKeys),
    words: 'Keyboard shortcuts',
  }

  const place = ({ to, label, Icon, inside }: AppPlace): Choice => ({
    key: `place:${to}`,
    content: <Line label={label} Icon={Icon} inside={inside} />,
    to,
    replace: true,
    run: () => {
      opened(`place:${to}`)
      leave()
    },
  })

  const thing = (item: Found): Choice => {
    const key = foundKey(item)
    const to = pageOf(item)
    return {
      key,
      content: <Words found={item} />,
      to: to ?? undefined,
      run: () => {
        opened(key)
        keepSearch(words)
        // Back from its screen finds the search again, with these words.
        if (to) return onClose()
        setTask((last) => ({ id: item.id, open: true, key: (last?.key ?? 0) + 1 }))
      },
    }
  }

  const groups: Group[] = []
  if (!wanted) {
    groups.push({ name: 'Actions', choices: actions })
    const before = recent.flatMap((key) => {
      const screen = APP_PLACES.find(({ to }) => key === `place:${to}`)
      return screen ? place(screen) : (find?.byKeys([key]).map(thing) ?? [])
    })
    groups.push({ name: 'Opened last', choices: before })
  } else {
    const can = computer ? [...actions, keys] : actions
    groups.push({ name: 'Actions', choices: can.filter((c) => beginsWords(c.words, wanted)) })
    const screens = APP_PLACES.filter(({ label, also = '' }) =>
      beginsWords(`${label} ${also}`, wanted),
    )
    groups.push({ name: 'Go to', choices: screens.map(place) })
    for (const [type, name] of GROUPS) {
      const all = found?.filter((item) => item.type === type) ?? []
      groups.push({ name, choices: all.slice(0, MOST).map(thing), more: all.length })
    }
  }
  const shown = groups.filter(({ choices }) => choices.length > 0)
  const all = shown.flatMap(({ choices }) => choices)
  const current = all.find(({ key }) => key === chosen) ?? all[0]
  // Everything that matched, also what is left out of the list.
  const count = shown.reduce((sum, { choices, more }) => sum + (more ?? choices.length), 0)

  // Until then the first line is one of the old list, and Enter would open the wrong thing.
  const isSettled = wanted === words.trim() && (!wanted || !!find || !!error)
  const line = current && optionId(current.key)
  useEffect(() => {
    if (!entered || !isSettled) return
    setEntered(false)
    if (line) document.getElementById(line)?.click()
  }, [entered, isSettled, line])

  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) setEntered(true)
      return
    }
    if (!current) return
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step) {
      event.preventDefault()
      const next = all[(all.indexOf(current) + step + all.length) % all.length]
      if (!next) return
      setChosen(next.key)
      document.getElementById(optionId(next.key))?.scrollIntoView({ block: 'nearest' })
    }
  }

  return (
    <Panel
      open={open}
      onClose={onClose}
      title="Search"
      initialFocus={computer || !words ? field : undefined}
    >
      <search className="flex items-center gap-1 border-line border-b px-2 py-2 focus-within:border-control">
        <span className="desk:hidden">
          <IconButton icon={ArrowLeft} label="Back" onClick={onClose} />
        </span>
        <Search
          aria-hidden
          className="mx-2.5 size-5 shrink-0 text-muted max-desk:hidden"
          strokeWidth={2.4}
        />
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-label="Search"
          aria-expanded={all.length > 0}
          aria-controls={all.length > 0 ? 'found' : undefined}
          aria-activedescendant={current && optionId(current.key)}
          aria-autocomplete="list"
          placeholder="Search or add"
          autoComplete="off"
          enterKeyHint="go"
          spellCheck={false}
          value={words}
          onChange={(event) => keep(event.target.value)}
          onKeyDown={press}
          className="h-12 min-w-0 flex-1 bg-transparent px-1 font-semibold text-title outline-none placeholder:text-muted"
        />
      </search>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(0.5rem,env(safe-area-inset-bottom)-var(--keyboard,0px))]">
        <p role="status" className="px-2 pt-3 text-label text-muted empty:pt-0">
          {wanted && found && countWords(count)}
        </p>
        {error ? (
          <ErrorState title="Search couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. It is all still on this device.
          </ErrorState>
        ) : null}
        {all.length > 0 && (
          <div role="listbox" id="found" aria-label="Results">
            {shown.map(({ name, choices, more = 0 }) => (
              // biome-ignore lint/a11y/useSemanticElements: a group of options, which a fieldset is not
              <div key={name} role="group" aria-label={name} className="pt-2">
                <div aria-hidden className="px-2 pt-1 pb-1 font-bold text-label text-muted">
                  {name}
                </div>
                {choices.map((choice) => (
                  <Option
                    key={choice.key}
                    choice={choice}
                    chosen={choice === current}
                    onPoint={() => setChosen(choice.key)}
                  />
                ))}
                {more > MOST && (
                  <div role="presentation" className="px-2 pt-1 text-label text-muted">
                    {MOST} of {more} shown. Type more to narrow them down.
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {wanted && !find && !error && (
          <Loading>
            <div className="flex flex-col gap-2 pt-3">
              <Skeleton shape="row" />
              <Skeleton shape="row" />
            </div>
          </Loading>
        )}
      </div>
      {computer && (
        <p
          aria-hidden
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-line border-t px-4 py-2 text-label text-muted [@media(max-height:30rem)]:hidden"
        >
          <span className="flex items-center gap-1">
            <Key>↑</Key>
            <Key>↓</Key> Move
          </span>
          <span className="flex items-center gap-1">
            <Key>Enter</Key> Open
          </span>
          <span className="flex items-center gap-1">
            <Key>Esc</Key> Close
          </span>
        </p>
      )}
      {task && (
        <TaskSheet
          key={task.key}
          id={task.id}
          open={task.open}
          onClose={() => setTask({ ...task, open: false })}
        />
      )}
    </Panel>
  )
}

type LineProps = { label: string; Icon: LucideIcon; inside?: string; strong?: boolean }

/** A screen, or something to add. */
const Line = ({ label, Icon, inside, strong }: LineProps) => (
  <>
    <span
      className={cx(
        BADGE,
        strong ? 'bg-primary text-on-primary' : 'border border-line bg-bg text-ink',
      )}
    >
      <Icon aria-hidden className="size-5" strokeWidth={2.2} />
    </span>
    <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
      <span className="break-words font-semibold">{label}</span>
      {inside && <span className="text-label text-muted">{inside}</span>}
    </span>
  </>
)
