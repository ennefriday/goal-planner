import type { DayOverview } from '@goalwren/data'
import {
  type Day,
  dayByKey,
  dayWords,
  glanceWords,
  longDate,
  type Span,
  type WeekStart,
  weekdayName,
  weekdaysFrom,
  weeksOf,
} from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import {
  type CSSProperties,
  type KeyboardEvent,
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { areaOf } from '../habits/area'
import { useChooseOrPut, useDayTarget, useIsMoving } from './move-tasks'
import { useSwipe } from './use-swipe'

type DaysProps = {
  span: Span
  weekStart: WeekStart
  today: Day
  chosen: Day
  /** Undefined until they are read. The days themselves are there at once. */
  glances: DayOverview[] | undefined
  onChoose: (day: Day) => void
  onStep: (by: 1 | -1) => void
}

/** The mosaic of a month, or the strip of a week. One stop for the Tab key, and arrows from day to day. */
export function Days({ span, weekStart, today, chosen, glances, onChoose, onStep }: DaysProps) {
  const grid = useRef<HTMLTableElement>(null)
  /** Keys moved the choice, so the focus goes along, also into another month. */
  const byKey = useRef(false)
  const swipe = useSwipe(onStep)
  const chooseOrPut = useChooseOrPut(onChoose)
  const from = useSide(span)
  const isMoving = useIsMoving()

  useEffect(() => {
    if (!byKey.current) return
    byKey.current = false
    grid.current?.querySelector<HTMLElement>(`[data-day="${chosen}"]`)?.focus()
  }, [chosen])

  // What the finger pulled away is gone, and the next one begins in its place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it runs when another week or month is shown
  useLayoutEffect(() => {
    grid.current?.style.removeProperty('--drag')
  }, [span.start])

  const press = (event: KeyboardEvent) => {
    const next = dayByKey(event.key, chosen, weekStart)
    const page = { PageUp: -1, PageDown: 1 }[event.key] as 1 | -1 | undefined
    if (!next && !page) return
    event.preventDefault()
    byKey.current = true
    if (next) onChoose(next)
    else if (page) onStep(page)
  }

  const glanceOf = new Map(glances?.map((glance) => [glance.day, glance]))
  const hasShades = glances?.some(({ day, shade }) => day < today && shade !== null)
  const names = weekdaysFrom(weekStart)
  return (
    <div
      className={cx(
        '-mx-2.5 overflow-x-clip [overflow-clip-margin:0.75rem] desk:mx-0',
        // From far down a long day, a task still finds the days.
        isMoving &&
          'max-desk:sticky max-desk:top-0 max-desk:z-10 max-desk:bg-bg max-desk:pt-[max(0.5rem,env(safe-area-inset-top))] max-desk:pb-2',
      )}
    >
      <table
        ref={grid}
        // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: a table with keys of its own is a grid
        role="grid"
        aria-label={dayWords(span.start, { month: 'long', year: 'numeric' })}
        onKeyDown={press}
        {...swipe}
        className="w-full touch-pan-y table-fixed border-collapse"
      >
        <thead>
          <tr>
            {names.map((name) => (
              <th
                key={name}
                scope="col"
                className="p-0 pb-1.5 text-center font-semibold text-label text-muted"
              >
                <span aria-hidden>{weekdayName(name, 'narrow')}</span>
                <span className="sr-only">{weekdayName(name, 'long')}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          key={`${span.unit} ${span.start}`}
          className="calendar-days"
          style={{ '--from': `${from * 15}%` } as CSSProperties}
        >
          {weeksOf(span, weekStart).map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((day, index) => (
                <td key={names[index]} className="p-0.5">
                  {day && (
                    <DayTile
                      day={day}
                      today={today}
                      isChosen={day === chosen}
                      glance={glanceOf.get(day)}
                      onChoose={chooseOrPut}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hasShades && <Legend />}
    </div>
  )
}

/** Where another month or week comes in from: 1 is the right, -1 the left, 0 when the view changed. */
function useSide(span: Span): number {
  const [last, setLast] = useState({ span, from: 0 })
  if (last.span.unit !== span.unit) setLast({ span, from: 0 })
  else if (last.span.start !== span.start) {
    setLast({ span, from: span.start > last.span.start ? 1 : -1 })
  }
  return last.from
}

/** How a tile looks: the shade of a day that has passed. Today and later are pale. */
export const shadeFor = (day: Day, today: Day, glance: DayOverview | undefined) =>
  glance && day < today ? (glance.shade ?? 'blank') : undefined

type DayTileProps = {
  day: Day
  today: Day
  isChosen: boolean
  glance: DayOverview | undefined
  onChoose: (day: Day) => void
}

const DayTile = memo(function DayTile({ day, today, isChosen, glance, onChoose }: DayTileProps) {
  const { setNodeRef, look } = useDayTarget(day)
  const isToday = day === today
  return (
    <button
      ref={setNodeRef}
      type="button"
      data-day={day}
      data-shade={shadeFor(day, today, glance)}
      data-look={look}
      tabIndex={isChosen ? 0 : -1}
      aria-pressed={isChosen}
      aria-current={isToday ? 'date' : undefined}
      aria-label={glance ? glanceWords(glance, today) : longDate(day, today)}
      onClick={() => onChoose(day)}
      className={cx(
        'calendar-day pressable flex min-h-13 desk:min-h-16 w-full flex-col items-center justify-center gap-0.5 rounded-md pt-1 pb-1.5 text-label',
        isToday && 'inset-ring-2 inset-ring-ink',
      )}
    >
      <span
        className={cx(
          'relative isolate grid size-[1.875rem] place-items-center',
          isToday ? 'font-extrabold' : 'font-semibold',
          isChosen && 'calendar-chosen',
        )}
      >
        {Number(day.slice(8))}
      </span>
      <DayMarks day={day} today={today} glance={glance} />
    </button>
  )
})

/** Under the number: a check when all was done, or up to three marks in the colours of what is due. */
export function DayMarks({ day, today, glance }: Omit<DayTileProps, 'isChosen' | 'onChoose'>) {
  if (day < today && glance?.shade === 3) {
    return <Check aria-hidden className="size-3 animate-fade-in" strokeWidth={4} />
  }
  return (
    <span aria-hidden className="flex h-3 items-center gap-[3px]">
      {glance?.marks.map((mark, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: marks have no name of their own
          key={index}
          data-area={areaOf(mark).area}
          className="size-1.75 animate-fade-in rounded-[2px] bg-area"
        />
      ))}
    </span>
  )
}

/** What the shades mean, by the two ends of them. */
const Legend = () => (
  <p
    aria-hidden
    className="flex items-center justify-end gap-1 px-1 pt-2 text-label text-muted desk:px-0.5"
  >
    <span className="mr-0.5">Habits: none</span>
    {[0, 1, 2, 3].map((shade) => (
      <span
        key={shade}
        data-shade={shade}
        className="calendar-day relative size-3.5 rounded-[4px]"
      />
    ))}
    <span className="ml-0.5">all done</span>
  </p>
)
