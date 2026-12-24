import { Sheet } from '@goalwren/ui/components'
import { CircleCheck, Flag, type LucideIcon, Repeat, Route } from 'lucide-react'
import { useState } from 'react'
import { HabitSheet } from '../habits/habit-sheet'
import { MilestoneSheet } from '../steps/milestone-sheet'
import { PlanSheet } from '../steps/plan-sheet'
import { TaskSheet } from '../tasks/task-sheet'
import { Section } from './section'

type Kind = 'task' | 'habit' | 'milestone' | 'plan'

const KINDS: { kind: Kind; label: string; help: string; Icon: LucideIcon }[] = [
  { kind: 'task', label: 'Task', help: 'One thing to do', Icon: CircleCheck },
  { kind: 'habit', label: 'Habit', help: 'Something you repeat', Icon: Repeat },
  { kind: 'milestone', label: 'Milestone', help: 'A point to reach on the way', Icon: Flag },
  { kind: 'plan', label: 'Plan', help: 'A way there, with its own milestones', Icon: Route },
]

function Kinds({ onChoose }: { onChoose: (kind: Kind) => void }) {
  return (
    <ul className="overflow-hidden rounded-lg bg-surface">
      {KINDS.map(({ kind, label, help, Icon }) => (
        <li key={kind} className="border-bg not-first:border-t-2">
          <button
            type="button"
            onClick={() => onChoose(kind)}
            className="pressable flex min-h-16 w-full items-center gap-4 px-pad-md py-pad-sm text-left -outline-offset-3"
          >
            <Icon aria-hidden className="size-6 shrink-0" strokeWidth={2} />
            <span className="min-w-0">
              <span className="block font-bold leading-tight">{label}</span>
              <span className="block text-label text-muted">{help}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** What a goal shows while there is nothing under it. */
export const FirstStep = ({ onChoose }: { onChoose: (kind: Kind) => void }) => (
  <Section title="What’s the first step?">
    <Kinds onChoose={onChoose} />
  </Section>
)

/** Everything that can be added to a goal, and its tasks' own sheet. */
export function useAddStep(goalId: string) {
  const [asking, setAsking] = useState(false)
  const [sheet, setSheet] = useState<{ kind: Kind; open: boolean; key: number; id?: string }>({
    kind: 'task',
    open: false,
    key: 0,
  })
  const show = (kind: Kind, id?: string) => {
    setAsking(false)
    setSheet({ kind, id, open: true, key: sheet.key + 1 })
  }
  const { kind, key, id } = sheet
  const parent = { type: 'goals' as const, id: goalId }
  const props = { open: sheet.open, onClose: () => setSheet({ ...sheet, open: false }), parent }
  const sheets = (
    <>
      <Sheet open={asking} onClose={() => setAsking(false)} title="Add to this goal">
        <Kinds onChoose={(chosen) => show(chosen)} />
      </Sheet>
      {kind === 'task' && <TaskSheet key={key} {...props} id={id} />}
      {kind === 'habit' && <HabitSheet key={key} {...props} />}
      {kind === 'milestone' && <MilestoneSheet key={key} {...props} />}
      {kind === 'plan' && <PlanSheet key={key} {...props} />}
    </>
  )
  return {
    /** Asks what to add. */
    ask: () => setAsking(true),
    add: (chosen: Kind) => show(chosen),
    openTask: (task: string) => show('task', task),
    sheets,
  }
}
