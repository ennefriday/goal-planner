import { useData, useLive } from '@goalwren/data/react'
import { NameSheet } from './name-sheet'

type PlanSheetProps = {
  open: boolean
  onClose: () => void
  /** The plan to change. Without it the sheet adds a new one. */
  id?: string
  /** What a new plan belongs to at first. */
  parent?: { type: 'goals'; id: string } | null
}

/** Adds a plan, or changes one. Give it a new `key` each time it opens. */
export function PlanSheet({ id, parent, ...sheet }: PlanSheetProps) {
  const data = useData()
  const { value } = useLive(async (d) => (id ? await d.plans.get(id) : null), [id])
  return (
    <NameSheet
      {...sheet}
      item="plan"
      name={id && (value?.plan.title ?? '')}
      onSave={(title) =>
        id ? data.plans.update(id, { title }) : data.plans.create({ title, parent })
      }
    />
  )
}
