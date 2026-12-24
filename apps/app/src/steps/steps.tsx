import type { StepParent } from '@goalwren/data'
import { useLive, useToday } from '@goalwren/data/react'
import { ErrorState, Loading, Skeleton } from '@goalwren/ui/components'
import { useState } from 'react'
import { StepList } from './step-list'

type StepsProps = {
  of: StepParent
  /** Opens a task's sheet, which the page around this owns. */
  onOpenTask: (id: string) => void
}

/** What is under a goal, plan or milestone: its plans, milestones and tasks. */
export function Steps({ of, onOpenTask }: StepsProps) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value: nodes, error } = useLive((data) => data.steps.under(of), [of.type, of.id, tries])
  if (error) {
    return (
      <ErrorState title="The steps couldn’t open" onRetry={() => setTries(tries + 1)}>
        Nothing is lost. They are still on this device.
      </ErrorState>
    )
  }
  if (!nodes || !today) {
    return (
      <Loading>
        <div className="flex flex-col gap-2.5">
          <Skeleton shape="row" />
          <Skeleton shape="row" />
        </div>
      </Loading>
    )
  }
  return <StepList key={of.id} of={of} nodes={nodes} today={today} onOpenTask={onOpenTask} />
}
