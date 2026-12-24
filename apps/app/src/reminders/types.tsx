import { useLive } from '@goalwren/data/react'
import { type NotifySettings, type NotifyType, weekdayName } from '@goalwren/domain'
import { IconButton, SegmentedControl, Switch } from '@goalwren/ui/components'
import {
  CalendarRange,
  Flag,
  type LucideIcon,
  MoonStar,
  Repeat,
  SlidersHorizontal,
  SquareCheck,
  Sunrise,
} from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'
import { quietWords } from './quiet-words'
import { TimeChip } from './time-chip'
import type { ChangeSettings } from './use-notify-settings'

const FOLLOW_UPS = [
  { value: '0', label: 'No' },
  { value: '1', label: 'Once' },
  { value: '2', label: 'Twice' },
] as const
const WHEN = ['', '15 minutes later.', '15 and 45 minutes later.']

type TypesProps = {
  settings: NotifySettings
  update: ChangeSettings['update']
  /** The types that are switched off in this phone's own settings. */
  silenced: readonly NotifyType[]
}
const SILENCED = 'Off in your phone’s settings'

/** One line for each type: what it is, its time where it has one, and its switch. */
export function Types({ settings, update, silenced }: TypesProps) {
  const { value: profile } = useLive((data) => data.profile.get(), [])
  const { quiet, morning, deadlines } = settings

  type TimedType = 'morning' | 'evening' | 'review'
  const timeOf = (type: TimedType, label: string) => (
    <TimeChip
      label={`${label} time`}
      value={settings[type].time}
      onChange={(time) => update(type, { time })}
    />
  )
  const line = (
    type: 'tasks' | 'deadlines' | TimedType,
    icon: LucideIcon,
    label: string,
    help?: string,
    aside?: ReactNode,
  ) => (
    <li>
      <Switch
        icon={icon}
        label={label}
        help={settings[type].enabled && silenced.includes(type) ? SILENCED : help}
        aside={settings[type].enabled && aside}
        checked={settings[type].enabled}
        onChange={(enabled) => update(type, { enabled })}
      />
    </li>
  )
  // The last day of the week is the one before it starts.
  const lastDay = profile && weekdayName(profile.weekStart === 'sunday' ? 6 : 0, 'long')
  const timed = (type: TimedType, help?: string) =>
    (settings[type].enabled && quietWords(quiet, settings[type].time)) || help
  const alone = deadlines.enabled && !morning.enabled

  return (
    <ul aria-label="What comes" className="*:border-line *:border-t *:py-1.5 *:first:border-t-0">
      <Habits settings={settings} update={update} silenced={silenced} />
      {line('tasks', SquareCheck, 'Tasks', 'When they’re due')}
      {line(
        'morning',
        Sunrise,
        'Morning',
        timed('morning', 'What’s due today'),
        timeOf('morning', 'Morning'),
      )}
      {/* They share the morning's time, so it can still be changed here when that one is off. */}
      {line(
        'deadlines',
        Flag,
        'Deadlines',
        morning.enabled
          ? 'With the morning one'
          : alone
            ? quietWords(quiet, morning.time)
            : undefined,
        alone && timeOf('morning', 'Deadlines'),
      )}
      {line(
        'evening',
        MoonStar,
        'Evening check-in',
        timed('evening'),
        timeOf('evening', 'Evening check-in'),
      )}
      {line(
        'review',
        CalendarRange,
        'Weekly review',
        timed('review', lastDay && `On ${lastDay}`),
        timeOf('review', 'Weekly review'),
      )}
    </ul>
  )
}

/** The only type with more to choose. The rest of it stays closed until it is asked for. */
function Habits({ settings, update, silenced }: TypesProps) {
  const { habits, quiet } = settings
  const [asked, setAsked] = useState(false)
  const id = useId()
  const open = asked && habits.enabled
  const held = quietWords(quiet, habits.time)
  return (
    <li>
      <Switch
        icon={Repeat}
        label="Habits and routines"
        help={habits.enabled && silenced.includes('habits') ? SILENCED : 'At their own times'}
        aside={
          habits.enabled && (
            <IconButton
              icon={SlidersHorizontal}
              label="Habit options"
              aria-expanded={open}
              aria-controls={id}
              onClick={() => setAsked(!open)}
            />
          )
        }
        checked={habits.enabled}
        onChange={(enabled) => update('habits', { enabled })}
      />
      <div id={id} hidden={!open} className="animate-unfold pt-1 pb-4 pl-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pb-4">
          <div className="min-w-0 flex-1 basis-32">
            <p className="font-semibold text-label">Without a time</p>
            <p className="text-label text-muted">{held ?? 'One reminder, if any are open'}</p>
          </div>
          <div className="ml-auto">
            <TimeChip
              label="Time for habits without one"
              value={habits.time}
              onChange={(time) => update('habits', { time })}
            />
          </div>
        </div>
        <SegmentedControl
          label="Remind again if not done"
          options={FOLLOW_UPS}
          value={FOLLOW_UPS[habits.followUps]?.value ?? '2'}
          onChange={(value) => update('habits', { followUps: Number(value) })}
        />
        <p aria-live="polite" className="pt-2 text-label text-muted empty:hidden">
          {WHEN[habits.followUps]}
        </p>
      </div>
    </li>
  )
}
