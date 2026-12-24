import type { GoalDetails, MilestoneSummary } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { countdownWords, type Day } from '@goalwren/domain'
import { TickMark, toast } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Flag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { showProblem } from '../problem'
import { TaskRow } from '../tasks/task-row'
import { Section } from './section'

type Steps = GoalDetails['next']
type Step = Steps[number]

const idOf = (step: Step) => (step.type === 'task' ? step.item.task.id : step.item.milestone.id)

/** How long a step that was just done stays, so nothing jumps under the finger. */
const STAY = 1200

const asDone = (step: Step): Step =>
  step.type === 'task'
    ? { ...step, item: { ...step.item, task: { ...step.item.task, status: 'done' } } }
    : {
        ...step,
        item: { ...step.item, milestone: { ...step.item.milestone, status: 'completed' } },
      }

/** The steps on screen: the latest, but one that is finished keeps its place for a moment. */
function useSteady(next: Steps): Steps {
  const [shown, setShown] = useState(next)
  const isLeaving = shown.some((step) => !next.some((other) => idOf(other) === idOf(step)))
  useEffect(() => {
    if (!isLeaving) return setShown(next)
    const timer = setTimeout(() => setShown(next), STAY)
    return () => clearTimeout(timer)
  }, [next, isLeaving])
  if (!isLeaving) return next
  return shown.map((step) => next.find((other) => idOf(other) === idOf(step)) ?? asDone(step))
}

type NextProps = { details: GoalDetails; today: Day; onOpenTask: (id: string) => void }

/** The next three things to do. */
export function Next({ details: { next, counts, goal }, today, onOpenTask }: NextProps) {
  const steps = useSteady(next)
  const isRunning = !goal.archivedAt && ['not_started', 'in_progress'].includes(goal.status)
  // With three loose tasks or fewer, the steps below already are what comes next.
  const isObvious = counts.plans + counts.milestones === 0 && counts.tasks <= 3
  if (!isRunning || isObvious || steps.length === 0) return null
  return (
    <Section title="Next">
      <ul>
        {steps.map((step) => (
          <li key={idOf(step)} className="border-line not-first:border-t">
            {step.type === 'task' ? (
              <TaskRow item={step.item} onOpen={onOpenTask} />
            ) : (
              <MilestoneRow item={step.item} today={today} />
            )}
          </li>
        ))}
      </ul>
    </Section>
  )
}

function MilestoneRow({ item: { milestone }, today }: { item: MilestoneSummary; today: Day }) {
  const data = useData()
  const { id, title, dueDate, status } = milestone
  const isDone = status === 'completed'
  const reach = async () => {
    try {
      await data.milestones.setStatus(id, 'completed')
      toast('Milestone reached', {
        onUndo: () => void data.milestones.setStatus(id, status).catch(showProblem),
      })
    } catch (error) {
      showProblem(error)
    }
  }
  return (
    <div className="flex items-center gap-1">
      <span className="pressable focus-ring-within -ml-2 grid size-11 shrink-0 place-items-center rounded-full [--tick-fill:var(--area)] [--tick-on:var(--on-area)]">
        <input
          type="checkbox"
          aria-label={title}
          checked={isDone}
          onChange={() => void reach()}
          className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
        />
        <TickMark done={isDone} filled />
      </span>
      <Link
        // Any address will do for the type: the milestone's own page is added apart from this one.
        to={`/goals/milestones/${id}` as string}
        className="pressable flex min-h-14 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 rounded-md py-2"
      >
        <span className="min-w-0 break-words font-semibold leading-tight">
          <Flag
            role="img"
            aria-label="Milestone"
            className="mr-1.5 inline size-4 align-[-0.1em]"
            strokeWidth={2.2}
          />
          {title}
        </span>
        {dueDate && <span className="text-label text-muted">{countdownWords(dueDate, today)}</span>}
      </Link>
    </div>
  )
}
