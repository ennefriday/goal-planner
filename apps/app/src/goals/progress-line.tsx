import type { TimelineDay } from '@goalwren/data'
import { type Day, daysBetween } from '@goalwren/domain'
import { useState } from 'react'
import { linePoints } from './line-points'
import { Section } from './section'
import { dateWords } from './words'

const HEIGHT = 120

/** Saved daily progress as a line, once there are two days. A day's value holds until the next change. */
export function ProgressLine({ days, today }: { days: TimelineDay[]; today: Day }) {
  const [at, setAt] = useState<number>()
  const first = days[0]
  const last = days.at(-1)
  if (!first || !last || days.length < 2) return null

  const index = Math.min(at ?? days.length - 1, days.length - 1)
  const picked = days[index] ?? last
  const span = daysBetween(first.day, last.day)
  const x = (day: Day) => (daysBetween(first.day, day) / span) * 100
  const points = linePoints(days)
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
    <Section title="Over time">
      <p aria-hidden className="flex items-baseline justify-between gap-4 pb-1">
        <span>
          <span className="font-bold">{picked.percent}%</span>{' '}
          <span className="text-label text-muted">{dateWords(picked.day, today)}</span>
        </span>
        <span className="text-label text-muted">100%</span>
      </p>
      <div className="focus-ring-within relative rounded-sm">
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="block w-full overflow-visible"
          style={{ height: HEIGHT }}
        >
          <path d={`M0 100 ${points} V100 Z`} className="fill-area-tint" />
          <path
            d="M0 0 H100 M0 100 H100"
            className="stroke-1 stroke-line"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={points.replace('L', 'M')}
            className="fill-none stroke-2 stroke-ink"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden
          className="-translate-x-1/2 -translate-y-1/2 pointer-events-none absolute size-3.5 rounded-full border-2 border-ink bg-area ring-2 ring-bg"
          style={{ left: `${x(picked.day)}%`, top: `${100 - picked.percent}%` }}
        />
        {/* A slider over the line reads every day out, and gives the arrow keys and dragging for free. */}
        <input
          type="range"
          aria-label="Progress by day"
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
      <p aria-hidden className="flex justify-between pt-2 text-label text-muted">
        <span>{dateWords(first.day, today)}</span>
        <span>{dateWords(last.day, today)}</span>
      </p>
    </Section>
  )
}
