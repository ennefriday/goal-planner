import { useLive, useToday } from '@goalwren/data/react'
import { addDays, type Day, nextWeek } from '@goalwren/domain'
import { Chips, IconButton, type Option } from '@goalwren/ui/components'
import { X } from 'lucide-react'
import { Picker } from './picker'

type DateFieldsProps = {
  date: Day | null
  time: string | null
  onChange: (change: { dueDate?: Day | null; dueTime?: string | null }) => void
  errors?: Record<string, string>
}

/** The days people mean most often, any other date, and a time once there is a date. */
export function DateFields({ date, time, onChange, errors = {} }: DateFieldsProps) {
  const today = useToday()
  const { value: profile } = useLive((data) => data.profile.get(), [])
  if (!today || !profile) return null
  const monday = nextWeek(today, profile.weekStart)
  const options: Option<string>[] = [
    { value: today, label: 'Today' },
    { value: addDays(today, 1), label: 'Tomorrow' },
    // On the last day of the week, tomorrow is next week.
    ...(monday === addDays(today, 1) ? [] : [{ value: monday, label: 'Next week' }]),
    { value: '', label: 'No date' },
  ]
  return (
    <div className="flex flex-col gap-4">
      <Chips
        label="Day"
        hideLabel
        options={options}
        value={date ?? ''}
        onChange={(day) => onChange({ dueDate: day || null })}
      />
      <div className="flex flex-wrap items-end gap-x-2 gap-y-4">
        <div className="min-w-0 flex-1 basis-40">
          <Picker
            type="date"
            label="Date"
            min="1900-01-01"
            max="2199-12-31"
            stored={date}
            onPick={(dueDate) => onChange({ dueDate })}
            error={errors.dueDate}
          />
        </div>
        {date && (
          <div className="flex min-w-0 flex-1 basis-40 items-end">
            <div className="min-w-0 flex-1">
              <Picker
                type="time"
                label="Time"
                stored={time}
                onPick={(dueTime) => onChange({ dueTime })}
                error={errors.dueTime}
              />
            </div>
            {time && (
              <div className="-mr-2.5 pb-1">
                <IconButton
                  icon={X}
                  label="Remove the time"
                  onClick={() => onChange({ dueTime: null })}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
