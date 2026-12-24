import type { HabitSummary, MilestoneDetails, StepNodes } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { type Day, isFinished } from '@goalwren/domain'
import { IconButton, ProgressBar } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useCallback, useState } from 'react'
import { areaOf } from '../habits/area'
import { Screen } from '../shell/screen'
import { TaskSheet } from '../tasks/task-sheet'
import { ByHand } from './by-hand'
import { change, useStatus } from './change'
import { DeleteSheet } from './delete-sheet'
import { DELETE, Menu, MOVE } from './menu'
import { MilestoneSheet } from './milestone-sheet'
import { MoveSheet } from './move-sheet'
import {
  Bar,
  Broken,
  Habits,
  Missing,
  Notice,
  PageBody,
  pathOf,
  UpLink,
  Waiting,
} from './page-parts'
import { parentOfMilestone, toGoalOrPlan } from './parents'
import { SmallLine } from './small-line'
import { COMPLETE_MILESTONE, MILESTONE_CHANGES, REOPEN_MILESTONE } from './status'
import { StepList } from './step-list'
import { useSheets } from './use-sheets'
import { milestoneDetail, progressWords, statusOf, taskCount } from './words'

/** One milestone: when it is due, how far it is, and its tasks. */
export function MilestonePage({ id }: { id: string }) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    async (data) => {
      const of = { type: 'milestones', id } as const
      const [details, nodes, habits] = await Promise.all([
        data.milestones.get(id),
        data.steps.under(of),
        data.steps.habits(of),
      ])
      return { details, nodes, habits }
    },
    [id, tries],
  )
  if (error) return <Broken type="milestones" onRetry={() => setTries(tries + 1)} />
  if (!value || !today) return <Waiting type="milestones" />
  const { details, nodes, habits } = value
  if (!details) return <Missing type="milestones" id={id} />
  return <Milestone details={details} nodes={nodes} habits={habits} today={today} />
}

type MilestoneProps = {
  details: MilestoneDetails
  nodes: StepNodes
  habits: HabitSummary[]
  today: Day
}

function Milestone({ details, nodes, habits, today }: MilestoneProps) {
  const { milestone, progress, goal, plan, area } = details
  const { id } = milestone
  const { milestones, trash } = useData()
  const { setMilestone } = useStatus()
  const navigate = useNavigate()
  const { show, close, props, keyOf, id: taskId } = useSheets<'edit' | 'move' | 'delete' | 'task'>()
  const openTask = useCallback((task: string) => show('task', task), [show])

  const item = { type: 'milestones', id } as const
  const node = { milestone, progress, tasks: nodes.tasks }
  const { done, total } = taskCount(nodes.tasks)
  const finished = isFinished(milestone)
  const allDone = !finished && progress === 100
  // A finished milestone without tasks has its own tick to take it back.
  const next = finished
    ? (total > 0 || milestone.status === 'cancelled') && REOPEN_MILESTONE
    : allDone && COMPLETE_MILESTONE
  const parent = (plan || goal) && parentOfMilestone(milestone)

  const remove = async (options: { withItems: boolean }) => {
    close()
    // Leave first, so the page doesn't say the milestone is gone for a moment.
    await navigate({ to: pathOf(parent), replace: true })
    await change(
      () => milestones.trash(id, options),
      'Milestone deleted',
      () => trash.restore('milestones', id),
    )
  }

  return (
    <Screen
      title={milestone.title}
      bar={
        <Bar up={parent}>
          <IconButton icon={Pencil} label="Edit" onClick={() => show('edit')} />
          <Menu
            label="More"
            items={[
              ...MILESTONE_CHANGES[statusOf(node)].map((status) => ({
                ...status,
                onSelect: () => void setMilestone(milestone, status, total - done),
              })),
              { ...MOVE, label: 'Move to another place', onSelect: () => show('move') },
              { ...DELETE, onSelect: () => show('delete') },
            ]}
          />
        </Bar>
      }
      line={
        <div className="pt-2">
          <SmallLine line={milestoneDetail(node, today)} />
          <div className="flex flex-wrap gap-x-5">
            {plan && <UpLink parent={{ type: 'plans', id: plan.id }} name={plan.title} />}
            {goal && (
              <UpLink parent={{ type: 'goals', id: goal.id }} name={goal.title} area={area} />
            )}
          </div>
        </div>
      }
    >
      <PageBody area={areaOf(area).area} aside={<Habits habits={habits} today={today} />}>
        {next && (
          <Notice
            text={
              allDone
                ? total > 0
                  ? `${progressWords(node)}.`
                  : 'You are at 100%.'
                : milestone.status === 'cancelled'
                  ? 'Cancelled'
                  : 'Completed'
            }
            change={next}
            onChange={() => void setMilestone(milestone, next)}
          />
        )}
        {total > 0 ? (
          <div>
            <ProgressBar label="Progress" value={progress} area={areaOf(area).area} />
            <p className="pt-1 text-label text-muted">
              {done} of {total} {total === 1 ? 'task' : 'tasks'} done
            </p>
          </div>
        ) : (
          milestone.status !== 'cancelled' && <ByHand milestone={milestone} />
        )}
        <section aria-label="Steps">
          <StepList of={item} nodes={nodes} today={today} onOpenTask={openTask} closed={finished} />
        </section>
      </PageBody>
      <MilestoneSheet {...props('edit')} id={id} />
      <TaskSheet key={keyOf('task')} {...props('task')} id={taskId} />
      <MoveSheet
        key={keyOf('move')}
        {...props('move')}
        item={item}
        from={parentOfMilestone(milestone)}
        to={['goals', 'plans']}
        move={(to) => milestones.update(id, { parent: toGoalOrPlan(to) })}
        undo={() =>
          milestones.update(id, { parent: parentOfMilestone(milestone), sort: milestone.sort })
        }
      />
      <DeleteSheet key={keyOf('delete')} {...props('delete')} item={item} onDelete={remove} />
    </Screen>
  )
}
