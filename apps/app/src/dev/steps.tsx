import { useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { Screen } from '../shell/screen'
import { Steps } from '../steps/steps'
import { TaskSheet } from '../tasks/task-sheet'

/** A goal's steps alone, to look at them and test them apart from the goal's own page. */
export function StepsAlone() {
  const { id = '' } = useParams({ strict: false }) as { id?: string }
  const [task, setTask] = useState<string>()
  return (
    <Screen title="Steps" narrow>
      <Steps of={{ type: 'goals', id }} onOpenTask={setTask} />
      <TaskSheet
        key={task}
        open={task !== undefined}
        onClose={() => setTask(undefined)}
        id={task}
      />
    </Screen>
  )
}
