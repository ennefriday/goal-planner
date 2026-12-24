import { useLive } from '@goalwren/data/react'
import { Chips } from '@goalwren/ui/components'

/** What an item sits under. Null is standalone. */
export type Parent = { type: 'goals' | 'plans' | 'milestones' | 'tasks'; id: string } | null

type BelongsToProps = {
  value: Parent
  onChange: (parent: Parent) => void
  /** What may be chosen. A plan can only sit under a goal, for example. */
  types: readonly NonNullable<Parent>['type'][]
  error?: string
}

/** Chooses the goal, plan, milestone or task that something belongs to. It can always be left empty. */
export function BelongsTo({ value, onChange }: BelongsToProps) {
  const { value: goals } = useLive((data) => data.goals.list(), [])
  if (!goals) return null
  return (
    <Chips
      label="Belongs to"
      options={[
        { value: '', label: 'Nothing' },
        ...goals.map(({ goal }) => ({ value: goal.id, label: goal.title })),
      ]}
      value={value?.type === 'goals' ? value.id : ''}
      onChange={(id) => onChange(id ? { type: 'goals', id } : null)}
    />
  )
}
