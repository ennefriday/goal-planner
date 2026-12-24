import type { HabitTime } from '@goalwren/data'
import { Button, FieldError, IconButton, TextField } from '@goalwren/ui/components'
import { Plus, X } from 'lucide-react'
import { useQuietWords } from '../reminders/quiet-words'
import { nextTime } from './form'

type TimeFieldsProps = {
  times: HabitTime[]
  onChange: (times: HabitTime[]) => void
  errors: Record<string, string>
  /** At most one time. */
  single?: boolean
}

/** None, one or several times of day. */
export function TimeFields({ times, onChange, errors, single }: TimeFieldsProps) {
  const quietWords = useQuietWords()
  return (
    <div className="flex flex-col items-start gap-4">
      {times.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the time itself changes while it is typed
        <div key={index} className="flex w-full items-start gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              type="time"
              label={times.length === 1 ? 'Time' : `Time ${index + 1}`}
              value={item.time}
              onChange={(event) =>
                onChange(times.with(index, { ...item, time: event.target.value }))
              }
              help={quietWords(item.time)}
              error={errors[`times.${index}.time`]}
            />
          </div>
          {/* Beside the field, below its label. */}
          <div className="pt-[calc(var(--text-label)*1.3+0.75rem)]">
            <IconButton
              icon={X}
              label={times.length === 1 ? 'Remove time' : `Remove time ${index + 1}`}
              onClick={() => onChange(times.toSpliced(index, 1))}
            />
          </div>
        </div>
      ))}
      {errors.times && <FieldError>{errors.times}</FieldError>}
      {!(single && times.length > 0) && (
        <Button variant="quiet" icon={Plus} onClick={() => onChange([...times, nextTime(times)])}>
          {times.length ? 'Another time' : 'Add a time'}
        </Button>
      )}
    </div>
  )
}
