import type { GoalSummary } from '@goalwren/data'
import { Button } from '@goalwren/ui/components'
import { Play } from 'lucide-react'
import type { GoalChanges } from './use-goal-changes'

/** Why the goal isn't running, with the one button that gets it going again. */
export function RestNote({ goal, changes }: { goal: GoalSummary['goal']; changes: GoalChanges }) {
  const [words, label, wake] = goal.archivedAt
    ? ['This goal is archived.', 'Bring back', changes.unarchive]
    : goal.status === 'on_hold'
      ? ['This goal is on hold.', 'Resume', changes.resume]
      : goal.status === 'cancelled'
        ? ['This goal is cancelled.', 'Reopen', changes.reopen]
        : []
  if (!words) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="font-semibold">{words}</p>
      <Button icon={Play} onClick={wake}>
        {label}
      </Button>
    </div>
  )
}
