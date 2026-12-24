import type { HabitSummary, PlanDetails, StepNodes } from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { type Day, isFinished } from '@goalwren/domain'
import { IconButton, ProgressBar, SegmentedControl } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useCallback, useState } from 'react'
import { areaOf } from '../habits/area'
import { Screen } from '../shell/screen'
import { TaskSheet } from '../tasks/task-sheet'
import { change, useStatus } from './change'
import { DeleteSheet } from './delete-sheet'
import { DELETE, Menu, MOVE } from './menu'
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
import { parentOfPlan, toGoal } from './parents'
import { PlanSheet } from './plan-sheet'
import { SmallLine } from './small-line'
import { COMPLETE_PLAN, NEXT_FOR_PLAN, PLAN_CHANGES } from './status'
import { StepList } from './step-list'
import { Strategy } from './strategy'
import { useSheets } from './use-sheets'
import { useStepView, VIEWS } from './view'
import { planCount, planDetail } from './words'

const RESTING: Partial<Record<PlanDetails['plan']['status'], string>> = {
  draft: 'Still a draft',
  on_hold: 'On hold',
}

/** One plan: how it is going, and everything in it. */
export function PlanPage({ id }: { id: string }) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value, error } = useLive(
    async (data) => {
      const of = { type: 'plans', id } as const
      const [details, nodes, habits] = await Promise.all([
        data.plans.get(id),
        data.steps.under(of),
        data.steps.habits(of),
      ])
      return { details, nodes, habits }
    },
    [id, tries],
  )
  if (error) return <Broken type="plans" onRetry={() => setTries(tries + 1)} />
  if (!value || !today) return <Waiting type="plans" />
  const { details, nodes, habits } = value
  if (!details) return <Missing type="plans" id={id} />
  return <Plan details={details} nodes={nodes} habits={habits} today={today} />
}

type PlanProps = { details: PlanDetails; nodes: StepNodes; habits: HabitSummary[]; today: Day }

function Plan({ details, nodes, habits, today }: PlanProps) {
  const { plan, progress, goal, area } = details
  const { id } = plan
  const { plans, trash } = useData()
  const { setPlan } = useStatus()
  const navigate = useNavigate()
  const { show, close, props, keyOf, id: taskId } = useSheets<'edit' | 'move' | 'delete' | 'task'>()
  const { view, setView } = useStepView()
  const openTask = useCallback((task: string) => show('task', task), [show])

  const item = { type: 'plans', id } as const
  const parent = goal && parentOfPlan(plan)
  const finished = isFinished(plan)
  const allDone = !finished && progress === 100
  // An empty draft needs its first step before anything else.
  const isEmptyDraft = plan.status === 'draft' && progress === null
  const next = allDone ? COMPLETE_PLAN : !isEmptyDraft && NEXT_FOR_PLAN[plan.status]
  // With one milestone there is nothing to compare.
  const views = nodes.milestones.length > 1

  const remove = async (options: { withItems: boolean }) => {
    close()
    // Leave first, so the page doesn't say the plan is gone for a moment.
    await navigate({ to: pathOf(parent), replace: true })
    await change(
      () => plans.trash(id, options),
      'Plan deleted',
      () => trash.restore('plans', id),
    )
  }

  return (
    <Screen
      title={plan.title}
      bar={
        <Bar up={parent}>
          <IconButton icon={Pencil} label="Edit" onClick={() => show('edit')} />
          <Menu
            label="Plan actions"
            items={[
              ...PLAN_CHANGES[plan.status].map((status) => ({
                ...status,
                onSelect: () => void setPlan(plan, status),
              })),
              { ...MOVE, label: 'Move to another goal', onSelect: () => show('move') },
              { ...DELETE, onSelect: () => show('delete') },
            ]}
          />
        </Bar>
      }
      line={
        <div className="flex flex-col gap-2 pt-2">
          <div>
            <SmallLine line={planDetail(plan, today)} />
            {goal && parent && <UpLink parent={parent} name={goal.title} area={area} />}
          </div>
          {plan.notes && <Strategy text={plan.notes} />}
        </div>
      }
    >
      <PageBody area={areaOf(area).area} aside={<Habits habits={habits} today={today} />}>
        {next && (
          <Notice
            text={allDone ? 'Everything in this plan is done.' : RESTING[plan.status]}
            change={next}
            onChange={() => void setPlan(plan, next)}
          />
        )}
        {progress !== null && (
          <div>
            <ProgressBar label="Progress" value={progress} area={areaOf(area).area} />
            <p className="pt-1 text-label text-muted">{planCount(nodes)}</p>
          </div>
        )}
        {views && (
          <SegmentedControl
            label="Show the milestones as"
            hideLabel
            options={VIEWS}
            value={view}
            onChange={setView}
          />
        )}
        <section aria-label="Steps">
          <StepList
            of={item}
            nodes={nodes}
            today={today}
            onOpenTask={openTask}
            view={views ? view : 'list'}
            closed={finished}
            emptyLine="What has to happen first?"
          />
        </section>
      </PageBody>
      <PlanSheet {...props('edit')} id={id} />
      <TaskSheet key={keyOf('task')} {...props('task')} id={taskId} />
      <MoveSheet
        key={keyOf('move')}
        {...props('move')}
        item={item}
        from={parentOfPlan(plan)}
        to={['goals']}
        move={(to) => plans.update(id, { parent: toGoal(to) })}
        undo={() => plans.update(id, { parent: parentOfPlan(plan), sort: plan.sort })}
      />
      <DeleteSheet key={keyOf('delete')} {...props('delete')} item={item} onDelete={remove} />
    </Screen>
  )
}
