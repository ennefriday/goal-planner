import type { Area } from '../areas'
import { cx } from './cx'
import { Roll } from './roll'

type ProgressBarProps = {
  /** What is being measured. Read aloud, not shown. */
  label: string
  /** 0 to 100, or null when there is nothing to measure yet. */
  value: number | null
  /** Left out for a total, which is ink. */
  area?: Area
  /** Shown beside the bar in place of the percentage, such as "12 of 24 books". */
  text?: string
}

export function ProgressBar({ label, value, area, text }: ProgressBarProps) {
  if (value === null) {
    return (
      <p className="font-semibold text-label text-muted">
        <span className="sr-only">{label}: </span>
        No steps yet
      </p>
    )
  }
  const now = Math.round(Math.min(100, Math.max(0, value)))
  const words = text ?? `${now}%`
  return (
    <div data-area={area} className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={words}
        className={cx(
          'h-2 min-w-24 flex-1 overflow-hidden rounded-full',
          area ? 'bg-area-tint' : 'bg-surface',
        )}
      >
        <div
          className={cx(
            'fill h-full rounded-full transition-transform duration-(--time-reward) ease-out',
            area ? 'bg-area' : 'bg-ink',
          )}
          style={{ transform: `translateX(${now - 100}%)` }}
        />
      </div>
      <span aria-hidden className="min-w-[4ch] text-right font-bold text-label">
        <Roll>{words}</Roll>
      </span>
    </div>
  )
}
