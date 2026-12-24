import { Button, FloatingButton } from '@goalwren/ui/components'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { HabitSheet } from './habit-sheet'

/** Opens the form with everything empty. */
export function useAddHabit() {
  const [open, setOpen] = useState(false)
  const [times, setTimes] = useState(0)
  const add = () => {
    setTimes(times + 1)
    setOpen(true)
  }
  return { add, sheet: <HabitSheet key={times} open={open} onClose={() => setOpen(false)} /> }
}

/** The desktop's button. It sits in the title line. */
export const AddButton = ({ onClick }: { onClick: () => void }) => (
  <span className="hidden desk:block">
    <Button icon={Plus} onClick={onClick}>
      Add habit
    </Button>
  </span>
)

/** The phone's button. Place it outside the screen's frame, which moves while the screen opens. */
export const FloatingAdd = ({ onClick }: { onClick: () => void }) => (
  <FloatingButton icon={Plus} label="Add habit" onClick={onClick} />
)
