import type { YearWall } from '@goalwren/data'
import {
  addDays,
  type Day,
  daysBetween,
  dayWords,
  numberWords,
  type WallLine,
  yearWall,
} from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { type KeyboardEvent, memo, type PointerEvent, useMemo, useState } from 'react'
import { areaOf } from '../habits/area'
import { useWidth } from './use-width'

/** Smaller than this, in pixels, a tile and its gap are hard to see and to hit. */
const LEAST = 13
/** As wide as the short name of a month gets. */
const LONG_MONTH = 'Sept'
const DATE = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const

type YearDay = YearWall['days'][number]

/** How each kind of day is drawn. The numbers are the steps of `Shade`. */
const ALL = ['fill-line', 'fill-ink/35', 'fill-ink/65', 'fill-ink']
type Look = 'blank' | 'ahead' | 'open' | string
function lookOf({ day, shade, mark }: YearDay, today: Day): Look {
  if (day > today) return 'ahead'
  if (mark === null) return shade === null ? (day === today ? 'open' : 'blank') : (ALL[shade] ?? '')
  if (mark === 'done') return 'fill-area'
  if (mark === 'missed') return 'fill-area-tint'
  return mark === 'open' ? 'open' : 'blank'
}

function wordsOf({ done, planned, mark }: YearDay): string {
  if (mark === 'done') return 'Done'
  if (mark === 'missed') return 'Not done'
  if (mark === 'open') return 'Not done yet'
  if (mark === 'paused') return 'Paused'
  if (mark !== null || planned === 0) return 'Nothing planned'
  return `${numberWords(done)} of ${numberWords(planned)} done`
}

/** Tap a tile for its day, or go there with the arrow keys: up and down by days, left and right by weeks. */
export function YearTiles({
  wall: { period, weekStart, today, days, chosen },
}: {
  wall: YearWall
}) {
  const [measure, width] = useWidth()
  const last = period.end < today ? period.end : today
  const [picked, setPicked] = useState(last)
  const [over, setOver] = useState<Day>()
  const [probe, name] = useWidth()
  const lines = useMemo(
    () => (width > 0 ? yearWall(period, weekStart, { width, tile: LEAST, name }) : []),
    [period, weekStart, width, name],
  )
  const byDay = useMemo(() => new Map(days.map((each) => [each.day, each])), [days])
  const day = over ?? picked
  const shown = byDay.get(day)

  const go = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowDown: 1,
      ArrowUp: -1,
      ArrowRight: 7,
      ArrowLeft: -7,
    }
    const by = steps[event.key]
    const next =
      event.key === 'Home' ? period.start : event.key === 'End' ? last : by && addDays(picked, by)
    if (!next) return
    event.preventDefault()
    if (next >= period.start && next <= last) setPicked(next)
  }
  /** The day under a finger or a mouse. */
  const dayAt = ({ target, clientX, clientY }: PointerEvent | React.MouseEvent) => {
    const drawn = (target as Element).closest<SVGElement>('[data-line]')
    const line = lines[Number(drawn?.dataset.line)]
    if (!drawn || !line) return undefined
    const { left, top, width: wide } = drawn.getBoundingClientRect()
    const size = wide / line.columns
    const [column, row] = [Math.floor((clientX - left) / size), Math.floor((clientY - top) / size)]
    const found = line.tiles.find((tile) => tile.column === column && tile.row === row)?.day
    return found && found <= last ? found : undefined
  }

  return (
    <div
      data-area={chosen ? areaOf(chosen.area).area : undefined}
      className="relative flex flex-col gap-3"
    >
      <span ref={probe} aria-hidden className="invisible absolute pr-1.5 text-label">
        {LONG_MONTH}
      </span>
      <div
        ref={measure}
        role="slider"
        tabIndex={0}
        aria-label="Day"
        aria-valuemin={0}
        aria-valuemax={daysBetween(period.start, last)}
        aria-valuenow={daysBetween(period.start, picked)}
        aria-valuetext={`${dayWords(picked, DATE)}, ${wordsOf(byDay.get(picked) ?? (days[0] as YearDay))}`}
        onKeyDown={go}
        onClick={(event) => setPicked(dayAt(event) ?? picked)}
        onPointerMove={(event) => {
          const found = dayAt(event)
          if (event.pointerType === 'mouse') setOver(found)
          else if (found) setPicked(found)
        }}
        onPointerLeave={() => setOver(undefined)}
        className="flex cursor-pointer touch-pan-y flex-col gap-3 rounded-sm"
      >
        {lines.map((line, index) => (
          <Line
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are places on the wall
            key={index}
            index={index}
            line={line}
            byDay={byDay}
            today={today}
            size={width / line.columns}
            name={name}
            // The others stay as they are while someone goes from day to day.
            picked={line.tiles.find((tile) => tile.day === day)}
          />
        ))}
      </div>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {shown && (
          <Link
            to="/calendar"
            search={{ on: day }}
            className="pressable -mx-2 flex min-h-11 items-center gap-1 rounded-sm px-2"
          >
            <span className="text-label">
              <span className="block font-bold text-ink">{dayWords(day, DATE)}</span>
              <span className="block text-muted">{wordsOf(shown)}</span>
            </span>
            <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={2.2} />
          </Link>
        )}
        <Key isOne={chosen !== null} />
      </div>
    </div>
  )
}

type LineProps = {
  index: number
  line: WallLine
  byDay: Map<Day, YearDay>
  today: Day
  /** Of a tile with its gap. */
  size: number
  /** The room of a month's name. */
  name: number
  /** The chosen day, if it is on this line. */
  picked: WallLine['tiles'][number] | undefined
}

const Line = memo(function Line({ index, line, byDay, today, size, name, picked }: LineProps) {
  const gap = Math.max(2, size * 0.14)
  const side = size - gap
  return (
    <div className="animate-rise-in" style={{ animationDelay: `${index * 60}ms` }}>
      <div aria-hidden className="relative h-6 text-label text-muted">
        {line.months.map(({ day, column }) => (
          <span
            key={day}
            className="absolute"
            style={
              (line.columns - column) * size < name
                ? { right: 0 }
                : { left: `${(column / line.columns) * 100}%` }
            }
          >
            {dayWords(day, { month: 'short' })}
          </span>
        ))}
      </div>
      <svg
        aria-hidden
        data-line={index}
        width="100%"
        viewBox={`0 0 ${size * line.columns} ${size * 7 - gap}`}
        className="block overflow-visible"
      >
        <rect width={size * line.columns} height={size * 7} fill="transparent" />
        {line.tiles.map(({ day, column, row }) => {
          const each = byDay.get(day)
          const look = each ? lookOf(each, today) : 'ahead'
          if (look === 'ahead') return null
          const [x, y] = [column * size, row * size]
          if (look === 'blank') {
            return (
              <circle
                key={day}
                cx={x + side / 2}
                cy={y + side / 2}
                r={Math.max(1, side * 0.1)}
                className="fill-control"
              />
            )
          }
          const open = look === 'open'
          const inset = open ? 1 : 0
          return (
            <rect
              key={day}
              x={x + inset}
              y={y + inset}
              width={side - inset * 2}
              height={side - inset * 2}
              rx={side * 0.28}
              className={cx(open ? 'fill-none stroke-2 stroke-control' : look)}
            />
          )
        })}
        {picked && (
          <rect
            x={-2}
            y={-2}
            width={side + 4}
            height={side + 4}
            rx={side * 0.28 + 2}
            className="fill-none stroke-2 stroke-ink transition-transform duration-(--time-tick) ease-out"
            style={{
              transform: `translate(${picked.column * size}px, ${picked.row * size}px)`,
            }}
          />
        )}
      </svg>
    </div>
  )
})

/** What the shades mean. */
const Key = ({ isOne }: { isOne: boolean }) => {
  const looks = isOne
    ? ['bg-area-tint', 'bg-area']
    : ['bg-line', 'bg-ink/35', 'bg-ink/65', 'bg-ink']
  return (
    <p className="flex items-center gap-1.5 text-label text-muted">
      {isOne ? 'Not done' : 'None'}
      <span aria-hidden className="flex gap-1">
        {looks.map((look) => (
          <span key={look} className={cx('size-3 rounded-[4px]', look)} />
        ))}
      </span>
      {isOne ? 'Done' : 'All'}
    </p>
  )
}
