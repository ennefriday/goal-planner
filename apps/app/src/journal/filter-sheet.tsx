import type { EntryFilter } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { Button, Chips, Disclosure, Sheet } from '@goalwren/ui/components'
import { useState } from 'react'
import { MoodPicker } from '../check-in/moods'
import { BelongsTo, useBelongsWords } from '../links/belongs-to'
import { Clear, KINDS } from './details-sheet'

const ANY = 'any'
const GOALS = ['goals'] as const

type FilterSheetProps = {
  open: boolean
  onClose: () => void
  filter: EntryFilter
  onFilter: (filter: EntryFilter) => void
  /** How many entries the choice leaves. */
  found?: number
}

/** Which entries show. Each choice applies at once behind the sheet. */
export function FilterSheet({ open, onClose, filter, onFilter, found }: FilterSheetProps) {
  const { value: tags = [] } = useLive((data) => data.journal.tags(), [])
  const [goals, setGoals] = useState(false)
  const goal = filter.goalId ? ({ type: 'goals', id: filter.goalId } as const) : null
  const goalWords = useBelongsWords(goal, GOALS)
  const set = (change: EntryFilter) => onFilter({ ...filter, ...change })
  const any = Object.values(filter).some(Boolean)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <Button onClick={onClose}>
            {found === undefined
              ? 'Done'
              : found === 0
                ? 'No entries match'
                : `Show ${found} ${found === 1 ? 'entry' : 'entries'}`}
          </Button>
          {any && (
            <Button variant="quiet" onClick={() => onFilter({})}>
              Clear filters
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-6 pb-5">
        {tags.length > 0 && (
          <Chips
            label="Tag"
            options={[
              { value: ANY, label: 'Any' },
              ...tags.map(({ id, name }) => ({ value: id, label: name })),
            ]}
            value={filter.tagId ?? ANY}
            onChange={(id) => set({ tagId: id === ANY ? undefined : id })}
          />
        )}
        <div>
          <div className="mb-2 flex min-h-6 items-center justify-between">
            <span aria-hidden className="font-semibold text-label">
              Mood
            </span>
            {filter.mood && (
              <Clear label="Clear the mood" onClear={() => set({ mood: undefined })} />
            )}
          </div>
          <div className="rounded-lg bg-surface p-1.5">
            <MoodPicker
              label="Mood"
              value={filter.mood ?? null}
              onChange={(mood) => set({ mood })}
            />
          </div>
        </div>
        <Chips
          label="Kind"
          options={[{ value: ANY, label: 'Any' }, ...KINDS]}
          value={filter.kind ?? ANY}
          onChange={(kind) =>
            set({ kind: kind === ANY ? undefined : (kind as EntryFilter['kind']) })
          }
        />
      </div>
      <Disclosure
        label="Goal"
        value={goal ? goalWords : 'Any'}
        open={goals}
        onToggle={() => setGoals(!goals)}
      >
        <BelongsTo value={goal} types={GOALS} onChange={(next) => set({ goalId: next?.id })} />
      </Disclosure>
    </Sheet>
  )
}
