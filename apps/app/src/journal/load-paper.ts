import { lazy } from 'react'

const load = () => import('./paper')

/** The editor, in a file of its own: it is as large as the rest of the app. */
export const Paper = lazy(async () => ({ default: (await load()).Paper }))

/** Brings the editor in once the app has nothing better to do, so it opens at once, also without a connection. */
export function preparePaper() {
  // If this fails, opening an entry tries again.
  const get = () => void load().catch(() => {})
  if ('requestIdleCallback' in globalThis) requestIdleCallback(get, { timeout: 5000 })
  else setTimeout(get, 2000)
}
