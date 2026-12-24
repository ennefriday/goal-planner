import { InputError } from '@goalwren/data'
import { toast } from '@goalwren/ui/components'

/** What to tell the user when a change couldn't be saved. */
export function problemOf(error: unknown): string {
  if (error instanceof InputError) return error.message
  console.error(error)
  return 'That couldn’t be saved. Try again.'
}

export const showProblem = (error: unknown) => toast(problemOf(error))
