import type { TaskDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { chosenProblem } from '@goalwren/domain'
import { Button, Sheet, TextArea, toast } from '@goalwren/ui/components'
import { CircleSlash, RotateCcw, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { areaOf } from '../habits/area'
import { showProblem } from '../problem'
import { useWishes } from '../wishes'
import { Checklist } from './checklist'
import { type Fields, fieldsOf, TaskFields } from './fields'
import { keepInPlace } from './lately'
import { offerFor, withRemind } from './remind'
import { TickBox } from './tick-box'
import { useTaskTicks } from './ticks'
import { useTyping } from './typing'

type OpenTaskProps = { open: boolean; onClose: () => void; details: TaskDetails }

/** One task. Every change saves itself, so there is nothing to confirm and nothing to lose. */
export function OpenTask({ open, onClose, details }: OpenTaskProps) {
  const data = useData()
  const { tasks, trash } = data
  const { task, checklist } = details
  const { id } = task
  const { isDone, setDone } = useTaskTicks(task)
  const { wishes, ask } = useWishes<Partial<Fields>>(details)
  const items = useWishes<boolean>(checklist)
  const [typed, setTyped] = useState('')
  const name = useTyping(task.title, (title) => {
    if (title.trim()) void tasks.update(id, { title }).catch(showProblem)
  })
  const notes = useTyping(task.notes ?? '', (text) => {
    void tasks.update(id, { notes: text }).catch(showProblem)
  })

  const wished = wishes.fields?.value
  const saved = { ...fieldsOf(details), ...wished }
  // A reminder in the past is not saved. It stays on the screen until it is put right.
  const [refused, setRefused] = useState<Partial<Fields>>()
  const fields = { ...saved, ...refused }
  const reminds = useRef(false)
  const set = (change: Partial<Fields>) => {
    const { reminderAt } = change
    if (reminderAt && chosenProblem({ remind: 'chosen', reminderAt }, new Date())) {
      return setRefused(change)
    }
    setRefused(undefined)
    const full = withRemind(saved, change)
    if (['dueDate', 'dueTime', 'remind', 'reminderAt'].some((key) => key in full)) {
      reminds.current = true
    }
    void ask('fields', { ...wished, ...full }, () => tasks.update(id, full))
  }
  const close = () => {
    onClose()
    if (reminds.current) offerFor(data, saved).catch(console.error)
  }

  const done = isDone(task)
  const shown = checklist.map((item) => ({
    ...item,
    done: items.wishes[item.id]?.value ?? item.done,
  }))
  const allTicked = shown.length > 0 && shown.every((item) => item.done)

  /** Closes the sheet, then says what happened, with a way back. */
  const finish = async (work: () => Promise<void>, said: string, undo: () => Promise<void>) => {
    onClose()
    try {
      await work()
      toast(said, { onUndo: () => void undo().catch(showProblem) })
    } catch (error) {
      showProblem(error)
    }
  }
  const complete = () => {
    keepInPlace(id)
    return finish(
      () => tasks.complete(id),
      'Task done',
      () => tasks.reopen(id),
    )
  }

  return (
    <Sheet open={open} onClose={close} title="Task">
      <div data-area={areaOf(details.area).area}>
        <div className="-ml-2 flex items-start gap-1 pb-3">
          <TickBox label={task.title} checked={done} onChange={(next) => setDone(task, next)} />
          <textarea
            aria-label="Name"
            rows={1}
            maxLength={300}
            value={name.text}
            onChange={(event) => name.onChange(event.target.value.replaceAll('\n', ' '))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
            }}
            onBlur={() => (name.text.trim() ? name.saveNow() : name.reset())}
            className="field-sizing-content min-h-11 min-w-0 flex-1 resize-none rounded-sm bg-transparent px-1 py-2 font-bold text-title caret-ink"
          />
        </div>
        <div className="pb-4">
          <h3 className="flex justify-between font-semibold text-label">
            Checklist
            {shown.length > 0 && (
              <span className="text-muted">
                {shown.filter((item) => item.done).length} of {shown.length}
              </span>
            )}
          </h3>
          <Checklist
            items={shown}
            typed={typed}
            onTyped={setTyped}
            onAdd={(title) => void tasks.addChecklistItem(id, { title }).catch(showProblem)}
            onChange={(itemId, { title, done: ticked }) => {
              const save = () => tasks.updateChecklistItem(itemId, { title, done: ticked })
              if (ticked === undefined) void save().catch(showProblem)
              else void items.ask(itemId, ticked, save)
            }}
            onRemove={(item) => {
              void tasks.removeChecklistItem(item.id).catch(showProblem)
              toast('Item removed', {
                onUndo: () => void tasks.restoreChecklistItem(item.id).catch(showProblem),
              })
            }}
            onMove={tasks.moveChecklistItem}
          />
          {allTicked && !done && task.status === 'todo' && (
            <div className="mt-3 flex animate-rise-in flex-wrap items-center justify-between gap-3 rounded-md bg-area-tint p-pad-md text-ink">
              <p className="font-semibold">Everything is ticked.</p>
              <Button onClick={complete}>Finish the task</Button>
            </div>
          )}
        </div>
      </div>
      <TaskFields
        fields={fields}
        set={set}
        reminderProblem={refused && chosenProblem(fields, new Date())}
        notes={notes.text}
        notesField={
          <TextArea
            label="Notes"
            maxLength={50_000}
            value={notes.text}
            onChange={(event) => notes.onChange(event.target.value)}
            onBlur={notes.saveNow}
          />
        }
      />
      <div className="flex flex-wrap gap-2 border-line border-t pt-5">
        {task.status === 'cancelled' ? (
          <Button
            variant="quiet"
            icon={RotateCcw}
            onClick={() => void tasks.reopen(id).catch(showProblem)}
          >
            Reopen task
          </Button>
        ) : (
          !done && (
            <Button
              variant="quiet"
              icon={CircleSlash}
              onClick={() =>
                finish(
                  () => tasks.cancel(id),
                  'Task cancelled',
                  () => tasks.reopen(id),
                )
              }
            >
              Cancel task
            </Button>
          )
        )}
        <Button
          variant="quiet"
          icon={Trash2}
          onClick={() =>
            finish(
              () => tasks.trash(id),
              'Task deleted',
              () => trash.restore('tasks', id),
            )
          }
        >
          Delete
        </Button>
      </div>
    </Sheet>
  )
}
