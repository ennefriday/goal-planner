import { useLive } from '@goalwren/data/react'
import { Button, Sheet } from '@goalwren/ui/components'
import { useState } from 'react'
import { BelongsTo, type Parent } from '../links/belongs-to'
import { change } from './change'
import { isChanged } from './form'
import { listWords, NAMES } from './words'

type MoveSheetProps = {
  open: boolean
  onClose: () => void
  item: { type: 'plans' | 'milestones'; id: string }
  /** Where it is now. */
  from: Parent
  to: readonly NonNullable<Parent>['type'][]
  move: (to: Parent) => Promise<void>
  undo: () => Promise<void>
}

/** Moves a plan or milestone, with everything under it. Give it a new `key` each time it opens. */
export function MoveSheet({ open, onClose, item, from, to, move, undo }: MoveSheetProps) {
  const [before] = useState(from)
  const [parent, setParent] = useState(before)
  const { value: counts } = useLive((data) => data.steps.counts(item), [item.type, item.id])
  const { milestones = 0, tasks = 0, habits = 0 } = counts ?? {}
  const along = listWords([
    [milestones, 'milestone'],
    [tasks, 'task'],
    [habits, 'habit'],
  ])
  const name = NAMES[item.type]

  const save = () => {
    onClose()
    if (isChanged({ parent }, { parent: before })) {
      void change(
        () => move(parent),
        parent ? `Moved the ${name}` : `The ${name} stands alone now`,
        undo,
      )
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Move this ${name}`}
      description={along ? `It takes its ${along} along.` : undefined}
      footer={<Button onClick={save}>Move {name}</Button>}
    >
      <BelongsTo
        value={parent}
        onChange={(next) => setParent(next && { type: next.type, id: next.id })}
        types={to}
      />
    </Sheet>
  )
}
