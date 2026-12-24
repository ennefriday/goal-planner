import type { Day } from '@goalwren/domain'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'

const load = () => import('./task-sheet')
const TaskSheet = lazy(async () => ({ default: (await load()).TaskSheet }))

type Shown = { id?: string; date?: Day }

/**
 * The task sheet of a screen: `add` opens it empty, `addOn` for a day, and `open` with a task. Its code comes after
 * the screen, so that Today opens as fast as without it. `onClosed` hears which task was open.
 */
export function useTaskSheet({ onClosed }: { onClosed?: (id: string) => void } = {}) {
  const [shown, setShown] = useState<Shown & { open: boolean; key: number }>()
  useEffect(() => {
    // If this fails, opening the sheet tries again.
    const timer = setTimeout(() => load().catch(() => {}), 1000)
    return () => clearTimeout(timer)
  }, [])
  const show = useCallback(
    (what: Shown) => setShown((last) => ({ ...what, open: true, key: (last?.key ?? 0) + 1 })),
    [],
  )
  return {
    add: useCallback(() => show({}), [show]),
    addOn: useCallback((date: Day) => show({ date }), [show]),
    open: useCallback((id: string) => show({ id }), [show]),
    sheet: shown && (
      <Suspense>
        <TaskSheet
          key={shown.key}
          id={shown.id}
          date={shown.date}
          open={shown.open}
          onClose={() => {
            setShown({ ...shown, open: false })
            if (shown.id) onClosed?.(shown.id)
          }}
        />
      </Suspense>
    ),
  }
}
