import type { MilestoneNode } from '@goalwren/data'
import { cx, ProgressBar } from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { useStepList } from './context'

/** How far each milestone is, side by side. */
export function Bars({ nodes }: { nodes: MilestoneNode[] }) {
  const { area } = useStepList()
  const counted = nodes.filter(({ milestone }) => milestone.status !== 'cancelled')
  return (
    <ul aria-label="Progress of each milestone">
      {counted.map(({ milestone: { id, title }, progress }) => (
        <li key={id}>
          <Link
            to="/goals/milestones/$id"
            params={{ id }}
            className="pressable -mx-2 flex flex-col gap-2 rounded-md px-2 py-3"
          >
            <span
              className={cx(
                'break-words leading-tight',
                progress === 100 ? 'text-muted' : 'font-bold',
              )}
            >
              {title}
            </span>
            <ProgressBar label={`Progress of ${title}`} value={progress} area={area} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
