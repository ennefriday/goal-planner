import type { YearWall } from '@goalwren/data'
import { AreaIcon, cx, Sheet } from '@goalwren/ui/components'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Check, ChevronDown, LayoutGrid } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { areaOf } from '../habits/area'
import { LiveBlock } from './block'
import type { BlockProps } from './blocks'
import { YearTiles } from './year-tiles'

/** One small tile for every day, for all habits together or for one. */
export function YearBlock({ span, today }: BlockProps) {
  const { habit } = useSearch({ from: '/progress' })
  // Another week or month looks at the same 53 weeks.
  const year = span.unit === 'year' ? span.start : 'recent'
  return (
    <LiveBlock
      title="The year"
      counted="Each shade is how much of a day’s planned habits was done: none, up to half, more than half or all. A dot is a day with nothing planned."
      read={(data) => data.progress.year(span, habit)}
      deps={[year, today, habit]}
      height={24}
      empty={({ habits }) =>
        habits.length === 0 &&
        (year === 'recent' || span.end >= today
          ? 'Each day you do your habits fills a tile here.'
          : 'Nothing from this time.')
      }
    >
      {(wall) => (
        <div className="flex flex-col gap-4">
          <Chooser wall={wall} />
          <YearTiles key={wall.period.start} wall={wall} />
        </div>
      )}
    </LiveBlock>
  )
}

/** All habits, or one of them. */
function Chooser({ wall: { habits, chosen } }: { wall: YearWall }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate({ from: '/progress' })
  const choose = (habit: string | undefined) => {
    setOpen(false)
    void navigate({ search: (now) => ({ ...now, habit }), replace: true })
  }
  if (habits.length < 2) return null
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="pressable flex min-h-11 max-w-full items-center gap-2 self-start rounded-sm bg-surface px-3 text-left font-semibold"
      >
        <Face habit={chosen} />
        <span className="line-clamp-2 min-w-0 break-words py-1 leading-tight">
          {chosen?.habit.name ?? 'All habits'}
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-muted" strokeWidth={2.2} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Show">
        <ul className="-mx-2 pb-4">
          <Choice isChosen={!chosen} onChoose={() => choose(undefined)}>
            <Face habit={null} />
            All habits
          </Choice>
          {habits.map((item) => (
            <Choice
              key={item.habit.id}
              isChosen={item.habit.id === chosen?.habit.id}
              onChoose={() => choose(item.habit.id)}
            >
              <Face habit={item} />
              <span className="min-w-0 break-words">{item.habit.name}</span>
            </Choice>
          ))}
        </ul>
      </Sheet>
    </>
  )
}

function Face({ habit }: { habit: YearWall['chosen'] }) {
  if (!habit) {
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-sm bg-ink text-bg">
        <LayoutGrid aria-hidden className="size-4" strokeWidth={2.4} />
      </span>
    )
  }
  const { area, areaIcon } = areaOf(habit.area)
  return (
    <span
      data-area={area}
      className="grid size-7 shrink-0 place-items-center rounded-sm bg-area text-on-area"
    >
      <AreaIcon area={area} icon={areaIcon} size="sm" />
    </span>
  )
}

type ChoiceProps = { isChosen: boolean; onChoose: () => void; children: ReactNode }

const Choice = ({ isChosen, onChoose, children }: ChoiceProps) => (
  <li>
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onChoose}
      className={cx(
        'pressable flex min-h-13 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left font-semibold',
        isChosen && 'bg-surface',
      )}
    >
      {children}
      {isChosen && <Check aria-hidden className="ml-auto size-5 shrink-0" strokeWidth={2.6} />}
    </button>
  </li>
)
