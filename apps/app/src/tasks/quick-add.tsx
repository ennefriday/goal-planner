import { useData } from '@goalwren/data/react'
import { addDays, type Day, dateWords } from '@goalwren/domain'
import { Chips, FieldError } from '@goalwren/ui/components'
import { CornerDownLeft, Plus } from 'lucide-react'
import { type FormEvent, type MouseEvent, useState } from 'react'
import { problemOf } from '../problem'

type QuickAddProps = {
  today: Day
  /** Is the user typing? The floating button then makes room. */
  onTyping: (typing: boolean) => void
  onOpen: (id: string) => void
}

const DAYS = [
  { value: 'none', label: 'No date' },
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' },
] as const
type When = (typeof DAYS)[number]['value']

/** Taps here leave the cursor in the field, so the phone's keyboard stays open. */
const keepKeyboard = (event: MouseEvent) => event.preventDefault()

/** One line to add tasks with, one after another. */
export function QuickAdd({ today, onTyping, onOpen }: QuickAddProps) {
  const data = useData()
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState<When>('none')
  // The days come with the first use, and then stay: a list that moves up again would cause wrong taps.
  const [used, setUsed] = useState(false)
  const [error, setError] = useState('')
  const [added, setAdded] = useState<{ id: string; title: string; where: string }>()
  const dueDate = when === 'none' ? null : when === 'today' ? today : addDays(today, 1)

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    setTitle('')
    setError('')
    try {
      const id = await data.tasks.create({ title, dueDate })
      setAdded({ id, title: title.trim(), where: dueDate ? dateWords(dueDate, today) : 'No date' })
    } catch (problem) {
      setError(problemOf(problem))
      // Unless the next one is being typed already.
      setTitle((now) => now || title)
    }
  }

  return (
    <div className="pb-6">
      <form
        onSubmit={add}
        className="focus-ring-within relative flex min-h-13 items-center rounded-md bg-surface pr-1 pl-pad-md"
      >
        <Plus aria-hidden className="size-6 shrink-0 text-muted" strokeWidth={2} />
        <input
          aria-label="Add a task"
          placeholder="Add a task"
          autoComplete="off"
          // Not "done": that closes the keyboard on some phones.
          enterKeyHint="enter"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setError('')
          }}
          onFocus={() => {
            setUsed(true)
            onTyping(true)
          }}
          onBlur={() => onTyping(false)}
          className="min-h-13 min-w-0 flex-1 bg-transparent px-3 font-semibold caret-ink outline-none placeholder:font-medium placeholder:text-muted placeholder:opacity-100"
        />
        {title.trim() && (
          <button
            type="submit"
            aria-label="Add"
            onMouseDown={keepKeyboard}
            className="pressable grid size-11 shrink-0 animate-fade-in place-items-center rounded-sm bg-primary text-on-primary"
          >
            <CornerDownLeft aria-hidden className="size-5" strokeWidth={2.4} />
          </button>
        )}
      </form>
      {used && (
        // biome-ignore lint/a11y/noStaticElementInteractions: this only leaves the cursor where it is
        <div onMouseDown={keepKeyboard} className="animate-fade-in pt-2">
          <Chips label="Due" hideLabel options={DAYS} value={when} onChange={setWhen} />
        </div>
      )}
      {error && (
        <div className="pt-3">
          <FieldError>{error}</FieldError>
        </div>
      )}
      <div role="status">
        {added && (
          <p key={added.id} className="flex animate-fade-in items-center gap-x-2 pt-2 text-label">
            <span className="min-w-0 break-words text-muted">
              Added “<span className="font-semibold text-ink">{added.title}</span>” · {added.where}
            </span>
            <button
              type="button"
              onClick={() => onOpen(added.id)}
              className="pressable -my-1 min-h-11 shrink-0 rounded-sm px-2 font-semibold underline underline-offset-4"
            >
              Open
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
