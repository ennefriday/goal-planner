import { type Day, type Period, partWords, type SpanUnit } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { useId, useState } from 'react'

export type Bar = Period & { value: number }

type BarsProps = {
  /** What is counted. Read aloud, not shown. */
  label: string
  /** The time they fill. A week has a bar for each day, a month for each week, a year for each month. */
  unit: SpanUnit
  bars: readonly Bar[]
  today: Day
  /** The exact number in words, such as "5 done". */
  words: (value: number) => string
}

/**
 * One number over time. Touch a bar, point at it or use the arrow keys, and it says exactly how many. They are radio
 * buttons underneath, so a keyboard needs one stop for all of them, and a screen reader reads the chart as a list.
 */
export function Bars({ label, unit, bars, today, words }: BarsProps) {
  const name = useId()
  const [over, setOver] = useState<Day>()
  const [chosen, setChosen] = useState<Day>()
  const shown = bars.find(({ start }) => start === (over ?? chosen))
  const top = Math.max(1, ...bars.map(({ value }) => value))
  // The number on the highest bar gives all of them their scale.
  const highest = bars.findLast(({ value }) => value === top)
  const middleOf = (bar: Bar) => ((bars.indexOf(bar) + 0.5) / bars.length) * 100

  const textOf = (bar: Bar) => {
    const { full } = partWords(bar, unit, today)
    return `${full}${isOpen(bar, today) ? ' so far' : ''}, ${words(bar.value)}`
  }
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div aria-hidden className="relative h-8 text-label">
        {shown ? (
          // It leans towards the middle, so that it never leaves the chart.
          <p
            className="absolute bottom-1 max-w-full truncate rounded-sm bg-primary px-2.5 py-1 font-semibold text-on-primary"
            style={{ left: `${middleOf(shown)}%`, transform: `translateX(-${middleOf(shown)}%)` }}
          >
            {textOf(shown)}
          </p>
        ) : (
          highest && (
            <p
              className="absolute bottom-1 -translate-x-1/2 font-bold"
              style={{ left: `${middleOf(highest)}%` }}
            >
              {highest.value.toLocaleString()}
            </p>
          )
        )}
      </div>
      <div className="flex">
        {bars.map((bar, index) => {
          const { start, value } = bar
          const open = isOpen(bar, today)
          const ahead = start > today
          return (
            <div
              // The first bar stays the first in another week, and grows or shrinks to its new height.
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              key={index}
              className="focus-ring-within relative flex min-w-0 flex-1 flex-col items-center rounded-sm"
            >
              {!ahead && (
                <input
                  type="radio"
                  name={name}
                  aria-label={textOf(bar)}
                  checked={chosen === start}
                  onChange={() => setChosen(start)}
                  onPointerEnter={({ pointerType }) => pointerType === 'mouse' && setOver(start)}
                  onPointerLeave={() => setOver(undefined)}
                  onFocus={() => setChosen(start)}
                  onBlur={() => setChosen(undefined)}
                  className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
                />
              )}
              <span
                aria-hidden
                className="flex h-32 w-full justify-center overflow-hidden border-line border-b"
              >
                <span
                  className={cx(
                    'h-full w-3/5 max-w-6 transition-[transform,opacity] duration-(--time-reward) ease-out',
                    value === 0 ? 'opacity-0' : shown && shown !== bar && 'opacity-35',
                  )}
                  style={{ transform: `translateY(${100 - (value / top) * 100}%)` }}
                >
                  <span
                    className={cx(
                      'fill block h-full animate-bar-grow rounded-t-sm',
                      open ? 'inset-ring-2 inset-ring-ink bg-surface' : 'bg-ink',
                    )}
                    style={{ animationDelay: `${index * 25}ms` }}
                  />
                </span>
              </span>
              <span
                aria-hidden
                className={cx(
                  'pt-1.5 pb-1 text-label',
                  open ? 'font-extrabold text-ink' : 'font-semibold text-muted',
                )}
              >
                {partWords(bar, unit, today).short}
              </span>
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

const isOpen = ({ start, end }: Period, today: Day) => start <= today && today <= end
