import type { EntryStart } from '@goalwren/data'
import { type Day, dayWords } from '@goalwren/domain'
import { Button, Disclosure, SegmentedControl, Sheet, TextField } from '@goalwren/ui/components'
import { useEffect, useState } from 'react'
import { MoodPicker } from '../check-in/moods'
import { BelongsTo, useBelongsWords } from '../links/belongs-to'
import { TagPicker } from './tag-picker'

export interface Details {
  day: Day
  mood: number | null
  kind: 'daily' | 'reflection'
  goalId: string | null
  tagIds: string[]
}

export const KINDS = [
  { value: 'daily', label: 'Daily' },
  { value: 'reflection', label: 'Reflection' },
] as const

const GOALS = ['goals'] as const

type DetailsSheetProps = {
  open: boolean
  onClose: () => void
  details: Details
  onChange: (patch: EntryStart) => void
}

/** Everything about an entry that isn't its text. All of it is optional, and each choice is saved at once. */
export function DetailsSheet({ open, onClose, details, onChange }: DetailsSheetProps) {
  const { day, mood, kind, goalId, tagIds } = details
  const [part, setPart] = useState<'goal' | 'date' | null>(null)
  const goal = goalId ? ({ type: 'goals', id: goalId } as const) : null
  const goalWords = useBelongsWords(goal, GOALS)
  const toggle = (name: 'goal' | 'date') => setPart(part === name ? null : name)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Details"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="flex flex-col gap-6 pb-5">
        <div>
          <div className="mb-2 flex min-h-6 items-center justify-between">
            <span aria-hidden className="font-semibold text-label">
              Mood
            </span>
            {mood !== null && (
              <Clear label="Clear the mood" onClear={() => onChange({ mood: null })} />
            )}
          </div>
          <div className="rounded-lg bg-surface p-1.5">
            <MoodPicker label="Mood" value={mood} onChange={(next) => onChange({ mood: next })} />
          </div>
        </div>
        <TagPicker chosen={tagIds} onChange={(next) => onChange({ tagIds: next })} />
        <SegmentedControl
          label="Kind"
          options={KINDS}
          value={kind}
          onChange={(next) => onChange({ kind: next })}
        />
      </div>
      <Disclosure
        label="Goal"
        value={goal ? goalWords : 'None'}
        open={part === 'goal'}
        onToggle={() => toggle('goal')}
      >
        <BelongsTo
          value={goal}
          types={GOALS}
          onChange={(next) => onChange({ goalId: next?.id ?? null })}
        />
      </Disclosure>
      <Disclosure
        label="Date"
        value={dayWords(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
        open={part === 'date'}
        onToggle={() => toggle('date')}
      >
        <DateField day={day} onChange={(next) => onChange({ day: next })} />
      </Disclosure>
    </Sheet>
  )
}

/** Small and at the edge, but its tap area is full size. */
export const Clear = ({ label, onClear }: { label: string; onClear: () => void }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClear}
    className="pressable -my-3 -mr-2 min-h-11 rounded-sm px-2 font-bold text-label underline decoration-2 underline-offset-4"
  >
    Clear
  </button>
)

/** While a date is half typed the field says it is empty, and that is not a date to save. */
function DateField({ day, onChange }: { day: Day; onChange: (day: Day) => void }) {
  const [typed, setTyped] = useState(day)
  useEffect(() => setTyped(day), [day])
  const wrong = typed !== '' && (typed < '1900-01-01' || typed > '2199-12-31')
  return (
    <TextField
      type="date"
      label="Date of this entry"
      min="1900-01-01"
      max="2199-12-31"
      required
      value={typed}
      error={wrong ? 'Choose a date between 1900 and 2199' : undefined}
      onChange={(event) => {
        const next = event.target.value
        setTyped(next)
        if (next && next >= '1900-01-01' && next <= '2199-12-31') onChange(next)
      }}
      onBlur={() => setTyped(day)}
    />
  )
}
