import { useState } from 'react'
import { PinSheet, type PinTask } from './pin-sheet'

/** The PIN sheet of a screen. `ask` opens it for one thing to do. */
export function usePinSheet() {
  const [shown, setShown] = useState<{ task: PinTask; open: boolean; key: number }>()
  return {
    ask: (task: PinTask) => setShown((last) => ({ task, open: true, key: (last?.key ?? 0) + 1 })),
    sheet: shown && (
      <PinSheet
        key={shown.key}
        task={shown.task}
        open={shown.open}
        onClose={() => setShown((last) => last && { ...last, open: false })}
      />
    ),
  }
}
