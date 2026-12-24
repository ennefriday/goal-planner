import type { HabitDetails } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import type { Day, WeekStart } from '@goalwren/domain'
import {
  AreaIcon,
  Button,
  buttonClass,
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  Roll,
  Skeleton,
  Streak,
} from '@goalwren/ui/components'
import { Link, useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft, Flag, Link2, Pencil } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { showProblem } from '../problem'
import { goalPath } from '../search/paths'
import { Screen } from '../shell/screen'
import { Actions, WakeButton } from './actions'
import { areaOf } from './area'
import { parentOf } from './form'
import { HabitSheet } from './habit-sheet'
import { planWords, restWords, streakCount } from './habit-words'
import { Month } from './month'

/** One habit: its plan, how it is going, and its days. */
export function HabitPage({ id }: { id: string }) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value: details, error } = useLive((data) => data.habits.get(id), [id, tries])
  const { value: profile } = useLive((data) => data.profile.get(), [])
  if (error) {
    return (
      <Screen title="Habit" bar={<Bar />}>
        <ErrorState title="This habit couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. It is still on this device.
        </ErrorState>
      </Screen>
    )
  }
  if (details === null) return <Missing id={id} />
  if (!details || !today || !profile) {
    return (
      <Screen title="Habit" bar={<Bar />} waiting>
        <Loading>
          <div className="flex flex-col gap-4">
            <Skeleton shape="tile" />
            <Skeleton shape="tile" />
          </div>
        </Loading>
      </Screen>
    )
  }
  return <Habit details={details} today={today} weekStart={profile.weekStart} />
}

/** The phone's line above the title: Back, and Edit at the other end. */
function Bar({ children }: { children?: ReactNode }) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  return (
    <div className="-mx-2.5 flex justify-between pb-2 beside:hidden">
      <IconButton
        icon={ArrowLeft}
        label="Back"
        onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/habits' }))}
      />
      {children}
    </div>
  )
}

type HabitProps = { details: HabitDetails; today: Day; weekStart: WeekStart }

function Habit({ details, today, weekStart }: HabitProps) {
  const [editing, setEditing] = useState({ open: false, key: 0 })
  const edit = () => setEditing({ open: true, key: editing.key + 1 })
  const { habit, streak, consistency } = details
  const { area, areaName, areaIcon } = areaOf(details.area)
  const resting = habit.archivedAt ? 'Archived' : restWords(details, today)
  return (
    <Screen
      narrow
      title={habit.name}
      bar={
        <Bar>
          {!habit.archivedAt && (
            <span className="desk:hidden">
              <IconButton icon={Pencil} label="Edit" onClick={edit} />
            </span>
          )}
        </Bar>
      }
      action={
        !habit.archivedAt && (
          <span className="hidden desk:block">
            <Button variant="quiet" icon={Pencil} onClick={edit}>
              Edit
            </Button>
          </span>
        )
      }
      line={
        <div data-area={area} className="flex flex-col gap-1 pt-2 pb-2">
          <p>{planWords(details, weekStart)}</p>
          <p className="flex items-center gap-1.5 text-label text-muted">
            <AreaIcon area={area} icon={areaIcon} size="sm" />
            {areaName}
          </p>
          <BelongsLine details={details} />
        </div>
      }
    >
      <div data-area={area} className="flex flex-col gap-6 pb-20">
        {resting && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-pad-md">
            <p className="font-semibold">{resting}</p>
            <WakeButton details={details} />
          </div>
        )}
        <dl className="flex flex-wrap gap-x-4 gap-y-3 rounded-lg bg-area-tint p-pad-md">
          <Figure name="Streak" value={streakCount(streak, 'current')} streak={streak?.current} />
          <Figure name="Best" value={streakCount(streak, 'best')} />
          <Figure
            name="Last 30 days"
            value={consistency[30] === null ? '–' : `${consistency[30]}%`}
          />
        </dl>
        <Month details={details} today={today} weekStart={weekStart} />
        <Actions details={details} today={today} />
      </div>
      <HabitSheet
        key={editing.key}
        details={details}
        open={editing.open}
        onClose={() => setEditing({ ...editing, open: false })}
      />
    </Screen>
  )
}

/** The goal the habit works towards, and what sits between the two. */
function BelongsLine({ details }: { details: HabitDetails }) {
  const { habit, goal } = details
  const parent = parentOf(habit)
  const { value: linked } = useLive(
    async (d) => (parent && parent.type !== 'goals' ? d.habits.linked(parent) : null),
    [parent?.type, parent?.id],
  )
  if (!goal && !linked) return null
  const Icon = goal ? Flag : Link2
  return (
    <p className="-my-1.5 flex min-h-11 items-center gap-1.5 text-label text-muted">
      <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2} />
      <span className="min-w-0 break-words">
        {linked && `${linked.title}${goal ? ' · ' : ''}`}
        {goal && (
          <Link
            to={goalPath(goal.id)}
            className="inline-block py-3 font-semibold text-ink underline underline-offset-2"
          >
            {goal.title}
          </Link>
        )}
      </span>
    </p>
  )
}

type FigureProps = { name: string; value: string; streak?: number }

const Figure = ({ name, value, streak }: FigureProps) => (
  <div className="flex min-w-fit flex-1 flex-col-reverse">
    <dt className="text-label">{name}</dt>
    <dd className="font-extrabold text-title">
      {streak ? <Streak count={streak}>{value}</Streak> : <Roll>{value}</Roll>}
    </dd>
  </div>
)

/** An address without a habit: deleted, or never there. */
function Missing({ id }: { id: string }) {
  const data = useData()
  const { value: trashed } = useLive(
    async (d) => (await d.trash.list()).find((item) => item.table === 'habits' && item.id === id),
    [id],
  )
  return (
    <Screen title={trashed?.name ?? 'Habit not found'} bar={<Bar />}>
      <EmptyState
        action={
          trashed ? (
            <Button onClick={() => void data.trash.restore('habits', id).catch(showProblem)}>
              Restore habit
            </Button>
          ) : (
            <Link to="/habits" className={buttonClass()}>
              See your habits
            </Link>
          )
        }
      >
        {trashed ? 'This habit is in the trash.' : 'It may have been deleted.'}
      </EmptyState>
    </Screen>
  )
}
