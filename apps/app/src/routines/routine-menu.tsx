import type { RoutineDetails } from '@goalwren/data'
import { useData } from '@goalwren/data/react'
import { Sheet, toast } from '@goalwren/ui/components'
import { Pencil, Trash2 } from 'lucide-react'
import { showProblem } from '../problem'

type RoutineMenuProps = {
  item: RoutineDetails
  open: boolean
  onClose: () => void
  onEdit: () => void
}

/** What can be done with a routine besides running it. */
export function RoutineMenu({ item: { routine }, open, onClose, onEdit }: RoutineMenuProps) {
  const { routines, trash } = useData()
  const remove = async () => {
    try {
      await routines.trash(routine.id)
      toast('Routine deleted. Its habits stay.', {
        onUndo: () => void trash.restore('routines', routine.id).catch(showProblem),
      })
    } catch (error) {
      showProblem(error)
    }
  }
  const actions = [
    { Icon: Pencil, label: 'Edit', run: onEdit },
    { Icon: Trash2, label: 'Delete', run: remove },
  ]
  return (
    <Sheet open={open} onClose={onClose} title={routine.name}>
      <ul className="-mx-2">
        {actions.map(({ Icon, label, run }) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => {
                onClose()
                void run()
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
