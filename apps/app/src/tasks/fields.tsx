import type { TaskDetails } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { dueWords, type RemindingTask } from '@goalwren/domain'
import { AREA_NAMES } from '@goalwren/ui/areas'
import { Chips, Disclosure, SegmentedControl } from '@goalwren/ui/components'
import { type MouseEvent, type ReactNode, useState } from 'react'
import { areaOf } from '../habits/area'
import { BelongsTo, type Parent, useBelongsWords } from '../links/belongs-to'
import { DateFields } from './date-fields'
import { useRemindPlan } from './remind'
import { RemindFields } from './remind-fields'
import { PRIORITIES } from './words'

const PARENTS = ['goals', 'plans', 'milestones'] as const
export type TaskParent = Parent<(typeof PARENTS)[number]>

export interface Fields extends RemindingTask {
  priority: number | null
  parent: TaskParent
  categoryId: string | null
}

export const NO_FIELDS: Fields = {
  dueDate: null,
  dueTime: null,
  remind: null,
  reminderAt: null,
  priority: null,
  parent: null,
  categoryId: null,
}

export function fieldsOf({ task }: TaskDetails): Fields {
  const { dueDate, dueTime, remind, reminderAt, priority, categoryId } = task
  const { goalId, planId, milestoneId } = task
  const parent: TaskParent = goalId
    ? { type: 'goals', id: goalId }
    : planId
      ? { type: 'plans', id: planId }
      : milestoneId
        ? { type: 'milestones', id: milestoneId }
        : null
  return { dueDate, dueTime, remind, reminderAt, priority, categoryId, parent }
}

/** Storage names a wrong field. This is the part of the form that holds it. */
const PART_OF: Record<string, string> = {
  dueDate: 'date',
  dueTime: 'date',
  reminderAt: 'remind',
  priority: 'priority',
  parent: 'parent',
  categoryId: 'area',
  notes: 'notes',
}

type TaskFieldsProps = {
  fields: Fields
  set: (change: Partial<Fields>) => void
  notes: string
  notesField: ReactNode
  errors?: Record<string, string>
  /** What is wrong with a reminder that is being chosen, said at once and without moving the focus. */
  reminderProblem?: string
  /** Before a link in the form leaves it. */
  onLeave?: (event: MouseEvent) => void
}

const NO_ERRORS = {}

/** The optional parts of a task. Each says what is chosen while it is closed. */
export function TaskFields({
  fields,
  set,
  notes,
  notesField,
  errors = NO_ERRORS,
  reminderProblem,
  onLeave,
}: TaskFieldsProps) {
  const today = useToday()
  const belongs = useBelongsWords(fields.parent, PARENTS)
  const remind = useRemindPlan(fields)
  // A deleted area still names and colours what is in it.
  const { value: known = [] } = useLive((data) => data.categories.all(), [])
  const areas = known.filter((area) => !area.deletedAt || area.id === fields.categoryId)
  const [parts, setParts] = useState<string[]>([])
  const [seen, setSeen] = useState(errors)
  if (errors !== seen) {
    setSeen(errors)
    const wrong = Object.keys(errors).flatMap((field) => PART_OF[field.split('.')[0] ?? ''] ?? [])
    if (wrong.length > 0) setParts([...new Set([...parts, ...wrong])])
  }
  const part = (name: string, label: string, value: string, children: ReactNode) => (
    <Disclosure
      label={label}
      value={value}
      open={parts.includes(name)}
      onToggle={() =>
        setParts(parts.includes(name) ? parts.filter((p) => p !== name) : [...parts, name])
      }
    >
      {children}
    </Disclosure>
  )

  const { dueDate, dueTime, priority, parent, categoryId } = fields
  const others = areas.find((area) => area.isDefault && area.color === 'others')?.id ?? ''
  return (
    <>
      {part(
        'date',
        'Date',
        dueDate && today ? dueWords(dueDate, dueTime, today) : 'No date',
        <DateFields date={dueDate} time={dueTime} onChange={set} errors={errors} />,
      )}
      {part(
        'remind',
        'Remind me',
        remind.words,
        <RemindFields
          task={fields}
          plan={remind.plan}
          onChange={set}
          error={reminderProblem ?? errors.reminderAt}
          onLeave={onLeave}
        />,
      )}
      {part(
        'priority',
        'Priority',
        PRIORITIES[priority ?? 0] ?? PRIORITIES[0],
        <SegmentedControl
          label="Priority"
          hideLabel
          options={PRIORITIES.map((label, level) => ({ value: String(level), label }))}
          value={String(priority ?? 0)}
          onChange={(level) => set({ priority: Number(level) || null })}
        />,
      )}
      {part(
        'parent',
        'Belongs to',
        belongs,
        <BelongsTo
          value={parent}
          onChange={(next) => set({ parent: next })}
          types={PARENTS}
          error={errors.parent}
        />,
      )}
      {/* With a goal, the goal's area counts. */}
      {!parent &&
        areas.length > 0 &&
        part(
          'area',
          'Life area',
          areaOf(areas.find((area) => area.id === categoryId) ?? null).areaName,
          <Chips
            label="Life area"
            hideLabel
            options={[
              ...areas.map((area) => ({
                value: area.id,
                label: area.name,
                area: areaOf(area).area,
                areaIcon: area.icon,
              })),
              ...(others ? [] : [{ value: '', label: AREA_NAMES.others, area: 'others' as const }]),
            ]}
            value={categoryId ?? others}
            onChange={(id) => set({ categoryId: id || null })}
          />,
        )}
      {part('notes', 'Notes', notes.trim().split('\n')[0]?.slice(0, 60) || 'None', notesField)}
    </>
  )
}
