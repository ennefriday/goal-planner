import { InputError, type RoutineDetails } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { dayWords, firstDayOf, timeWords } from '@goalwren/domain'
import {
  Button,
  ConfirmSheet,
  Disclosure,
  FieldError,
  Sheet,
  TextField,
  toast,
} from '@goalwren/ui/components'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { rhythmWords, scheduleOf } from '../habits/form'
import { RhythmFields } from '../habits/rhythm-fields'
import { TimeFields } from '../habits/time-fields'
import { BelongsTo, useBelongsWords } from '../links/belongs-to'
import { problemOf } from '../problem'
import { offerReminders } from '../reminders/replan'
import {
  changesOf,
  formOf,
  isChanged,
  newRoutineOf,
  type Part,
  partOf,
  type RoutineForm,
  STARTS,
  type StartName,
  startOf,
  stepsError,
  withTyped,
} from './form'
import { StepFields } from './step-fields'

const GOALS = ['goals'] as const
const START_NAMES = Object.keys(STARTS) as StartName[]

type RoutineSheetProps = {
  open: boolean
  onClose: () => void
  /** The routine to edit. Without it, the sheet adds a new one. */
  details?: RoutineDetails
  /** What a new one begins with. */
  start?: StartName
}

/** Adds or edits a routine. Give it a new `key` each time it opens, so it starts afresh. */
export function RoutineSheet({ open, onClose, details, start }: RoutineSheetProps) {
  const data = useData()
  const today = useToday()
  const { value: profile } = useLive((d) => d.profile.get(), [])
  const { value: goals } = useLive((d) => d.goals.list(), [])
  const [before] = useState(() => formOf(details, start))
  const [form, setForm] = useState(before)
  const goalWords = useBelongsWords(form.goal, GOALS)
  const [parts, setParts] = useState<Part[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  const formId = useId()
  const formBox = useRef<HTMLFormElement>(null)
  const nameField = useRef<HTMLInputElement>(null)

  const weekStart = profile?.weekStart ?? 'monday'
  const change = (work: (form: RoutineForm) => RoutineForm) => {
    setForm(work)
    setErrors({})
  }
  const set = (fields: Partial<RoutineForm>) => change((now) => ({ ...now, ...fields }))
  const close = () => (isChanged(form, before) ? setAsking(true) : onClose())

  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    formBox.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    const ready = withTyped(form)
    setForm(ready)
    try {
      if (details) {
        const { patch, steps } = changesOf(ready, before)
        await data.routines.update(details.routine.id, patch, steps)
      } else {
        const { input, steps } = newRoutineOf(ready)
        await data.routines.create(input, steps)
      }
      onClose()
      // The phone asks to allow reminders the first time only. The sheet doesn't wait for the answer.
      if (ready.time) void offerReminders()
      const first = today && firstDayOf(scheduleOf(ready), today)
      if (!details && first && first !== today) {
        toast(`Added. It starts on ${dayWords(first, { weekday: 'long' })}.`)
      }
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

  const times = form.time === null ? [] : [{ time: form.time, followUps: null }]
  const isEmpty = !form.name && !form.typed && form.steps.length === 0

  return (
    <>
      <Sheet
        open={open}
        onClose={close}
        title={details ? 'Edit routine' : 'Add a routine'}
        initialFocus={details || start ? undefined : nameField}
        footer={
          <>
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <Button type="submit" form={formId} loading={saving}>
              {details ? 'Save changes' : 'Add routine'}
            </Button>
          </>
        }
      >
        <form ref={formBox} id={formId} noValidate onSubmit={save}>
          <div className="pb-5">
            <TextField
              ref={nameField}
              label="Name"
              name="name"
              placeholder="Sunday reset"
              enterKeyHint="done"
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
              error={errors.name}
            />
          </div>
          {!details && isEmpty && (
            <div className="flex flex-wrap items-center gap-2 pb-5">
              <p className="pr-1 text-label text-muted">Or start from</p>
              {START_NAMES.map((name) => (
                <Button key={name} variant="quiet" onClick={() => set(startOf(name))}>
                  {name}
                </Button>
              ))}
            </div>
          )}
          <StepFields form={form} change={change} error={stepsError(errors)} />
          {part(
            'schedule',
            'How often',
            rhythmWords(form, weekStart),
            <RhythmFields form={form} set={set} errors={errors} weekStart={weekStart} />,
          )}
          {part(
            'time',
            'Time',
            form.time === null ? 'Any time' : form.time ? timeWords(form.time) : '…',
            <div className="flex flex-col gap-3">
              <TimeFields
                single
                times={times}
                onChange={([next]) => set({ time: next ? next.time : null })}
                errors={errors.time ? { 'times.0.time': errors.time } : {}}
              />
              <p className="text-label text-muted">
                With a time, one reminder comes for the whole routine.
              </p>
            </div>,
          )}
          {part(
            'goal',
            'Belongs to',
            form.goal ? goalWords : goals?.length ? 'Link to a goal?' : 'Nothing',
            <BelongsTo
              value={form.goal}
              onChange={(goal) => set({ goal })}
              types={GOALS}
              error={errors.goalId}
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
        title={details ? 'Leave without saving?' : 'Leave this routine?'}
        confirmLabel={details ? 'Discard changes' : 'Discard routine'}
        cancelLabel="Keep editing"
      >
        {details ? 'Your changes will be lost.' : 'It hasn’t been added yet.'}
      </ConfirmSheet>
    </>
  )
}
