import { Button, FloatingButton } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { GoalSheet } from './goal-sheet'

/** Opens the form with everything empty. The new goal's page opens once it is saved. */
export function useAddGoal() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [times, setTimes] = useState(0)
  const add = () => {
    setTimes(times + 1)
    setOpen(true)
  }
  const sheet = (
    <GoalSheet
      key={times}
      open={open}
      onClose={() => setOpen(false)}
      onAdded={(id) => void navigate({ to: '/goals/$id', params: { id } })}
    />
  )
  return { add, sheet }
}

/** The desktop's button. It sits in the title line. */
export const AddButton = ({ onClick }: { onClick: () => void }) => (
  <span className="hidden desk:block">
    <Button icon={Plus} onClick={onClick}>
      Add goal
    </Button>
  </span>
)

/** The phone's button. Place it outside the screen's frame, which moves while the screen opens. */
export const FloatingAdd = ({ onClick }: { onClick: () => void }) => (
  <FloatingButton icon={Plus} label="Add goal" onClick={onClick} />
)
