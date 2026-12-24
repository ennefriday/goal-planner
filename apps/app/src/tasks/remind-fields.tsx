import {
  firstChosen,
  momentOf,
  momentParts,
  type RemindingTask,
  type RemindPlan,
  remindChoices,
  timeWords,
} from '@goalwren/domain'
import { Chips } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import type { MouseEvent } from 'react'
import { Picker } from './picker'
import { zone } from './remind'

const SWITCHED_OFF = {
  all: 'Notifications are off.',
  tasks: 'Task notifications are off.',
  morning: 'The morning notification is off.',
}

type RemindFieldsProps = {
  task: RemindingTask
  plan?: RemindPlan
  onChange: (change: Partial<Pick<RemindingTask, 'remind' | 'reminderAt'>>) => void
  error?: string
  /** Before the form is left for the settings. */
  onLeave?: (event: MouseEvent) => void
}

/** When a task reminds: the usual moment, a while before, a chosen one, or never. */
export function RemindFields({ task, plan, onChange, error, onLeave }: RemindFieldsProps) {
  const { value, options } = remindChoices(task, new Date(), zone())
  const chosen = task.reminderAt ? momentParts(new Date(task.reminderAt), zone()) : null
  const pick = (part: { day?: string | null; time?: string | null }) => {
    const { day, time } = { ...(chosen ?? { day: null, time: '09:00' }), ...part }
    // A moment needs both, so an emptied field gets back what it had.
    if (day && time) onChange({ reminderAt: momentOf(day, time, zone()).toISOString() })
  }
  return (
    <div className="flex flex-col gap-4">
      <Chips
        label="Remind me"
        hideLabel
        options={options}
        value={value}
        onChange={(remind) =>
          onChange({
            remind: remind || null,
            ...(remind === 'chosen' && { reminderAt: firstChosen(task, new Date(), zone()) }),
          })
        }
      />
      {value === 'chosen' && (
        <div className="flex animate-unfold flex-wrap gap-x-2 gap-y-4">
          <div className="min-w-0 flex-1 basis-40">
            <Picker
              type="date"
              label="Reminder date"
              required
              min="1900-01-01"
              max="2199-12-31"
              stored={chosen?.day ?? null}
              onPick={(day) => pick({ day })}
            />
          </div>
          <div className="min-w-0 flex-1 basis-40">
            <Picker
              type="time"
              label="Reminder time"
              required
              stored={chosen?.time ?? null}
              onPick={(time) => pick({ time })}
              error={error}
            />
          </div>
        </div>
      )}
      {!error && plan?.kind === 'comes' && plan.held && (
        <p className="animate-fade-in text-label text-muted">
          In your quiet hours. It will come at {timeWords(plan.time)}.
        </p>
      )}
      {plan?.kind === 'switched-off' && (
        <p className="animate-fade-in text-label text-muted">
          {SWITCHED_OFF[plan.by]}{' '}
          <Link
            to="/settings/reminders"
            onClick={onLeave}
            className="pressable -my-3 inline-block rounded-sm py-3 font-bold text-ink underline decoration-2 underline-offset-4"
          >
            Open settings
          </Link>
        </p>
      )}
    </div>
  )
}
