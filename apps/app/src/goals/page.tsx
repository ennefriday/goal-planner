import type { GoalDetails } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { countdownWords, type Day, dayWords } from '@goalwren/domain'
import {
  AreaIcon,
  Button,
  buttonClass,
  EmptyState,
  ErrorState,
  FloatingButton,
  IconButton,
  Loading,
  Skeleton,
  useColourFade,
} from '@goalwren/ui/components'
import { Link, useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft, ClockAlert, Ellipsis, Pencil, Plus } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { areaOf } from '../habits/area'
import { showProblem } from '../problem'
import { Screen } from '../shell/screen'
import { Steps } from '../steps/steps'
import { FirstStep, useAddStep } from './add-step'
import type { Part } from './form'
import { GoalMenu } from './goal-menu'
import { GoalSheet } from './goal-sheet'
import { History } from './history'
import { LinkedHabits } from './linked-habits'
import { Next } from './next'
import { ProgressLine } from './progress-line'
import { ProgressPanel } from './progress-panel'
import { RestNote } from './rest-note'
import { Section } from './section'
import { useGoalChanges } from './use-goal-changes'
import { isLate, lookOf, STATUS } from './words'

/** One goal: how far it is, what comes next, and everything under it. */
export function GoalPage({ id }: { id: string }) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value: details, error } = useLive((data) => data.goals.details(id), [id, tries])
  if (error) {
    return (
      <Screen title="Goal" bar={<Bar />}>
        <ErrorState title="This goal couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. It is still on this device.
        </ErrorState>
      </Screen>
    )
  }
  if (details === null) return <Missing id={id} />
  if (!details || !today) {
    return (
      <Screen title="Goal" bar={<Bar />} waiting>
        <Loading>
          <div className="flex flex-col gap-4">
            <Skeleton shape="tile" />
            <Skeleton shape="tile" />
          </div>
        </Loading>
      </Screen>
    )
  }
  return <Goal details={details} today={today} />
}

/** The line above the title: Back on a phone, and what can be done with the goal at the other end. */
function Bar({ children }: { children?: ReactNode }) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  return (
    <div className="-mx-2.5 flex min-h-11 items-center justify-between pb-2">
      <span className="beside:invisible">
        <IconButton
          icon={ArrowLeft}
          label="Back"
          onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/goals' }))}
        />
      </span>
      <span className="flex items-center gap-1">{children}</span>
    </div>
  )
}

const DATE = { day: 'numeric', month: 'long', year: 'numeric' } as const

function Goal({ details, today }: { details: GoalDetails; today: Day }) {
  const { goal, counts } = details
  const { id } = goal
  const { area, areaName, areaIcon } = areaOf(details.area)
  const body = useColourFade<HTMLDivElement>(area)
  const look = lookOf(goal)
  const [editing, setEditing] = useState<{ open: boolean; key: number; part?: Part }>({
    open: false,
    key: 0,
  })
  const [menu, setMenu] = useState(false)
  const changes = useGoalChanges(details, today)
  const steps = useAddStep(id)

  const edit = (part?: Part) => setEditing({ open: true, key: editing.key + 1, part })
  const hasSteps = counts.plans + counts.milestones + counts.tasks > 0
  const isEmpty = !hasSteps && counts.habits === 0
  const canAdd = !goal.archivedAt && goal.status !== 'completed' && goal.status !== 'cancelled'
  // A goal that got somewhere without steps doesn't need to be asked for one.
  const asksFirst = isEmpty && look === 'open' && !details.progress

  return (
    <>
      <Screen
        narrow
        title={goal.title}
        bar={
          <Bar>
            {canAdd && !asksFirst && (
              <span className="mr-1 hidden desk:block">
                <Button icon={Plus} onClick={steps.ask}>
                  Add
                </Button>
              </span>
            )}
            {!goal.archivedAt && <IconButton icon={Pencil} label="Edit" onClick={() => edit()} />}
            <IconButton icon={Ellipsis} label="Goal actions" onClick={() => setMenu(true)} />
          </Bar>
        }
        line={
          <div className="flex flex-col gap-1.5 pt-2 pb-2">
            {goal.why && <p className="whitespace-pre-line text-pretty">{goal.why}</p>}
            <p className="flex flex-wrap items-center gap-x-1.5 text-label text-muted">
              <AreaIcon area={area} icon={areaIcon} size="sm" />
              {areaName}
              {/* A goal that rests or is done says so further down. */}
              {look === 'open' && (
                <>
                  <span aria-hidden>·</span>
                  {STATUS[goal.status]}
                </>
              )}
            </p>
            {goal.targetDate && look !== 'done' && (
              <p className="text-label">
                <span className="text-muted">By {dayWords(goal.targetDate, DATE)}</span>
                {look === 'open' && (
                  <span className="font-bold">
                    {' · '}
                    {isLate(goal, today) && (
                      <ClockAlert
                        aria-hidden
                        className="mr-1 inline size-4 align-[-0.15em]"
                        strokeWidth={2.4}
                      />
                    )}
                    {countdownWords(goal.targetDate, today)}
                  </span>
                )}
              </p>
            )}
          </div>
        }
      >
        <div
          ref={body}
          data-area={area}
          data-glide-scope
          className="relative flex flex-col gap-8 pb-20"
        >
          <RestNote goal={goal} changes={changes} />
          <ProgressPanel details={details} today={today} onComplete={changes.complete} />
          {asksFirst && <FirstStep onChoose={steps.add} />}
          <Next details={details} today={today} onOpenTask={steps.openTask} />
          {hasSteps && (
            <Section title="Steps">
              <Steps of={{ type: 'goals', id }} onOpenTask={steps.openTask} />
            </Section>
          )}
          <LinkedHabits habits={details.habits} />
          <ProgressLine days={details.timeline} today={today} />
          {goal.notes && (
            <Section
              title="Notes"
              action={
                !goal.archivedAt && (
                  <IconButton icon={Pencil} label="Edit notes" onClick={() => edit('notes')} />
                )
              }
            >
              <p className="max-w-[70ch] whitespace-pre-wrap break-words">{goal.notes}</p>
            </Section>
          )}
          <History goalId={id} today={today} />
        </div>
      </Screen>
      {canAdd && !asksFirst && <FloatingButton icon={Plus} label="Add" onClick={steps.ask} />}
      {steps.sheets}
      <GoalSheet
        key={editing.key}
        goal={goal}
        part={editing.part}
        open={editing.open}
        onClose={() => setEditing({ ...editing, open: false })}
      />
      <GoalMenu
        goal={goal}
        changes={changes}
        onEdit={() => edit()}
        open={menu}
        onClose={() => setMenu(false)}
      />
      {changes.sheets}
    </>
  )
}

/** An address without a goal: deleted, or never there. */
function Missing({ id }: { id: string }) {
  const data = useData()
  const { value: trashed } = useLive(
    async (d) => (await d.trash.list()).find((item) => item.table === 'goals' && item.id === id),
    [id],
  )
  return (
    <Screen title={trashed?.name ?? 'Goal not found'} bar={<Bar />}>
      <EmptyState
        action={
          trashed ? (
            <Button onClick={() => void data.trash.restore('goals', id).catch(showProblem)}>
              Restore goal
            </Button>
          ) : (
            <Link to="/goals" className={buttonClass()}>
              See your goals
            </Link>
          )
        }
      >
        {trashed ? 'This goal is in the trash.' : 'It may have been deleted.'}
      </EmptyState>
    </Screen>
  )
}
