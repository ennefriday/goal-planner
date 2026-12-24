import { useState } from 'react'

/** The last value there was, so a screen keeps its content while the next answer is read. */
export function useKept<T>(value: T | undefined): T | undefined {
  const [kept, setKept] = useState(value)
  if (value !== undefined && value !== kept) setKept(value)
  return value ?? kept
}
