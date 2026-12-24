import { cx } from '@goalwren/ui/components'
import { ClockAlert } from 'lucide-react'
import type { Line } from './words'

/** The small line under a name. What is overdue stands out by its icon and weight, not by a colour. */
export function SmallLine({ line, strong }: { line: Line; strong?: boolean }) {
  if (!line.text) return null
  return (
    <span
      className={cx(
        'block break-words text-label',
        line.overdue ? 'font-bold text-ink' : strong ? 'font-semibold' : 'text-muted',
      )}
    >
      {line.overdue && (
        <ClockAlert
          aria-hidden
          className="mr-1 inline size-[1.15em] align-[-0.2em]"
          strokeWidth={2.4}
        />
      )}
      {line.text}
    </span>
  )
}
