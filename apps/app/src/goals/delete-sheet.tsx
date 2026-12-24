import type { GoalDetails } from '@goalwren/data'
import { Button, Sheet, Switch } from '@goalwren/ui/components'
import { useState } from 'react'
import { countOf, joinWords } from './words'

type DeleteSheetProps = Pick<GoalDetails, 'goal' | 'counts'> & {
  open: boolean
  onClose: () => void
  onDelete: (withItems: boolean) => void
  onArchive: () => void
}

/** Says exactly what goes and what stays before a goal is deleted. */
export function DeleteSheet({
  goal,
  counts,
  open,
  onClose,
  onDelete,
  onArchive,
}: DeleteSheetProps) {
  const [withItems, setWithItems] = useState(false)
  const items = [countOf(counts.tasks, 'task'), countOf(counts.habits, 'habit')]
  const staying = joinWords(items)
  const going = joinWords([
    'The goal',
    countOf(counts.plans, 'plan'),
    countOf(counts.milestones, 'milestone'),
    ...(withItems ? items : []),
  ])
  const isAlone = going === 'The goal'
  const isOne = counts.tasks + counts.habits === 1
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Delete this goal?"
      description={
        <>
          {going} {isAlone ? 'goes' : 'go'} to the trash, in Settings, for 30 days.
          {staying &&
            !withItems &&
            ` ${staying} ${isOne ? 'stays, with its' : 'stay, with their'} history.`}
        </>
      }
      footer={
        <>
          {!goal.archivedAt && (
            <Button
              onClick={() => {
                onClose()
                onArchive()
              }}
            >
              Archive instead
            </Button>
          )}
          <Button variant="danger" onClick={() => onDelete(withItems)}>
            Delete goal
          </Button>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      {staying && (
        <Switch label={`Also delete the ${staying}`} checked={withItems} onChange={setWithItems} />
      )}
    </Sheet>
  )
}
