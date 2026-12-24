import { Flame } from 'lucide-react'
import { useState } from 'react'
import { cx } from './cx'
import { Roll } from './roll'

type StreakProps = {
  count: number
  /** Such as "12 day streak". */
  children: string
}

/** A streak behind its flame, which flickers once when it grows. */
export function Streak({ count, children }: StreakProps) {
  const [last, setLast] = useState({ count, grew: 0 })
  if (count !== last.count) setLast({ count, grew: last.grew + Number(count > last.count) })
  return (
    <span
      // With large text in a narrow list there is no room for both on one line.
      className="@max-[10rem]:whitespace-normal whitespace-nowrap"
    >
      <Flame
        // A new key starts the flicker again.
        key={last.grew}
        aria-hidden
        className={cx(
          'mr-0.5 inline size-[1.15em] origin-bottom align-[-0.2em]',
          last.grew > 0 && 'animate-flicker',
        )}
        strokeWidth={2.4}
      />
      <Roll>{children}</Roll>
    </span>
  )
}
