import type { MilestoneNode, PlanNode, StepTask } from '@goalwren/data'
import { useStepList } from './context'
import { GroupTitle } from './group-title'
import { Tasks } from './tasks'

type OtherTasksProps = {
  nodes: StepTask[]
  /** What stands above them. */
  after: readonly (MilestoneNode | PlanNode)[]
  label: string
}

/** Tasks outside any milestone. They get a title only when something else stands above them. */
export function OtherTasks({ nodes, after, label }: OtherTasksProps) {
  const { isShown } = useStepList()
  if (!nodes.some(({ task }) => isShown(task))) return null
  const titled = after.some((node) => isShown('plan' in node ? node.plan : node.milestone))
  return (
    <>
      {titled && <GroupTitle>Other tasks</GroupTitle>}
      <Tasks nodes={nodes} label={titled ? `Other ${label.toLowerCase()}` : label} />
    </>
  )
}
