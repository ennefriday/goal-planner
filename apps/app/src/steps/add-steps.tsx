import type { StepParent } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { IconButton, TextField } from '@goalwren/ui/components'
import { Plus, X } from 'lucide-react'
import { type FormEvent, useRef, useState } from 'react'
import { problemOf } from '../problem'
import { useStepList } from './context'

const CAN_ADD = {
  goals: ['milestone', 'plan'],
  plans: ['milestone'],
  milestones: [],
} as const

type AddStepsProps = {
  parent: StepParent
  /** Said by a screen reader, because every plan and milestone has these buttons. Not needed for the page's own. */
  name?: string
  tasksOnly?: boolean
}

/** Adds something right where it will be: tasks by typing them one after another, the rest in a sheet. */
export function AddSteps({ parent, name, tasksOnly }: AddStepsProps) {
  const { onAdd } = useStepList()
  const [typing, setTyping] = useState(false)
  const taskButton = useRef<HTMLButtonElement>(null)
  if (typing) {
    return (
      <TypeTasks
        parent={parent}
        onClose={(back) => {
          setTyping(false)
          // The button isn't there yet.
          if (back) setTimeout(() => taskButton.current?.focus())
        }}
      />
    )
  }
  const button = (what: 'task' | 'milestone' | 'plan', onClick: () => void) => (
    <button
      key={what}
      ref={what === 'task' ? taskButton : undefined}
      type="button"
      aria-label={name && `Add ${what} to ${name}`}
      onClick={onClick}
      className="pressable flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-label text-muted hover:text-ink"
    >
      <Plus aria-hidden className="size-4 shrink-0" strokeWidth={2.6} />
      Add {what}
    </button>
  )
  return (
    <div data-glide={`add to ${parent.id}`} className="-ml-2 flex flex-wrap gap-x-1">
      {button('task', () => setTyping(true))}
      {!tasksOnly && CAN_ADD[parent.type].map((what) => button(what, () => onAdd(what, parent)))}
    </div>
  )
}

/** Type a name, press Enter, and the task is there. The line stays ready for the next one. */
function TypeTasks({ parent, onClose }: { parent: StepParent; onClose: (back: boolean) => void }) {
  const data = useData()
  const [title, setTitle] = useState('')
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const saving = useRef(false)

  const add = async (event: FormEvent) => {
    event.preventDefault()
    field.current?.focus()
    if (saving.current || !title.trim()) return
    saving.current = true
    try {
      await data.tasks.create({ title, parent })
      setTitle('')
      setAdded(`${title.trim()} added`)
    } catch (problem) {
      setError(problemOf(problem))
    } finally {
      saving.current = false
    }
  }

  return (
    <form
      data-glide={`add to ${parent.id}`}
      noValidate
      onSubmit={add}
      onBlur={(event) => {
        // Leaving an empty line closes it. Typed words are never dropped.
        const inside = event.currentTarget.contains(event.relatedTarget)
        if (!inside && !title.trim() && document.hasFocus()) onClose(false)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onClose(true)
      }}
      className="flex items-start gap-1 py-1"
    >
      <div className="min-w-0 flex-1 [&_label]:sr-only">
        <TextField
          ref={field}
          autoFocus
          label="New task"
          placeholder="Name the task"
          enterKeyHint="done"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setError('')
          }}
          error={error}
        />
      </div>
      <span className="flex pt-1">
        <IconButton icon={Plus} type="submit" label="Add this task" disabled={!title.trim()} />
        <IconButton icon={X} label="Stop adding" onClick={() => onClose(true)} />
      </span>
      <p role="status" className="sr-only">
        {added}
      </p>
    </form>
  )
}
