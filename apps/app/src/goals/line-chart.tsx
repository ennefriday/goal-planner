import type { TimelineDay } from '@goalwren/data'
import { type Day, daysBetween, type Period } from '@goalwren/domain'
import { cx } from '@goalwren/ui/components'
import { useState } from 'react'
import './line-chart.css'
import { linePoints } from './line-points'
import { dateWords } from './words'

type LineChartProps = {
  /** The days on which it changed, oldest first. */
  days: readonly TimelineDay[]
  today: Day
  /** Read aloud. */
  label: string
  /** The time it is drawn over, when that is more than the days themselves. */
  period?: Period
  /** One of many: lower, without the dates under it, and it draws itself in. */
  small?: boolean
}

/** Progress as a line. A day's value holds until the next change. Needs a `data-area` around it. */
export function LineChart({ days, today, label, period, small }: LineChartProps) {
  const [at, setAt] = useState<number>()
  const first = days[0]
  const last = days.at(-1)
  if (!first || !last) return null
  const { start, end } = period ?? { start: first.day, end: last.day }
  const span = daysBetween(start, end)
  if (span < 1) return null

  const index = Math.min(at ?? days.length - 1, days.length - 1)
  const picked = days[index] ?? last
  const x = (day: Day) => (daysBetween(start, day) / span) * 100
  const points = linePoints(days, { start, end })
  const words = `${dateWords(picked.day, today)}, ${picked.percent}%`

  /** The day whose value holds under the pointer. */
  const follow = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect()
    const share = ((event.clientX - box.left) / box.width) * 100
    setAt(
      Math.max(
        0,
        days.findLastIndex(({ day }) => x(day) <= share + 0.5),
      ),
    )
  }

  return (
    <div>
      <p aria-hidden className="flex items-baseline justify-between gap-4 pb-1">
        <span>
          <span className="font-bold">{picked.percent}%</span>{' '}
          <span className="text-label text-muted">{dateWords(picked.day, today)}</span>
        </span>
        {!small && <span className="text-label text-muted">100%</span>}
      </p>
      <div className="focus-ring-within relative rounded-sm">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={cx('block w-full overflow-visible', small ? 'h-18' : 'h-30')}
        >
          <g className={cx(small && 'line-drawn')}>
            <path d={`M${x(first.day)} 100 ${points} V100 Z`} className="fill-area-tint" />
            <path
              d={points.replace('L', 'M')}
              className="fill-none stroke-2 stroke-ink"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
          <path
            d={small ? 'M0 100 H100' : 'M0 0 H100 M0 100 H100'}
            className="stroke-1 stroke-line"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden
          className={cx(
            '-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute size-3.5 rounded-full border-2 border-ink bg-area ring-2 ring-bg',
            small && 'line-dot',
          )}
          style={{ left: `${x(picked.day)}%`, top: `${100 - picked.percent}%` }}
        />
        {/* A slider over the line reads every day out, and gives the arrow keys and dragging for free. */}
        <input
          type="range"
          aria-label={label}
          aria-valuetext={words}
          min={0}
          max={days.length - 1}
          value={index}
          onChange={(event) => setAt(Number(event.target.value))}
          onPointerMove={follow}
          onPointerLeave={() => setAt(undefined)}
          className="absolute inset-0 size-full cursor-crosshair touch-pan-y opacity-0"
        />
      </div>
      {!small && (
        <p aria-hidden className="flex justify-between pt-2 text-label text-muted">
          <span>{dateWords(start, today)}</span>
          <span>{dateWords(end, today)}</span>
        </p>
      )}
    </div>
  )
}
