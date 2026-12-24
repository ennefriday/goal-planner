import type { HabitSummary } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import type { Day, WeekStart } from '@goalwren/domain'
import {
  AreaIcon,
  Button,
  cx,
  EmptyState,
  ErrorState,
  Glide,
  IconButton,
  Loading,
  SegmentedControl,
  Skeleton,
  Streak,
} from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowDownUp, ArrowUp, Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { showProblem } from '../problem'
import { Screen } from '../shell/screen'
import { AddButton, FloatingAdd, useAddHabit } from './add-habit'
import { areaOf } from './area'
import { planWords, restWords, streakWords } from './habit-words'
import { WeekSquares } from './squares'

const FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'ended', label: 'Ended' },
  { value: 'archived', label: 'Archived' },
] as const
type Filter = (typeof FILTERS)[number]['value']

const NOTHING: Record<Filter, string> = {
  active: 'No active habits.',
  paused: 'No paused habits.',
  ended: 'No ended habits.',
  archived: 'No archived habits.',
}

const filterOf = ({ habit, status }: HabitSummary): Filter =>
  habit.archivedAt ? 'archived' : status

/** Every habit. `beside` is true while one of them is open next to the list. */
export function HabitList({ beside }: { beside: boolean }) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value: habits, error } = useLive(
    async (data) =>
      (await Promise.all([data.habits.list(), data.habits.list({ archived: true })])).flat(),
    [tries],
  )
  const { value: profile } = useLive((data) => data.profile.get(), [])
  const [filter, setFilter] = useState<Filter>('active')
  const [ordering, setOrdering] = useState(false)
  const { add, sheet } = useAddHabit()

  const shown = habits?.filter((item) => filterOf(item) === filter) ?? []
  const canOrder = filter === 'active' && shown.length > 1
  const arrange = canOrder && ordering

  return (
    <>
      <Screen
        title="Habits"
        beside={beside}
        waiting={!error && !habits}
        action={
          habits &&
          habits.length > 0 && (
            <div className={cx('flex items-center gap-2', !beside && '-mr-2.5 desk:mr-0')}>
              {canOrder && (
                <IconButton
                  icon={arrange ? Check : ArrowDownUp}
                  label={arrange ? 'Done with the order' : 'Change the order'}
                  aria-pressed={arrange}
                  onClick={() => setOrdering(!ordering)}
                />
              )}
              {!beside && <AddButton onClick={add} />}
            </div>
          )
        }
      >
        {error ? (
          <ErrorState title="Your habits couldn’t open" onRetry={() => setTries(tries + 1)}>
            Nothing is lost. They are still on this device.
          </ErrorState>
        ) : !habits || !today ? (
          <Loading>
            <div className="flex flex-col gap-2.5">
              <Skeleton shape="row" />
              <Skeleton shape="row" />
              <Skeleton shape="row" />
            </div>
          </Loading>
        ) : habits.length === 0 ? (
          <EmptyState
            action={
              <Button icon={Plus} onClick={add}>
                Add a habit
              </Button>
            }
          >
            Start with one small habit.
          </EmptyState>
        ) : (
          <div className="pb-20 desk:pb-0">
            <div className="max-w-md pb-2">
              <SegmentedControl
                label="Show"
                hideLabel
                options={FILTERS}
                value={filter}
                onChange={setFilter}
              />
            </div>
            {shown.length > 0 ? (
              <Lines
                habits={shown}
                today={today}
                weekStart={profile?.weekStart ?? 'monday'}
                ordering={arrange}
              />
            ) : (
              <p className="py-6 text-muted">{NOTHING[filter]}</p>
            )}
          </div>
        )}
      </Screen>
      {!beside && !arrange && habits && habits.length > 0 && <FloatingAdd onClick={add} />}
      {sheet}
    </>
  )
}

type LinesProps = { habits: HabitSummary[]; today: Day; weekStart: WeekStart; ordering: boolean }

function Lines({ habits, today, weekStart, ordering }: LinesProps) {
  const data = useData()
  const ids = habits.map(({ habit }) => habit.id)
  const move = (index: number, by: 1 | -1) => {
    const [id = ''] = ids.slice(index, index + 1)
    const next = ids.toSpliced(index, 1).toSpliced(index + by, 0, id)
    data.habits.setOrder(next).catch(showProblem)
  }
  return (
    <Glide by={String(ids)}>
      <ul aria-label="Your habits">
        {habits.map((item, index) => (
          <li
            key={item.habit.id}
            data-glide={item.habit.id}
            className="flex flex-wrap items-center border-line not-first:border-t"
          >
            <div className="@container min-w-0 flex-1 basis-40">
              <HabitLine item={item} today={today} weekStart={weekStart} brief={ordering} />
            </div>
            {ordering && (
              <div className="-mr-2.5 ml-auto flex">
                <IconButton
                  icon={ArrowUp}
                  label={`Move ${item.habit.name} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                />
                <IconButton
                  icon={ArrowDown}
                  label={`Move ${item.habit.name} down`}
                  disabled={index === habits.length - 1}
                  onClick={() => move(index, 1)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Glide>
  )
}

type LineProps = Omit<LinesProps, 'habits' | 'ordering'> & {
  item: HabitSummary
  /** Only the name, while the order is being changed. */
  brief?: boolean
}

export function HabitLine({ item, today, weekStart, brief }: LineProps) {
  const { area, areaName, areaIcon } = areaOf(item.area)
  return (
    <Link
      to="/habits/$id"
      params={{ id: item.habit.id }}
      data-area={area}
      className={cx(
        'pressable -mx-2 gap-x-3 gap-y-2 rounded-md px-2 py-3.5 aria-[current=page]:bg-surface',
        brief ? 'flex' : 'habit-line',
      )}
    >
      <span className="grid size-10 shrink-0 place-items-center self-start rounded-sm bg-area-tint [grid-area:icon]">
        <AreaIcon area={area} icon={areaIcon} label={areaName} />
      </span>
      <span className="min-w-0 [grid-area:name]">
        <span className="line-clamp-2 break-words font-bold leading-tight">{item.habit.name}</span>
        <span className="line-clamp-2 text-label text-muted">
          {restWords(item, today) ?? planWords(item, weekStart)}
        </span>
      </span>
      {!brief && (
        <span className="min-w-0 self-center [grid-area:week]">
          <WeekSquares week={item.week} />
        </span>
      )}
      {!brief && item.streak && item.streak.current > 0 && (
        <span className="@min-[20rem]:text-right self-center font-semibold text-label [grid-area:streak]">
          <Streak count={item.streak.current}>{streakWords(item.streak)}</Streak>
        </span>
      )}
    </Link>
  )
}
