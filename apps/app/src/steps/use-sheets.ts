import { useCallback, useState } from 'react'

interface Sheets<T extends string> {
  name?: T
  /** Which task, when the sheet is about one. */
  id?: string
  open: boolean
  times: number
}

/** The sheets of a page, of which one can be open. It keeps its content while it slides away. */
export function useSheets<T extends string>() {
  const [now, setNow] = useState<Sheets<T>>({ open: false, times: 0 })
  const show = useCallback(
    (name: T, id?: string) => setNow(({ times }) => ({ name, id, open: true, times: times + 1 })),
    [],
  )
  const close = useCallback(() => setNow((last) => ({ ...last, open: false })), [])
  const props = (name: T) => ({ open: now.open && now.name === name, onClose: close })
  /** The sheet's `key`. It changes each time the sheet opens, so it starts afresh. */
  const keyOf = (name: T) => `${name} ${now.name === name ? now.times : 0}`
  return { show, close, props, keyOf, id: now.id }
}
