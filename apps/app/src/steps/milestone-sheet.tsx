import { useData, useLive } from '@goalwren/data/react'
import { NameSheet } from './name-sheet'

type MilestoneSheetProps = {
  open: boolean
  onClose: () => void
  /** The milestone to change. Without it the sheet adds a new one. */
  id?: string
  /** What a new milestone belongs to at first. */
  parent?: { type: 'goals' | 'plans'; id: string } | null
}

/** Adds a milestone, or changes one. Give it a new `key` each time it opens. */
export function MilestoneSheet({ id, parent, ...sheet }: MilestoneSheetProps) {
  const data = useData()
  const { value } = useLive(async (d) => (id ? await d.milestones.get(id) : null), [id])
  return (
    <NameSheet
      {...sheet}
      item="milestone"
      name={id && (value?.milestone.title ?? '')}
      onSave={(title) =>
        id ? data.milestones.update(id, { title }) : data.milestones.create({ title, parent })
      }
    />
  )
}
