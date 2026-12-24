import type { Schedule, Weekday, WeekStart } from '@goalwren/domain'
import { weekdayName, weekdaysFrom } from '@goalwren/domain'
import { Chips, FieldError, NumberField } from '@goalwren/ui/components'
import type { RhythmForm } from './form'

const RHYTHMS: { value: Schedule['type']; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Chosen days' },
  { value: 'weekly', label: 'Times a week' },
  { value: 'monthly', label: 'Times a month' },
  { value: 'every_n_days', label: 'Every few days' },
]

const SETS: Record<'weekdays' | 'weekends', Weekday[]> = {
  weekdays: [1, 2, 3, 4, 5],
  weekends: [0, 6],
}
const SET_OPTIONS = [
  { value: 'weekdays', label: 'Weekdays' },
  { value: 'weekends', label: 'Weekends' },
] as const

type RhythmFieldsProps = {
  form: RhythmForm
  set: (change: Partial<RhythmForm>) => void
  errors: Record<string, string>
  weekStart: WeekStart
}

/** How often: one of five rhythms, and what that rhythm needs to know. */
export function RhythmFields({ form, set, errors, weekStart }: RhythmFieldsProps) {
  const { rhythm, weekdays } = form
  const isSet = (days: Weekday[]) => String(weekdays.toSorted()) === String(days)
  return (
    <div className="flex flex-col gap-4">
      <Chips
        label="How often"
        hideLabel
        options={RHYTHMS}
        value={rhythm}
        onChange={(next) => set({ rhythm: next })}
      />
      {rhythm === 'weekdays' && (
        <>
          <Chips
            multiple
            equal
            label="Days"
            options={weekdaysFrom(weekStart).map((day) => ({
              value: String(day),
              label: weekdayName(day, 'short'),
            }))}
            value={weekdays.map(String)}
            onChange={(days) => set({ weekdays: days.map((day) => Number(day) as Weekday) })}
          />
          {errors['schedule.weekdays'] && <FieldError>{errors['schedule.weekdays']}</FieldError>}
          <Chips
            label="Shortcuts"
            hideLabel
            options={SET_OPTIONS}
            value={isSet(SETS.weekdays) ? 'weekdays' : isSet(SETS.weekends) ? 'weekends' : null}
            onChange={(name) => set({ weekdays: SETS[name] })}
          />
        </>
      )}
      {rhythm === 'weekly' && (
        <NumberField
          label="Times a week"
          min={1}
          max={7}
          value={form.perWeek}
          onChange={(perWeek) => set({ perWeek })}
          error={errors['schedule.timesPerPeriod']}
        />
      )}
      {rhythm === 'monthly' && (
        <NumberField
          label="Times a month"
          min={1}
          max={31}
          value={form.perMonth}
          onChange={(perMonth) => set({ perMonth })}
          error={errors['schedule.timesPerPeriod']}
        />
      )}
      {rhythm === 'every_n_days' && (
        <NumberField
          label="Days between"
          help="With 3, it comes back on every third day."
          min={1}
          max={366}
          value={form.everyDays}
          onChange={(everyDays) => set({ everyDays })}
          error={errors['schedule.everyNDays']}
        />
      )}
    </div>
  )
}
