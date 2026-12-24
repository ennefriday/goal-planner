import { InputError } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { chosenProblem, type Day } from '@goalwren/domain'
import {
  Button,
  ConfirmSheet,
  FieldError,
  Sheet,
  TextArea,
  TextField,
  toast,
} from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from 'react'
import { problemOf } from '../problem'
import { Checklist, type ChecklistItem } from './checklist'
import { type Fields, NO_FIELDS, TaskFields, type TaskParent } from './fields'
import { offerFor, withRemind } from './remind'

type NewTaskProps = {
  open: boolean
  onClose: () => void
  parent?: TaskParent
  /** The day it is due at first. */
  date?: Day | null
}

/** Adds a task. Only the name is needed. */
export function NewTask({ open, onClose, parent = null, date = null }: NewTaskProps) {
  const data = useData()
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [fields, setFields] = useState<Fields>({ ...NO_FIELDS, parent, dueDate: date })
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [typed, setTyped] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  /** The question came from the link to the settings. */
  const [toSettings, setToSettings] = useState(false)
  const navigate = useNavigate()
  const formId = useId()
  const box = useRef<HTMLFormElement>(null)
  const nameField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    box.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])

  const hasText = [title, notes, typed].some((text) => text.trim()) || items.length > 0
  const close = () => {
    setToSettings(false)
    if (hasText) setAsking(true)
    else onClose()
  }
  const leave = (event: MouseEvent) => {
    if (!hasText) return
    event.preventDefault()
    setToSettings(true)
    setAsking(true)
  }
  const addItem = (name: string) =>
    setItems((now) => [...now, { id: crypto.randomUUID(), title: name.trim(), done: false }])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const checklist = items.map(({ title: name, done }) => ({ title: name, done }))
      if (typed.trim()) checklist.push({ title: typed, done: false })
      await data.tasks.create({ ...fields, title, notes, checklist })
      onClose()
      offerFor(data, fields).catch(console.error)
    } catch (error) {
      const wrong = error instanceof InputError ? error.fields : {}
      setErrors(Object.keys(wrong).length ? wrong : { form: problemOf(error) })
    } finally {
      setSaving(false)
    }
  }

  const removeItem = (item: ChecklistItem) => {
    const at = items.indexOf(item)
    setItems(items.toSpliced(at, 1))
    toast('Item removed', { onUndo: () => setItems((now) => now.toSpliced(at, 0, item)) })
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={close}
        title="Add a task"
        initialFocus={nameField}
        footer={
          <>
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <Button type="submit" form={formId} loading={saving}>
              Add task
            </Button>
          </>
        }
      >
        <form ref={box} id={formId} noValidate onSubmit={save}>
          <TextField
            ref={nameField}
            label="Name"
            name="title"
            placeholder="Buy running shoes"
            enterKeyHint="done"
            maxLength={300}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              setErrors({})
            }}
            error={errors.title}
          />
          <div data-area="others" className="py-4">
            <h3 className="font-semibold text-label">Checklist</h3>
            <Checklist
              items={items}
              typed={typed}
              onTyped={setTyped}
              onAdd={addItem}
              onChange={(id, change) =>
                setItems((now) =>
                  now.map((item) => (item.id === id ? { ...item, ...change } : item)),
                )
              }
              onRemove={removeItem}
              onMove={async (_, ids) =>
                setItems((now) => ids.flatMap((id) => now.find((item) => item.id === id) ?? []))
              }
            />
          </div>
          <TaskFields
            fields={fields}
            set={(change) => {
              setFields((now) => ({ ...now, ...withRemind(now, change) }))
              setErrors({})
            }}
            notes={notes}
            notesField={
              <TextArea
                label="Notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                error={errors.notes}
              />
            }
            errors={errors}
            reminderProblem={chosenProblem(fields, new Date())}
            onLeave={leave}
          />
        </form>
      </Sheet>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          if (toSettings) void navigate({ to: '/settings/reminders' })
          else onClose()
        }}
        title="Leave this task?"
        confirmLabel="Discard task"
        cancelLabel="Keep editing"
      >
        It hasn’t been added yet.
      </ConfirmSheet>
    </>
  )
}
