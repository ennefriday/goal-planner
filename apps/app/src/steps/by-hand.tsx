import type { Row } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { Tick } from '@goalwren/ui/components'
import { useId, useState } from 'react'
import { showProblem } from '../problem'
import { useStatus } from './change'

/** A milestone without tasks: tick it, or say how far it is. Needs a `data-area` around it. */
export function ByHand({ milestone }: { milestone: Row<'milestones'> }) {
  const { tickMilestone } = useStatus()
  const done = milestone.status === 'completed'
  return (
    <div className="flex flex-col gap-3">
      <div className="[--tick-fill:var(--area)] [--tick-on:var(--on-area)]">
        <Tick
          label={done ? 'Done' : 'Mark as done'}
          checked={done}
          onChange={() => void tickMilestone(milestone, 0)}
        />
      </div>
      {!done && <Percent key={milestone.manualProgress} milestone={milestone} />}
    </div>
  )
}

function Percent({ milestone: { id, manualProgress } }: { milestone: Row<'milestones'> }) {
  const { milestones } = useData()
  const saved = Math.round(manualProgress ?? 0)
  const [value, setValue] = useState(saved)
  const field = useId()
  const save = () => {
    if (value !== saved) milestones.update(id, { manualProgress: value }).catch(showProblem)
  }
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={field} className="font-semibold text-label">
          How far are you?
        </label>
        <output htmlFor={field} className="font-extrabold text-title">
          {value}%
        </output>
      </div>
      <div className="relative">
        <span
          aria-hidden
          className="absolute inset-x-0 top-4.5 h-2 overflow-hidden rounded-full bg-area-tint"
        >
          <span
            className="fill block h-full rounded-full bg-area"
            style={{ transform: `translateX(${value - 100}%)` }}
          />
        </span>
        <input
          id={field}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          aria-valuetext={`${value}%`}
          onChange={(event) => setValue(Number(event.target.value))}
          onPointerUp={save}
          onKeyUp={save}
          onBlur={save}
          className="slider relative block w-full rounded-full"
        />
      </div>
    </div>
  )
}
