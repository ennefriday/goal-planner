import { useState } from 'react'

/** Counts how often something was opened. As a `key` it makes a sheet start afresh each time. */
export function useOpened(open: boolean): number {
  const [last, setLast] = useState({ open, times: 0 })
  if (open !== last.open) setLast({ open, times: last.times + Number(open) })
  return last.times
}
