/** Where the user is while signing in. */
export type Step =
  | { at: 'welcome' }
  | { at: 'email'; creating: boolean }
  /** `sure`: the address is known to need a code. Otherwise it may already have an account, and gets none. */
  | { at: 'code'; email: string; sentAt: number; sure: boolean }
  | { at: 'reset' }
  | { at: 'new-password'; email: string; sentAt: number }

const KEY = 'goalwren.sign-in'
/** As long as a code is good for. */
const KEPT_FOR = 60 * 60 * 1000

/** Reading the code means leaving the app, and a phone may close it meanwhile. So that step is kept. */
export function keepStep(step: Step | null): void {
  try {
    if (step && 'sentAt' in step) localStorage.setItem(KEY, JSON.stringify(step))
    else localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked. Nothing is lost but this convenience.
  }
}

export function keptStep(now = Date.now()): Step | null {
  try {
    const step = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return step && now - step.sentAt < KEPT_FOR ? step : null
  } catch {
    return null
  }
}
