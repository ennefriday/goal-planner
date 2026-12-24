import type { WeekSummary } from '@goalwren/data'
import { addDays, dayWords } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import type { CSSProperties } from 'react'
import { areaOf } from '../habits/area'
import './week-mosaic.css'

const DAYS = [0, 1, 2, 3, 4, 5, 6]
/** The last tile has landed after about a second, however many there are. */
const LAST = 24
/** With more on one day the gaps get thinner, so that all of them still fit. */
const MANY = 24

/**
 * A week as a mosaic: one tile for each thing that was done, in the colour of its life area, stacked on its day. The
 * small one is only a picture. The large one has its numbers and names.
 */
export function WeekMosaic({ week, done, small }: WeekSummary & { small?: boolean }) {
  const columns = DAYS.map((index) => {
    const day = addDays(week.start, index)
    return { day, items: done.filter((item) => item.day === day) }
  })
  const most = Math.max(...columns.map(({ items }) => items.length))
  // As high as the highest day needs, with its number on top.
  const height = small ? undefined : `min(15rem, ${most * 30 + 32}px)`
  return (
    <ul
      aria-hidden={small || undefined}
      aria-label="Done on each day"
      className={cx('grid grid-cols-7', small ? 'h-14 w-24 gap-0.5' : 'gap-1.5')}
    >
      {columns.map(({ day, items }, column) => (
        <li key={day} className="flex min-w-0 flex-col items-center">
          <span className="sr-only">
            {dayWords(day, { weekday: 'long' })}, {items.length} done
          </span>
          <span
            aria-hidden
            style={{ height }}
            className={cx(
              'flex w-full flex-col-reverse',
              small ? 'h-14' : 'border-line border-b pb-1.5',
              most > MANY ? 'gap-px' : 'gap-0.5',
            )}
          >
            {items.map((item, row) => (
              <span
                key={`${item.kind} ${item.id}`}
                data-area={areaOf(item.area).area}
                style={{ '--at': Math.min(LAST, column * 2 + row) } as CSSProperties}
                className={cx(
                  'fill min-h-px w-full flex-1 bg-area',
                  small ? 'max-h-2 rounded-[2px]' : 'mosaic-tile max-h-7 rounded-sm',
                )}
              />
            ))}
            {!small && items.length > 0 && (
              <span className="text-center font-bold text-label">{items.length}</span>
            )}
          </span>
          {!small && (
            <span aria-hidden className="pt-1.5 font-semibold text-label text-muted">
              {dayWords(day, { weekday: 'narrow' })}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
