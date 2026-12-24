import type { Row } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { type Day, periodWords } from '@goalwren/domain'
import { TextArea, TextField } from '@goalwren/ui/components'
import type { Parent } from '../links/belongs-to'
import { changesOf } from './form'
import { parentOfPlan, toGoal } from './parents'
import { StepSheet } from './step-sheet'
import { useOpened } from './use-opened'

type PlanSheetProps = {
  open: boolean
  onClose: () => void
  /** The plan to edit. Without it, the sheet adds a new one. */
  id?: string
  /** What a new plan belongs to at first. */
  parent?: Parent
}

interface PlanForm {
  title: string
  notes: string
  startDate: Day | null
  endDate: Day | null
  parent: Parent
}

const formOf = (plan: Row<'plans'> | undefined, parent: Parent): PlanForm => ({
  title: plan?.title ?? '',
  notes: plan?.notes ?? '',
  startDate: plan?.startDate ?? null,
  endDate: plan?.endDate ?? null,
  parent: plan ? parentOfPlan(plan) : parent,
})

/** Adds or edits a plan. It starts afresh each time it opens. */
export function PlanSheet({ open, onClose, id, parent = null }: PlanSheetProps) {
  const { plans } = useData()
  const today = useToday()
  const times = useOpened(open)
  const { value: found } = useLive(async (data) => (id ? data.plans.get(id) : null), [id])
  if (!today || (id && !found)) return null

  const save = async (form: PlanForm, before: PlanForm) => {
    if (!id) return plans.create({ ...form, parent: toGoal(form.parent) })
    const { parent: to, ...fields } = changesOf(form, before)
    return plans.update(id, { ...fields, ...(to !== undefined && { parent: toGoal(to) }) })
  }

  return (
    <StepSheet<PlanForm>
      key={times}
      open={open}
      onClose={onClose}
      thing="plan"
      isNew={!id}
      placeholder="Train for 12 weeks"
      start={formOf(found?.plan, parent)}
      parents={['goals']}
      onSave={save}
      parts={[
        {
          label: 'Strategy',
          value: ({ notes }) => (notes.trim() ? 'Written' : 'None'),
          fields: ['notes'],
          content: ({ form, set, errors }) => (
            <TextArea
              label="How will you get there?"
              value={form.notes}
              onChange={(event) => set({ notes: event.target.value })}
              error={errors.notes}
            />
          ),
        },
        {
          label: 'Dates',
          value: ({ startDate, endDate }) => periodWords(startDate, endDate, today) ?? 'None',
          fields: ['startDate', 'endDate'],
          content: ({ form, set, errors }) => (
            <div className="flex flex-col gap-4">
              <TextField
                type="date"
                label="Start"
                value={form.startDate ?? ''}
                onChange={(event) => set({ startDate: event.target.value || null })}
                error={errors.startDate}
              />
              <TextField
                type="date"
                label="End"
                value={form.endDate ?? ''}
                onChange={(event) => set({ endDate: event.target.value || null })}
                error={errors.endDate}
              />
            </div>
          ),
        },
      ]}
    />
  )
}
