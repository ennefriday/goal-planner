import { cx, Roll } from '@goalwren/ui/components'
import { ClockAlert } from 'lucide-react'
import type { Line } from './words'

/** The small line under a name. What is overdue stands out by its icon and weight, not by a colour. */
export function SmallLine({ line, strong }: { line: Line; strong?: boolean }) {
  const { overdue, text } = line
  if (!overdue && !text) return null
  return (
    <span className={cx('block break-words text-label', !strong && 'text-muted')}>
      {overdue && (
        <span className="font-bold text-ink">
          <ClockAlert
            aria-hidden
            className="mr-1 inline size-[1.15em] align-[-0.2em]"
            strokeWidth={2.4}
          />
          {overdue}
        </span>
      )}
      {overdue && text && ' · '}
      {text && <Roll>{text}</Roll>}
    </span>
  )
}
