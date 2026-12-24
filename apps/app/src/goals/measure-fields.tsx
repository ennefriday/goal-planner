import { SegmentedControl, TextField } from '@goalwren/ui/components'
import type { GoalForm } from './form'

const WAYS = [
  { value: 'steps', label: 'Its steps' },
  { value: 'number', label: 'A number' },
  { value: 'manual', label: 'By hand' },
] as const

const HELP: Record<GoalForm['measure'], string> = {
  steps: 'It fills in as you finish its tasks and milestones.',
  number: 'It fills in as your number gets closer to the target.',
  manual: 'You set the percentage yourself.',
}

type MeasureFieldsProps = {
  form: GoalForm
  set: (change: Partial<GoalForm>) => void
  errors: Record<string, string>
}

export function MeasureFields({ form, set, errors }: MeasureFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="How to measure it"
        hideLabel
        options={WAYS}
        value={form.measure}
        onChange={(measure) => set({ measure })}
      />
      <p className="text-label text-muted">{HELP[form.measure]}</p>
      {form.measure === 'number' && (
        <div className="flex flex-wrap gap-4 *:min-w-0 *:flex-1 *:basis-24">
          <TextField
            label="From"
            inputMode="decimal"
            placeholder="0"
            value={form.start}
            onChange={(event) => set({ start: event.target.value })}
            error={errors.numberStart}
          />
          <TextField
            label="To"
            inputMode="decimal"
            placeholder="500"
            value={form.target}
            onChange={(event) => set({ target: event.target.value })}
            error={errors.numberTarget}
          />
          <TextField
            label="Unit"
            placeholder="km, books, kg"
            autoCapitalize="none"
            value={form.unit}
            onChange={(event) => set({ unit: event.target.value })}
            error={errors.numberUnit}
          />
        </div>
      )}
    </div>
  )
}
