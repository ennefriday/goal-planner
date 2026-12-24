import { SegmentedControl } from '@goalwren/ui/components'
import { useNavigate } from '@tanstack/react-router'

/** Goals and Tasks share one tab. Both screens show this under their title. */
export function GoalsSwitch({ at }: { at: 'goals' | 'tasks' }) {
  const navigate = useNavigate()
  return (
    <div className="max-w-md pb-6">
      <SegmentedControl
        label="Show"
        hideLabel
        options={[
          { value: 'goals', label: 'Goals' },
          { value: 'tasks', label: 'Tasks' },
        ]}
        value={at}
        onChange={(to) =>
          navigate({ to: to === 'tasks' ? '/goals/tasks' : '/goals', replace: true })
        }
      />
    </div>
  )
}
