import type { GoalSummary } from '@goalwren/data'
import { Sheet } from '@goalwren/ui/components'
import {
  Archive,
  ArchiveRestore,
  Check,
  CircleX,
  Copy,
  type LucideIcon,
  Palette,
  Pause,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react'
import type { GoalChanges } from './use-goal-changes'

type GoalMenuProps = {
  goal: GoalSummary['goal']
  changes: GoalChanges
  onEdit: () => void
  open: boolean
  onClose: () => void
}

/** Everything that can be done with a goal now. */
export function GoalMenu({ goal, changes, onEdit, open, onClose }: GoalMenuProps) {
  const isOver = goal.status === 'completed' || goal.status === 'cancelled'
  const items: [LucideIcon, string, () => void][] = goal.archivedAt
    ? [[ArchiveRestore, 'Bring back', changes.unarchive]]
    : [
        [Pencil, 'Edit', onEdit],
        [Palette, 'Colour', changes.askColour],
        ...(isOver
          ? [[Play, 'Reopen', changes.reopen] as [LucideIcon, string, () => void]]
          : ([
              goal.status === 'on_hold'
                ? [Play, 'Resume', changes.resume]
                : [Pause, 'Put on hold', changes.hold],
              [Check, 'Complete goal', changes.complete],
              [CircleX, 'Cancel goal', changes.cancel],
            ] as [LucideIcon, string, () => void][])),
        [Copy, 'Duplicate', changes.duplicate],
        [Archive, 'Archive', changes.archive],
      ]
  items.push([Trash2, 'Delete', changes.askDelete])
  return (
    <Sheet open={open} onClose={onClose} title={goal.title}>
      <ul className="-mx-2">
        {items.map(([Icon, label, onSelect]) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => {
                onClose()
                onSelect()
              }}
              className="pressable flex min-h-13 w-full items-center gap-4 rounded-md px-2 text-left font-semibold"
            >
              <Icon aria-hidden className="size-5 shrink-0" strokeWidth={2.2} />
              {label}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
