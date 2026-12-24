import type { MilestoneNode, StepNodes, StepParent, StepTask } from '@goalwren/data'
import { type Day, isFinished, openAtFirst } from '@goalwren/domain'
import { Button, EmptyState, Glide } from '@goalwren/ui/components'
import { ArrowDownUp, Check, Eye, EyeOff, type LucideIcon, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { areaOf } from '../habits/area'
import type { Parent } from '../links/belongs-to'
import { AddSteps } from './add-steps'
import { Bars } from './bars'
import { type StepList as List, StepListContext } from './context'
import { MilestoneSheet } from './milestone-sheet'
import { Milestones } from './milestones'
import { OtherTasks } from './other-tasks'
import { PlanSheet } from './plan-sheet'
import { Plans } from './plans'
import { Timeline } from './timeline'
import { type MilestoneView, useStepView } from './view'

type StepListProps = {
  of: StepParent
  nodes: StepNodes
  today: Day
  onOpenTask: (id: string) => void
  /** How the milestones are shown. */
  view?: MilestoneView
  /** Hides the ways to add, once the thing itself is finished. */
  closed?: boolean
  /** A plan without anything in it asks this, and offers a milestone. */
  emptyLine?: string
}

/** Everything under a goal, plan or milestone, with quick ways to tick it, add to it and order it. */
export function StepList({
  of,
  nodes,
  today,
  onOpenTask,
  view = 'list',
  closed,
  emptyLine,
}: StepListProps) {
  const { opened, setOpened } = useStepView()
  // Taken once, so nothing opens, closes or disappears by itself while someone is working.
  const [start] = useState(() => startOf(nodes))
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => finishedIn(nodes))
  const [showDone, setShowDone] = useState(false)
  const [ordering, setOrdering] = useState(false)
  const [adding, setAdding] = useState<{
    what: 'milestone' | 'plan'
    parent: NonNullable<Parent>
    open: boolean
  }>()

  const list = useMemo<List>(
    () => ({
      today,
      area: areaOf(nodes.area).area,
      ordering,
      // A plan that was just added is open, ready for its first step.
      isOpen: (id) => opened[id] ?? (start.open.has(id) || isNewPlan(id, nodes, start.plans)),
      setOpen: setOpened,
      isShown: (item) => showDone || !hidden.has(item.id) || !isFinished(item),
      onOpenTask,
      onAdd: (what, parent) => setAdding({ what, parent, open: true }),
    }),
    [today, nodes, ordering, opened, start, setOpened, showDone, hidden, onOpenTask],
  )

  const outer = [
    ...nodes.plans.map(({ plan }) => plan),
    ...nodes.milestones.map(({ milestone }) => milestone),
    ...nodes.tasks.map(({ task }) => task),
  ]
  // The other views always show every milestone, so there only the tasks can be hidden.
  const canHide = view === 'list' ? nodes : { ...nodes, milestones: [] }
  const hiddenNow = [...finishedIn(canHide)].filter((id) => hidden.has(id)).length
  const canOrder = view === 'list' && hasNeighbours(nodes, list.isShown)
  const nothingLeft = outer.length > 0 && !outer.some(list.isShown)
  const asking = Boolean(emptyLine) && !closed && outer.length === 0
  const sheet = {
    open: adding?.open ?? false,
    onClose: () => setAdding(adding && { ...adding, open: false }),
    parent: adding?.parent,
  }

  return (
    <StepListContext value={list}>
      <Glide by={placesOf(nodes, list)}>
        <div data-area={list.area}>
          {nothingLeft && <p className="py-2 text-muted">Everything here is done.</p>}
          <Plans nodes={nodes.plans} />
          {view === 'timeline' ? (
            <Timeline nodes={nodes.milestones} />
          ) : view === 'progress' ? (
            <Bars nodes={nodes.milestones} />
          ) : (
            <Milestones
              nodes={nodes.milestones}
              label="Milestones"
              title={nodes.plans.some(({ plan }) => list.isShown(plan)) && 'Other milestones'}
            />
          )}
          <OtherTasks
            nodes={nodes.tasks}
            after={[...nodes.plans, ...nodes.milestones]}
            label="Tasks"
          />
          {asking && (
            <div className="pb-2">
              <EmptyState
                action={
                  <Button icon={Plus} onClick={() => list.onAdd('milestone', of)}>
                    Add a milestone
                  </Button>
                }
              >
                {emptyLine}
              </EmptyState>
            </div>
          )}
          {!closed && !ordering && <AddSteps parent={of} tasksOnly={asking} />}
          <div data-glide="more" className="-ml-2 flex flex-wrap gap-x-1">
            {canOrder && (
              <Quiet
                icon={ordering ? Check : ArrowDownUp}
                onClick={() => setOrdering(!ordering)}
                label={ordering ? 'Done with the order' : 'Change the order'}
              />
            )}
            {(hiddenNow > 0 || showDone) && (
              <Quiet
                icon={showDone ? EyeOff : Eye}
                onClick={() => {
                  // Hiding takes along what was finished in the meantime.
                  if (showDone) setHidden(finishedIn(nodes))
                  setShowDone(!showDone)
                }}
                label={showDone ? 'Hide done' : `Show done (${hiddenNow})`}
              />
            )}
          </div>
        </div>
      </Glide>
      <PlanSheet {...sheet} open={sheet.open && adding?.what === 'plan'} />
      <MilestoneSheet {...sheet} open={sheet.open && adding?.what === 'milestone'} />
    </StepListContext>
  )
}

type QuietProps = { icon: LucideIcon; label: string; onClick: () => void }

const Quiet = ({ icon: Icon, label, onClick }: QuietProps) => (
  <button
    type="button"
    onClick={onClick}
    className="pressable flex min-h-11 items-center gap-1.5 rounded-md px-2 font-semibold text-label text-muted hover:text-ink"
  >
    <Icon aria-hidden className="size-4 shrink-0" strokeWidth={2.4} />
    {label}
  </button>
)

/** Everything on the screen in its order, and what is open. */
function placesOf({ plans, milestones, tasks }: StepNodes, { isShown, isOpen }: List): string {
  const tasksIn = (all: StepTask[]) =>
    all.filter(({ task }) => isShown(task)).map(({ task }) => task.id)
  const milestonesIn = (all: MilestoneNode[]) =>
    all.flatMap(({ milestone: { id }, tasks: inside }) => [id, isOpen(id), ...tasksIn(inside)])
  return [
    ...plans.flatMap((node) => [
      node.plan.id,
      isOpen(node.plan.id),
      ...milestonesIn(node.milestones),
      ...tasksIn(node.tasks),
    ]),
    ...milestonesIn(milestones),
    ...tasksIn(tasks),
  ].join()
}

function startOf(nodes: StepNodes) {
  const rows = ({ milestone, tasks }: MilestoneNode) => ({
    milestone,
    tasks: tasks.map(({ task }) => task),
  })
  const open = openAtFirst({
    plans: nodes.plans.map(({ plan, milestones, tasks }) => ({
      plan,
      milestones: milestones.map(rows),
      tasks: tasks.map(({ task }) => task),
    })),
    milestones: nodes.milestones.map(rows),
    tasks: nodes.tasks.map(({ task }) => task),
  })
  return { open, plans: new Set(nodes.plans.map(({ plan }) => plan.id)) }
}

const isNewPlan = (id: string, nodes: StepNodes, known: ReadonlySet<string>) =>
  !known.has(id) && nodes.plans.some(({ plan }) => plan.id === id)

/** What is finished. What sits inside something finished goes with it, so it isn't counted again. */
function finishedIn(nodes: Pick<StepNodes, 'plans' | 'milestones' | 'tasks'>): Set<string> {
  type Item = { id: string; status: string }
  const inside = (item: Item, contents: () => Item[]) => (isFinished(item) ? [item] : contents())
  const tasksIn = (tasks: StepTask[]): Item[] => tasks.map(({ task }) => task)
  const milestonesIn = (milestones: MilestoneNode[]) =>
    milestones.flatMap((node) => inside(node.milestone, () => tasksIn(node.tasks)))
  const items = [
    ...nodes.plans.flatMap((node) =>
      inside(node.plan, () => [...milestonesIn(node.milestones), ...tasksIn(node.tasks)]),
    ),
    ...milestonesIn(nodes.milestones),
    ...tasksIn(nodes.tasks),
  ]
  return new Set(items.filter(isFinished).map(({ id }) => id))
}

/** Is there anything that could change places? */
function hasNeighbours(nodes: StepNodes, isShown: List['isShown']): boolean {
  const milestoneLists = [nodes, ...nodes.plans].map((of) => of.milestones)
  return (
    nodes.plans.filter(({ plan }) => isShown(plan)).length > 1 ||
    milestoneLists.some((all) => all.filter(({ milestone }) => isShown(milestone)).length > 1)
  )
}
