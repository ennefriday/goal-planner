import type { DayPlan, TaskSummary } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import { type Day, hasWords, MOST_TOP, tasksToChoose } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { Button, cx, ErrorState, FieldError, Sheet, TextField } from '@goalwren/ui/components'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { useKept } from '../kept'
import { useKeepPrivate } from '../lock/use-journal-lock'
import { problemOf } from '../problem'
import { AddLine } from '../tasks/add-line'
import { whenWords } from '../tasks/words'
import { useChoice } from './use-choice'

/** With more tasks than this, the list can be searched. */
const FEW = 8
/** As many as open without a wait on a slow phone. */
const PART = 30

type ChooseSheetProps = {
  open: boolean
  onClose: () => void
  /** This was the user's very first check-in. */
  onFirst: () => void
  plan: DayPlan
  /** Yesterday's line, unless the journal is locked. */
  improve: string | null
}

/** Chooses what matters today. Every tap is saved, so it can be closed at any time. */
export function ChooseSheet({ open, onClose, onFirst, plan, improve }: ChooseSheetProps) {
  const { day } = plan
  const data = useData()
  const [before] = useState(() =>
    plan.tasks.filter((item) => item.isTop).map(({ task }) => task.id),
  )
  /** On top for as long as the sheet is open, so that no line moves under the finger. */
  const [first, setFirst] = useState(before)
  const { chosen, toggle, finish } = useChoice(plan, before, onFirst)
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [full, setFull] = useState(false)
  const [search, setSearch] = useState('')
  const [whole, setWhole] = useState(false)
  const [tries, setTries] = useState(0)
  const { value, error: broken } = useLive((all) => all.tasks.groups(before), [before, tries])
  const groups = useKept(value)
  useKeepPrivate(open && !!improve)

  const all = tasksToChoose(groups ?? [], first)
  const found = search.trim() ? all.filter(({ task }) => hasWords(task.title, search)) : all
  const shown = whole ? found : found.slice(0, PART)

  const choose = (id: string) => {
    const done = toggle(id)
    setFull(!done)
    if (done) tapFeedback()
  }

  const add = async () => {
    if (!title.trim()) return
    if (chosen.length === MOST_TOP) return setFull(true)
    setTitle('')
    try {
      const id = await data.tasks.create({ title, dueDate: day })
      setFirst((ids) => [id, ...ids])
      choose(id)
    } catch (problem) {
      setError(problemOf(problem))
      // Unless the next one is being typed already.
      setTitle((now) => now || title)
    }
  }

  // It opens once it has something to show, a few milliseconds later, instead of growing on the way up.
  if (!groups && !broken) return null
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="What matters today?"
      description={
        improve && (
          <>
            From yesterday:{' '}
            <span data-private className="break-words font-semibold text-ink">
              “{improve}”
            </span>
          </>
        )
      }
      footer={
        <>
          <p
            role="status"
            className="py-1 text-center text-label text-muted desk:mr-auto desk:py-3"
          >
            {full ? (
              <span className="font-semibold text-ink">
                Three is enough for one day. Take one off to change it.
              </span>
            ) : chosen.length === 0 ? (
              'Choose up to three, or none.'
            ) : (
              `${chosen.length} of ${MOST_TOP} chosen`
            )}
          </p>
          <Button
            onClick={() => {
              finish()
              onClose()
            }}
          >
            Done
          </Button>
        </>
      }
    >
      {broken ? (
        <ErrorState title="Your tasks couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. They are still on this device.
        </ErrorState>
      ) : (
        <div className="flex flex-col gap-3">
          <AddLine
            label="Add a task for today"
            text={title}
            onText={(text) => {
              setTitle(text)
              setError('')
              setFull(false)
            }}
            onAdd={add}
          />
          {error && <FieldError>{error}</FieldError>}
          {all.length > FEW && (
            <TextField
              type="search"
              label="Search your tasks"
              enterKeyHint="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          {shown.length > 0 ? (
            <ul aria-label="Tasks to choose from" className="-mx-2">
              {shown.map((item) => (
                <li key={item.task.id}>
                  <Choice
                    item={item}
                    day={day}
                    chosen={chosen.includes(item.task.id)}
                    full={chosen.length === MOST_TOP}
                    onToggle={() => choose(item.task.id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            all.length > 0 && (
              <p role="status" className="py-2 text-muted">
                Nothing by that name.
              </p>
            )
          )}
          {found.length > shown.length && (
            <Button variant="quiet" onClick={() => setWhole(true)}>
              Show {found.length - shown.length} more
            </Button>
          )}
        </div>
      )}
    </Sheet>
  )
}

type ChoiceProps = {
  item: TaskSummary
  day: Day
  chosen: boolean
  full: boolean
  onToggle: () => void
}

/** One task with a star that fills. A real checkbox lies over the whole line. */
function Choice({ item: { task, goal }, day, chosen, full, onToggle }: ChoiceProps) {
  const facts = [whenWords(task, day), goal?.title].filter(Boolean).join(' · ')
  const star = 'size-6 transition-[opacity,scale] duration-(--time-pop) ease-pop'
  return (
    <label className="pressable focus-ring-within flex min-h-14 items-center gap-3 rounded-md px-2 py-2">
      <input
        type="checkbox"
        aria-label={facts ? `${task.title}, ${facts}` : task.title}
        checked={chosen}
        onChange={onToggle}
        className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
      />
      <span aria-hidden className={cx('relative shrink-0', full && !chosen && 'opacity-40')}>
        <Star className="size-6 text-muted" strokeWidth={2} />
        <Star
          className={cx(star, 'absolute inset-0 fill-current', !chosen && 'scale-50 opacity-0')}
          strokeWidth={2}
        />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 break-words font-semibold leading-snug">{task.title}</span>
        {facts && <span className="line-clamp-2 break-words text-label text-muted">{facts}</span>}
      </span>
    </label>
  )
}
