import { lazy, Suspense, useCallback, useEffect, useState } from 'react'

const load = () => import('./task-sheet')
const TaskSheet = lazy(async () => ({ default: (await load()).TaskSheet }))

/**
 * The task sheet of a screen: `add` opens it empty, `open` with a task. Its code comes after the screen, so that
 * Today opens as fast as without it.
 */
export function useTaskSheet() {
  const [shown, setShown] = useState<{ id?: string; open: boolean; key: number }>()
  useEffect(() => {
    // If this fails, opening the sheet tries again.
    const timer = setTimeout(() => load().catch(() => {}), 1000)
    return () => clearTimeout(timer)
  }, [])
  const show = useCallback(
    (id?: string) => setShown((last) => ({ id, open: true, key: (last?.key ?? 0) + 1 })),
    [],
  )
  const add = useCallback(() => show(), [show])
  return {
    add,
    open: show,
    sheet: shown && (
      <Suspense>
        <TaskSheet
          key={shown.key}
          id={shown.id}
          open={shown.open}
          onClose={() => setShown({ ...shown, open: false })}
        />
      </Suspense>
    ),
  }
}
