import { type HabitDetails, InputError } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { addAmount, dayWords, firstDayOf } from '@goalwren/domain'
import {
  Button,
  ConfirmSheet,
  Disclosure,
  FieldError,
  NumberField,
  Sheet,
  TextField,
  toast,
} from '@goalwren/ui/components'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { BelongsTo, type Parent } from '../links/belongs-to'
import { problemOf } from '../problem'
import { offerReminders } from '../reminders/replan'
import { AREA_ICON_NAMES, areaOf } from './area'
import { AreaPicker } from './area-picker'
import {
  changesOf,
  changesSchedule,
  counts,
  formOf,
  type HabitForm,
  isChanged,
  newHabitOf,
  type Part,
  partOf,
  rhythmWords,
  scheduleOf,
  targetWords,
  timesWords,
} from './form'
import { RhythmFields } from './rhythm-fields'
import { TimeFields } from './time-fields'

type HabitSheetProps = {
  open: boolean
  onClose: () => void
  /** The habit to edit. Without it, the sheet adds a new one. */
  details?: HabitDetails
  /** What a new habit belongs to at first. */
  parent?: Parent
}

/** Adds or edits a habit. Give it a new `key` each time it opens, so it starts afresh. */
export function HabitSheet({ open, onClose, details, parent }: HabitSheetProps) {
  const data = useData()
  const today = useToday()
  const { value: profile } = useLive((d) => d.profile.get(), [])
  const { value: areas = [] } = useLive((d) => d.categories.list(), [])
  const [before] = useState(() => formOf(details, parent))
  const [form, setForm] = useState(before)
  const { value: goals } = useLive((d) => d.goals.list(), [])
  const { value: linked } = useLive(
    async (d) => (form.parent ? d.habits.linked(form.parent) : null),
    [form.parent?.type, form.parent?.id],
  )
  const [parts, setParts] = useState<Part[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  const formId = useId()
  const formBox = useRef<HTMLFormElement>(null)
  const nameField = useRef<HTMLInputElement>(null)

  const weekStart = profile?.weekStart ?? 'monday'
  const set = (change: Partial<HabitForm>) => {
    setForm((now) => ({ ...now, ...change }))
    setErrors({})
  }
  const close = () => (isChanged(form, before) ? setAsking(true) : onClose())

  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    formBox.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])

  /** Makes the new life area, if there is one. It stays chosen should the habit itself be refused. */
  const withArea = async (): Promise<HabitForm> => {
    if (!form.newArea) return form
    const { name, color } = form.newArea
    try {
      const icon = AREA_ICON_NAMES[color]
      const categoryId = await data.categories.create({ name, color, icon })
      const ready = { ...form, categoryId, newArea: null }
      setForm(ready)
      return ready
    } catch (error) {
      if (!(error instanceof InputError)) throw error
      throw new InputError(error.message, { newArea: error.message })
    }
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      const ready = await withArea()
      if (details) await data.habits.update(details.habit.id, changesOf(ready, before))
      else await data.habits.create(newHabitOf(ready))
      onClose()
      // The phone asks to allow reminders the first time only. The sheet doesn't wait for the answer.
      if (form.times.length > 0) void offerReminders()
      const first = today && firstDayOf(scheduleOf(form), today)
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

  const ticked = details?.logs.some((log) => log.day === today && log.done)

  return (
    <>
      <Sheet
        open={open}
        onClose={close}
        title={details ? 'Edit habit' : 'Add a habit'}
        initialFocus={details ? undefined : nameField}
        footer={
          <>
            {details && changesSchedule(form, before) && (
              <p role="status" className="text-label text-muted desk:mr-auto desk:self-center">
                {ticked
                  ? 'Today is already ticked, so the change starts tomorrow.'
                  : 'The change starts today. Past days stay as they were.'}
              </p>
            )}
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <Button type="submit" form={formId} loading={saving}>
              {details ? 'Save changes' : 'Add habit'}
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
              placeholder="Read 20 minutes"
              enterKeyHint="done"
              value={form.name}
              onChange={(event) => set({ name: event.target.value })}
              error={errors.name}
            />
          </div>
          {part(
            'schedule',
            'How often',
            rhythmWords(form, weekStart),
            <RhythmFields form={form} set={set} errors={errors} weekStart={weekStart} />,
          )}
          {part(
            'times',
            'Time',
            timesWords(form.times),
            <TimeFields times={form.times} onChange={(times) => set({ times })} errors={errors} />,
          )}
          {/* A habit that is simply ticked can't start counting later: its past days have no amounts. */}
          {(!details || details.habit.kind === 'amount') &&
            part(
              'target',
              'Goal amount',
              targetWords(form),
              <div className="flex flex-col gap-4">
                <NumberField
                  label="How much a day"
                  help={!details && !counts(form) && 'Leave it empty for a simple tick.'}
                  value={form.target}
                  onChange={(target) => set({ target })}
                  error={errors.targetAmount}
                />
                <TextField
                  label="Unit"
                  placeholder="glasses, pages, minutes"
                  autoCapitalize="none"
                  value={form.unit}
                  onChange={(event) => set({ unit: event.target.value })}
                  error={errors.unit}
                />
                {(details || counts(form)) && (
                  <NumberField
                    label="One tap adds"
                    help="On Today. Empty means 1."
                    step={1}
                    add={addAmount}
                    value={form.step}
                    onChange={(step) => set({ step })}
                    error={errors.step}
                  />
                )}
              </div>,
            )}
          {part(
            'belongs',
            'Belongs to',
            form.parent ? (linked?.title ?? '') : goals?.length ? 'Link to a goal?' : 'Nothing',
            <div className="flex flex-col gap-3">
              <BelongsTo
                value={form.parent}
                onChange={(next) => set({ parent: next, ...(next && { newArea: null }) })}
                types={['goals', 'plans', 'milestones', 'tasks']}
                error={errors.parent}
              />
              {linked?.goal && (
                <p className="text-label text-muted">
                  Life area: {areaOf(linked.area).areaName}, from the goal.
                </p>
              )}
            </div>,
          )}
          {/* Under a goal, the life area is the goal's. */}
          {!linked?.goal &&
            part(
              'area',
              'Life area',
              form.newArea
                ? form.newArea.name || 'New area'
                : areaOf(areas.find((area) => area.id === form.categoryId) ?? null).areaName,
              <AreaPicker form={form} set={set} error={errors.newArea} />,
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
        title={details ? 'Leave without saving?' : 'Leave this habit?'}
        confirmLabel={details ? 'Discard changes' : 'Discard habit'}
        cancelLabel="Keep editing"
      >
        {details ? 'Your changes will be lost.' : 'It hasn’t been added yet.'}
      </ConfirmSheet>
    </>
  )
}
