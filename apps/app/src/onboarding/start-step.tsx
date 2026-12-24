import type { DayPlan } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { timeWords } from '@goalwren/domain'
import { Button, Tile } from '@goalwren/ui/components'
import { useEffect, useRef, useState } from 'react'
import { areaOf } from '../habits/area'
import { useKept } from '../kept'
import { useTicks } from '../today/ticks'
import { Step } from './step'
import type { StepProps } from './welcome'

/** The tick is seen before the screen fills. A second tap in that time takes it back. */
const MOMENT = 900

/** "Start now?" The habit is the same tile as on Today, and the tick is a real one. */
export function StartStep(props: StepProps) {
  const today = useToday()
  const { value } = useLive(async (data) => (today ? data.day(today) : undefined), [today])
  const plan = useKept(value)
  // A new day is another plan, and drops the taps of the last one.
  return plan ? <Start key={plan.day} {...props} plan={plan} /> : null
}

function Start({ now, move, plan, problem }: StepProps & { plan: DayPlan }) {
  const { items, tap } = useTicks(plan)
  const item = items.find(({ habit }) => habit.id === now.habit.id)
  const done = item?.state === 'done'
  const [fresh, setFresh] = useState(false)
  const tile = useRef<HTMLDivElement>(null)

  /** The middle of the tile, for the colour to run out from. */
  const goOn = () => {
    const box = tile.current?.getBoundingClientRect()
    move(1, box && { x: box.left + box.width / 2, y: box.top + box.height / 2 })
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the tick starts the clock
  useEffect(() => {
    if (!fresh || !done) return
    const timer = setTimeout(goOn, MOMENT)
    return () => clearTimeout(timer)
  }, [fresh, done])

  return (
    <Step
      question="Start now?"
      onNext={goOn}
      onBack={() => move(-1)}
      problem={problem}
      footer={
        <Button wide type="submit" variant={done ? 'primary' : 'quiet'}>
          {done ? 'Next' : 'Later today'}
        </Button>
      }
    >
      <p className="text-pretty text-muted">Two minutes count. Tap it when it’s done.</p>
      {item && (
        <div
          ref={tile}
          data-area={areaOf(item.area).area}
          data-on={(fresh && done) || undefined}
          className="first-tick min-h-60 max-h-96 flex-1"
        >
          <Tile
            {...areaOf(item.area)}
            name={item.habit.name}
            time={item.times[0] && timeWords(item.times[0].time)}
            state={done ? 'done' : 'todo'}
            onToggle={() => {
              setFresh(true)
              void tap(item)
            }}
          />
        </div>
      )}
    </Step>
  )
}
