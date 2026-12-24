import type { HabitProgress, HabitsProgress } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { countWords, type Streak } from '@goalwren/domain'
import { AreaIcon, Button, Streak as Flame, ProgressBar, Roll } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { memo, useState } from 'react'
import { areaOf } from '../habits/area'
import { streakWords } from '../habits/habit-words'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'

/** As many as fit a phone's screen. */
const FEW = 6

/** How much of its plan each habit kept, the best first. */
export function HabitsBlock({ span, today }: BlockProps) {
  const [all, setAll] = useState(false)
  return (
    <LiveBlock
      title="Habits"
      counted="The planned days that were done, of those that have ended. Paused days are left out, and a habit of so many times a week or month counts once its week or month is over. Streaks are as of today."
      read={(data) => data.progress.habits(span)}
      deps={[span.start, span.unit, today]}
      height={34}
      empty={(value) => value.habits.length === 0 && nothingIn(value, 'Your habits show up here.')}
      line={({ percent }) =>
        percent !== null && (
          <>
            <span className="font-semibold text-ink">
              <Roll>{`${percent}%`}</Roll>
            </span>{' '}
            of what was planned
          </>
        )
      }
    >
      {(value) => (
        <>
          <Lists progress={value} most={all ? undefined : FEW} />
          {value.habits.length > FEW && (
            <div>
              <Button variant="quiet" onClick={() => setAll(!all)}>
                {all ? 'Show fewer' : `Show all ${value.habits.length}`}
              </Button>
            </div>
          )}
        </>
      )}
    </LiveBlock>
  )
}

type ListsProps = { progress: HabitsProgress; most: number | undefined }

/** Those with a percentage, and then those for which it is too early. */
const Lists = memo(function Lists({ progress, most }: ListsProps) {
  const { percent, today } = progress
  const habits = progress.habits.slice(0, most)
  // A streak can go back for years, so the list doesn't wait for it.
  const { value: streaks } = useLive((data) => data.progress.streaks(), [today])
  const rows = (items: HabitProgress[]) => (
    <ul className="-my-1.5 grid grid-cols-1 gap-x-10 desk:grid-cols-2">
      {items.map((item) => (
        <li key={item.habit.id} className="@container min-w-0">
          <HabitRow item={item} streak={streaks ? streaks.get(item.habit.id) : 'waiting'} />
        </li>
      ))}
    </ul>
  )
  const known = habits.filter((item) => item.percent !== null)
  const unsure = habits.filter((item) => item.percent === null)
  return (
    <>
      {known.length > 0 && rows(known)}
      {unsure.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold text-label text-muted">
            {percent !== null && known.length === 0
              ? 'Too little to say about each one yet'
              : 'Too little to say yet'}
          </h3>
          {rows(unsure)}
        </div>
      )}
    </>
  )
})

type HabitRowProps = { item: HabitProgress; streak: Streak | 'waiting' | undefined }

function HabitRow({ item: { habit, area: category, percent }, streak }: HabitRowProps) {
  const { area, areaName, areaIcon } = areaOf(category)
  return (
    <Link
      to="/habits/$id"
      params={{ id: habit.id }}
      data-area={area}
      className="pressable -mx-2 flex @max-[12rem]:flex-col gap-3 rounded-md px-2 py-3"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-area-tint">
        <AreaIcon area={area} icon={areaIcon} label={areaName} />
      </span>
      <span className="@container flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="line-clamp-2 break-words font-bold leading-tight">{habit.name}</span>
        {percent !== null && <ProgressBar label="Kept" value={percent} area={area} />}
        {streak === 'waiting' && <span className="text-label">{'\u00a0'}</span>}
        {streak && streak !== 'waiting' && streak.best > 0 && (
          <span className="flex flex-wrap gap-x-3 font-semibold text-label">
            {streak.current > 0 && <Flame count={streak.current}>{streakWords(streak)}</Flame>}
            <span className="text-muted">
              {streak.current === streak.best
                ? 'Your best'
                : `Best: ${countWords(streak.best, streak.unit)}`}
            </span>
          </span>
        )}
      </span>
    </Link>
  )
}
