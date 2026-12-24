import { cx } from '@goalwren/ui/components'
import { createFileRoute, Outlet, useParams } from '@tanstack/react-router'
import { HabitList } from '../habits/list'

export const Route = createFileRoute('/habits')({ component: Habits })

/** The list, and the open habit in place of it. Where there is room, they sit side by side. */
function Habits() {
  const open = useParams({ strict: false, select: ({ id }) => id !== undefined })
  return (
    <div className="@container">
      <div
        className={cx(
          open && 'beside:mx-auto beside:grid beside:max-w-[1200px] beside:grid-cols-[26.5rem_1fr]',
        )}
      >
        <div className={cx(open && 'hidden beside:block')}>
          <HabitList beside={open} />
        </div>
        <Outlet />
      </div>
    </div>
  )
}
