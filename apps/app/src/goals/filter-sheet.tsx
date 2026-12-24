import type { GoalFilter, GoalSort, GoalSummary } from '@goalwren/data'
import { Button, Chips, Sheet } from '@goalwren/ui/components'
import { areaOf } from '../habits/area'
import { NO_FILTER, useGoalView } from './view'
import { STATUS } from './words'

const STATUSES: { value: GoalFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...Object.entries(STATUS).map(([value, label]) => ({ value: value as GoalFilter, label })),
  { value: 'archived', label: 'Archived' },
]

const SORTS: { value: GoalSort; label: string }[] = [
  { value: 'own', label: 'Own order' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'progress', label: 'Progress' },
  { value: 'newest', label: 'Newest' },
]

const ANY = 'any'

type FilterSheetProps = {
  open: boolean
  onClose: () => void
  /** Every goal, so only life areas with a goal are offered. */
  goals: readonly GoalSummary[]
  /** How many goals the choice leaves. */
  found: number
}

/** Which goals show, and in what order. Each choice applies at once behind the sheet. */
export function FilterSheet({ open, onClose, goals, found }: FilterSheetProps) {
  const { status, areaId, sort, set } = useGoalView()
  const areas = [...new Map(goals.flatMap(({ area }) => (area ? [[area.id, area]] : []))).values()]
  const filtered = status !== 'all' || areaId !== null
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filter and sort"
      footer={
        <>
          <Button onClick={onClose}>
            {found === 0 ? 'No goals match' : `Show ${found} ${found === 1 ? 'goal' : 'goals'}`}
          </Button>
          {filtered && (
            <Button variant="quiet" onClick={() => set(NO_FILTER)}>
              Clear filters
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-6 pb-4">
        <Chips
          label="Status"
          options={STATUSES}
          value={status}
          onChange={(next) => set({ status: next })}
        />
        {areas.length > 0 && (
          <Chips
            label="Life area"
            options={[
              { value: ANY, label: 'All' },
              ...areas.map((area) => ({
                value: area.id,
                label: area.name,
                area: areaOf(area).area,
                areaIcon: area.icon,
              })),
            ]}
            value={areaId ?? ANY}
            onChange={(id) => set({ areaId: id === ANY ? null : id })}
          />
        )}
        <Chips
          label="Sort by"
          options={SORTS}
          value={sort}
          onChange={(next) => set({ sort: next })}
        />
      </div>
    </Sheet>
  )
}
