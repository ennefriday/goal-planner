import { QUIET_DEFAULT, type QuietHours, timeWords } from '@goalwren/domain'
import { FieldError, Switch } from '@goalwren/ui/components'
import { Moon } from 'lucide-react'
import { useState } from 'react'
import { TimeChip } from './time-chip'
import type { ChangeSettings } from './use-notify-settings'

type QuietHoursProps = { quiet: QuietHours | null; setQuiet: ChangeSettings['setQuiet'] }

/** From when until when nothing comes. Switched on again, it has the times it had before. */
export function QuietHoursSetting({ quiet, setQuiet }: QuietHoursProps) {
  const [last, setLast] = useState(quiet ?? QUIET_DEFAULT)
  // The same time twice can't be saved. It stays on the screen until it is put right.
  const [refused, setRefused] = useState<QuietHours>()
  const shown = quiet && (refused ?? quiet)
  const change = (part: Partial<QuietHours>) => {
    const next = { ...(shown ?? last), ...part }
    if (next.from === next.to) return setRefused(next)
    setRefused(undefined)
    setQuiet(next)
  }
  return (
    <div>
      <Switch
        icon={Moon}
        label="Quiet hours"
        help={
          quiet
            ? `What’s due then waits until ${timeWords(quiet.to)}`
            : 'Hold everything until morning'
        }
        checked={!!quiet}
        onChange={(on) => {
          if (quiet) setLast(quiet)
          setRefused(undefined)
          setQuiet(on ? last : null)
        }}
      />
      {shown && (
        <div className="flex animate-unfold flex-col gap-2 pt-1 pb-2 pl-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-semibold">
            <span className="flex flex-wrap items-center gap-x-3">
              <span aria-hidden>From</span>
              <TimeChip
                label="Quiet from"
                value={shown.from}
                onChange={(from) => change({ from })}
                invalid={!!refused}
              />
            </span>
            <span className="flex flex-wrap items-center gap-x-3">
              <span aria-hidden>to</span>
              <TimeChip
                label="Quiet until"
                value={shown.to}
                onChange={(to) => change({ to })}
                invalid={!!refused}
              />
            </span>
          </div>
          {refused && <FieldError>Choose two different times.</FieldError>}
        </div>
      )}
    </div>
  )
}
