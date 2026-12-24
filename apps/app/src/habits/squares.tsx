import type { DayMark, Mark } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Check, Pause } from 'lucide-react'

/** Colours of a day's square. Solid is earned: only a done day gets it, always with a tick. */
export const SQUARE: Record<Mark, string> = {
  done: 'bg-area text-on-area',
  missed: 'bg-area-tint',
  open: 'bg-area-tint',
  free: '',
  paused: 'bg-surface text-muted',
  none: '',
}

/** What the square says to someone who can't see it. */
export const MARK_WORDS: Record<Mark, string> = {
  done: 'done',
  missed: 'missed',
  open: 'not done yet',
  free: 'nothing planned',
  paused: 'paused',
  none: '',
}

export function MarkIcon({ mark }: { mark: Mark }) {
  if (mark === 'done') return <Check aria-hidden className="size-4" strokeWidth={3.2} />
  if (mark === 'paused') return <Pause aria-hidden className="size-3.5" strokeWidth={2.6} />
  return null
}

/** The last seven days, today at the end. Put it inside an element with a `data-area`. */
export function WeekSquares({ week }: { week: DayMark[] }) {
  const count = (wanted: Mark) => week.filter(({ mark }) => mark === wanted).length
  const [done, missed] = [count('done'), count('missed')]
  return (
    <span className="flex gap-1">
      <span className="sr-only">
        Last seven days: {done} done{missed > 0 && `, ${missed} missed`}.
      </span>
      {week.map(({ day, mark }) => (
        <span
          key={day}
          aria-hidden
          className={cx(
            // They shrink when large text leaves them little room.
            'grid aspect-square min-h-0 w-6 min-w-0 shrink place-items-center rounded-sm',
            SQUARE[mark],
            mark === 'open' && 'inset-ring-2 inset-ring-control',
          )}
        >
          <span className="grid w-2/3 [&>svg]:size-full empty:hidden">
            <MarkIcon mark={mark} />
          </span>
          {(mark === 'free' || mark === 'none') && (
            <span
              className={cx('size-1 rounded-full', mark === 'free' ? 'bg-control' : 'bg-line')}
            />
          )}
        </span>
      ))}
    </span>
  )
}
