import { useLive } from '@goalwren/data/react'
import { Button, Sheet, Switch } from '@goalwren/ui/components'
import { useState } from 'react'
import { listWords, NAMES } from './words'

type DeleteSheetProps = {
  open: boolean
  onClose: () => void
  item: { type: 'plans' | 'milestones'; id: string }
  onDelete: (options: { withItems: boolean }) => void
}

/** Says exactly what goes and what stays. Give it a new `key` each time it opens. */
export function DeleteSheet({ open, onClose, item, onDelete }: DeleteSheetProps) {
  const [withItems, setWithItems] = useState(false)
  const { value: counts } = useLive((data) => data.steps.counts(item), [item.type, item.id])
  if (!counts) return null

  const name = NAMES[item.type]
  const milestones = [counts.milestones, 'milestone'] as const
  const others = [[counts.tasks, 'task'] as const, [counts.habits, 'habit'] as const]
  const items = listWords(others)
  const along = listWords(withItems ? [milestones, ...others] : [milestones])
  const what = along ? `The ${name} and its ${along} go` : `The ${name} goes`
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Delete this ${name}?`}
      description={[
        `${what} to the trash. You can bring ${along ? 'them' : 'it'} back for 30 days, in Settings.`,
        items && !withItems && `You keep its ${items}.`,
      ]
        .filter(Boolean)
        .join(' ')}
      footer={
        <>
          <Button variant="danger" onClick={() => onDelete({ withItems })}>
            Delete {name}
          </Button>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      {items && (
        <Switch label={`Delete its ${items} too`} checked={withItems} onChange={setWithItems} />
      )}
    </Sheet>
  )
}
