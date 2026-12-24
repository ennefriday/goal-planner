import { useCallback, useState } from 'react'
import { TaskSheet } from './task-sheet'

/** The task sheet of a screen: `add` opens it empty, `open` with a task. */
export function useTaskSheet() {
  const [shown, setShown] = useState<{ id?: string; open: boolean; key: number }>()
  const show = useCallback(
    (id?: string) => setShown((last) => ({ id, open: true, key: (last?.key ?? 0) + 1 })),
    [],
  )
  const add = useCallback(() => show(), [show])
  return {
    add,
    open: show,
    sheet: shown && (
      <TaskSheet
        key={shown.key}
        id={shown.id}
        open={shown.open}
        onClose={() => setShown({ ...shown, open: false })}
      />
    ),
  }
}
