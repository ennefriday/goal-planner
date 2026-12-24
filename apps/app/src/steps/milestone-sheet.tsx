import type { Row } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { type Day, shortDate } from '@goalwren/domain'
import { TextField } from '@goalwren/ui/components'
import type { Parent } from '../links/belongs-to'
import { changesOf } from './form'
import { parentOfMilestone, toGoalOrPlan } from './parents'
import { StepSheet } from './step-sheet'
import { useOpened } from './use-opened'

type MilestoneSheetProps = {
  open: boolean
  onClose: () => void
  /** The milestone to edit. Without it, the sheet adds a new one. */
  id?: string
  /** What a new milestone belongs to at first. */
  parent?: Parent
}

interface MilestoneForm {
  title: string
  dueDate: Day | null
  parent: Parent
}

const formOf = (milestone: Row<'milestones'> | undefined, parent: Parent): MilestoneForm => ({
  title: milestone?.title ?? '',
  dueDate: milestone?.dueDate ?? null,
  parent: milestone ? parentOfMilestone(milestone) : parent,
})

/** Adds or edits a milestone. It starts afresh each time it opens. */
export function MilestoneSheet({ open, onClose, id, parent = null }: MilestoneSheetProps) {
  const { milestones } = useData()
  const today = useToday()
  const times = useOpened(open)
  const { value: found } = useLive(async (data) => (id ? data.milestones.get(id) : null), [id])
  if (!today || (id && !found)) return null

  const save = async (form: MilestoneForm, before: MilestoneForm) => {
    if (!id) return milestones.create({ ...form, parent: toGoalOrPlan(form.parent) })
    const { parent: to, ...fields } = changesOf(form, before)
    return milestones.update(id, {
      ...fields,
      ...(to !== undefined && { parent: toGoalOrPlan(to) }),
    })
  }

  return (
    <StepSheet<MilestoneForm>
      key={times}
      open={open}
      onClose={onClose}
      thing="milestone"
      isNew={!id}
      placeholder="Run 5 km without stopping"
      start={formOf(found?.milestone, parent)}
      parents={['goals', 'plans']}
      onSave={save}
      parts={[
        {
          label: 'Due date',
          value: ({ dueDate }) => (dueDate ? shortDate(dueDate, today) : 'None'),
          fields: ['dueDate'],
          content: ({ form, set, errors }) => (
            <TextField
              type="date"
              label="Due"
              value={form.dueDate ?? ''}
              onChange={(event) => set({ dueDate: event.target.value || null })}
              error={errors.dueDate}
            />
          ),
        },
      ]}
    />
  )
}
