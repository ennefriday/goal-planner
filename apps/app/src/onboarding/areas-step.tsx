import { useLive } from '@goalwren/data/react'
import { toggleArea } from '@goalwren/domain'
import { tapFeedback } from '@goalwren/platform/haptics'
import { AREA_NAMES, AREAS, type Area } from '@goalwren/ui/areas'
import { useState } from 'react'
import { Pick } from './pick'
import { HEADING, Step } from './step'
import type { StepProps } from './welcome'

/** "What do you want more of?" */
export function AreasStep({ now, edit, move, problem }: StepProps) {
  const { areas } = now
  const [full, setFull] = useState(false)
  // Someone who sees it again may have given an area another name.
  const { value: own = [] } = useLive((data) => data.categories.list(), [])
  const nameOf = (area: Area) =>
    own.find(({ isDefault, color }) => isDefault && color === area)?.name ?? AREA_NAMES[area]

  const pick = (area: Area) => {
    const next = toggleArea(areas, area)
    setFull(!next)
    if (!next) return
    tapFeedback()
    edit({ areas: next })
  }
  return (
    <Step
      question="What do you want more of?"
      onNext={areas.length > 0 ? () => move(1) : null}
      onSkip={() => move(1)}
      problem={problem}
    >
      <p role="status" className={full ? 'font-semibold' : 'text-muted'}>
        {full ? 'That’s three. Tap one to swap it.' : 'Pick up to three.'}
      </p>
      <ul
        aria-labelledby={HEADING}
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-[10px] desk:grid-cols-5"
      >
        {AREAS.map((area) => (
          <li key={area}>
            <Pick tall area={area} chosen={areas.includes(area)} onPick={() => pick(area)}>
              {nameOf(area)}
            </Pick>
          </li>
        ))}
      </ul>
    </Step>
  )
}
