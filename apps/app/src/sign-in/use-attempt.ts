import type { AuthProblem } from '@goalwren/platform/auth'
import { useEffect, useRef, useState } from 'react'

/** Runs one try at a time, and moves to the field that has to be corrected. */
export function useAttempt() {
  const form = useRef<HTMLFormElement>(null)
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState<{ problem: AuthProblem | null }>({ problem: null })

  // A new object for each try, so the same mistake twice moves there twice.
  useEffect(() => {
    if (!tried.problem) return
    form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [tried])

  /** Gives back true when it worked. */
  const attempt = async (step: () => Promise<AuthProblem | null>): Promise<boolean> => {
    if (busy) return false
    setBusy(true)
    const problem = await step()
    setBusy(false)
    setTried({ problem })
    return problem === null
  }
  return { form, busy, problem: tried.problem, attempt }
}
