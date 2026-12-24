import { useData } from '@goalwren/data/react'
import { Button, Sheet, TextField } from '@goalwren/ui/components'
import { useState } from 'react'
import { problemOf } from '../problem'

type TaskSheetProps = {
  open: boolean
  onClose: () => void
  /** The task to show and change. Without it the sheet adds a new one. */
  id?: string
  /** What a new task belongs to at first. */
  parent?: { type: 'goals' | 'plans' | 'milestones'; id: string } | null
}

/** Adds a task, or shows one. Give it a new `key` each time it opens. */
export function TaskSheet({ open, onClose, parent }: TaskSheetProps) {
  const data = useData()
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string>()
  const save = async () => {
    try {
      await data.tasks.create({ title, parent })
      onClose()
    } catch (problem) {
      setError(problemOf(problem))
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add a task"
      footer={<Button onClick={save}>Add task</Button>}
    >
      <TextField
        label="Name"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        error={error}
      />
    </Sheet>
  )
}
