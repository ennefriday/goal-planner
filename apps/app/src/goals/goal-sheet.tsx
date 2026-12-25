import { type GoalSummary, InputError } from '@goalwren/data'
import { useData, useLive } from '@goalwren/data/react'
import {
  AreaBadge,
  Button,
  ConfirmSheet,
  Disclosure,
  FieldError,
  Sheet,
  TextArea,
  TextField,
} from '@goalwren/ui/components'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { chosenArea, saveArea } from '../habits/area'
import { AreaPicker } from '../habits/area-picker'
import { problemOf } from '../problem'
import {
  changesOf,
  colourWords,
  datesWords,
  formOf,
  type GoalForm,
  isChanged,
  measureWords,
  newGoalOf,
  type Part,
  partOf,
} from './form'
import { GoalColour } from './goal-colour'
import { MeasureFields } from './measure-fields'

type GoalSheetProps = {
  open: boolean
  onClose: () => void
  /** The goal to edit. Without it, the sheet adds a new one. */
  goal?: GoalSummary['goal']
  /** The part that is open from the start. */
  part?: Part
  onAdded?: (id: string) => void
}

/** Adds or edits a goal. Give it a new `key` each time it opens, so it starts afresh. */
export function GoalSheet({ open, onClose, goal, part: first, onAdded }: GoalSheetProps) {
  const data = useData()
  const { value: areas = [] } = useLive((d) => d.categories.all(), [])
  const [before] = useState(() => formOf(goal))
  const [form, setForm] = useState(before)
  const [parts, setParts] = useState<Part[]>(first ? [first] : [])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  const formId = useId()
  const formBox = useRef<HTMLFormElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const notesField = useRef<HTMLTextAreaElement>(null)

  const set = (change: Partial<GoalForm>) => {
    setForm((now) => ({ ...now, ...change }))
    setErrors({})
  }
  const look = chosenArea(form, areas)
  const colour = form.colour ?? look.area
  const close = () => (isChanged(form, before) ? setAsking(true) : onClose())

  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    formBox.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      // A new life area stays chosen should the goal itself be refused.
      const ready = { ...form, ...(await saveArea(data, form)) }
      setForm(ready)
      if (goal) await data.goals.update(goal.id, changesOf(ready, before))
      else onAdded?.(await data.goals.create(newGoalOf(ready)))
      onClose()
    } catch (error) {
      const wrong = error instanceof InputError ? error.fields : {}
      const found = Object.keys(wrong).flatMap((field) => partOf(field) ?? [])
      setParts((now) => [...new Set([...now, ...found])])
      setErrors(Object.keys(wrong).length ? wrong : { form: problemOf(error) })
    } finally {
      setSaving(false)
    }
  }

  const part = (name: Part, label: string, value: string, children: ReactNode) => (
    <Disclosure
      label={label}
      value={value}
      open={parts.includes(name)}
      onToggle={() =>
        setParts((now) => (now.includes(name) ? now.filter((p) => p !== name) : [...now, name]))
      }
    >
      {children}
    </Disclosure>
  )

  return (
    <>
      <Sheet
        open={open}
        onClose={close}
        title={goal ? 'Edit goal' : 'Add a goal'}
        initialFocus={first === 'notes' ? notesField : goal ? undefined : nameField}
        footer={
          <>
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <Button type="submit" form={formId} loading={saving}>
              {goal ? 'Save changes' : 'Add goal'}
            </Button>
          </>
        }
      >
        <form ref={formBox} id={formId} noValidate onSubmit={save}>
          <div className="flex items-start gap-3 pb-5">
            {/* Its colour and icon as they will be. A new key lets them arrive again with each choice. */}
            <span key={`${colour}-${look.areaIcon}`} className="mt-8 shrink-0 animate-rise-in">
              <AreaBadge area={colour} icon={look.areaIcon} />
            </span>
            <div className="min-w-0 flex-1">
              <TextField
                ref={nameField}
                label="Name"
                name="title"
                placeholder="Run 10 km"
                enterKeyHint="done"
                value={form.title}
                onChange={(event) => set({ title: event.target.value })}
                error={errors.title}
              />
            </div>
          </div>
          {part(
            'why',
            'Why it matters',
            form.why.trim() ? 'Written down' : 'Not said yet',
            <TextArea
              label="Why it matters"
              help="Shown at the top of the goal, as a reminder."
              rows={2}
              value={form.why}
              onChange={(event) => set({ why: event.target.value })}
              error={errors.why}
            />,
          )}
          {part(
            'area',
            'Life area',
            look.areaName,
            <AreaPicker form={form} set={set} error={errors.newArea} />,
          )}
          {part(
            'colour',
            'Colour',
            colourWords(form),
            <GoalColour
              colour={form.colour}
              look={look}
              onChange={(next) => set({ colour: next })}
            />,
          )}
          {part(
            'dates',
            'Dates',
            datesWords(form),
            <div className="flex flex-wrap gap-4 *:min-w-0 *:flex-1 *:basis-40">
              <TextField
                type="date"
                label="Start"
                value={form.startDate}
                onChange={(event) => set({ startDate: event.target.value })}
                error={errors.startDate}
              />
              <TextField
                type="date"
                label="Deadline"
                min={form.startDate || undefined}
                value={form.targetDate}
                onChange={(event) => set({ targetDate: event.target.value })}
                error={errors.targetDate}
              />
            </div>,
          )}
          {part(
            'measure',
            'How to measure it',
            measureWords(form),
            <MeasureFields form={form} set={set} errors={errors} />,
          )}
          {goal &&
            part(
              'notes',
              'Notes',
              form.notes.trim() ? 'Written down' : 'None',
              <TextArea
                ref={notesField}
                label="Notes"
                rows={5}
                value={form.notes}
                onChange={(event) => set({ notes: event.target.value })}
                error={errors.notes}
              />,
            )}
        </form>
      </Sheet>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          onClose()
        }}
        title={goal ? 'Leave without saving?' : 'Leave this goal?'}
        confirmLabel={goal ? 'Discard changes' : 'Discard goal'}
        cancelLabel="Keep editing"
      >
        {goal ? 'Your changes will be lost.' : 'It hasn’t been added yet.'}
      </ConfirmSheet>
    </>
  )
}
