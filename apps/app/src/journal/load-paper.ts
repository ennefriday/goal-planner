import { lazy } from 'react'

const loadPaper = () => import('./paper')
const loadPage = () => import('./entry-page')

/** The editor, in a file of its own: it is as large as half of the app. */
export const Paper = lazy(async () => ({ default: (await loadPaper()).Paper }))
export const EntryPage = lazy(async () => ({ default: (await loadPage()).EntryPage }))

/**
 * Brings the page of an entry and its editor in once the app has nothing better to do. They then open at once, also
 * without a connection.
 */
export function prepareWriting() {
  // If this fails, opening an entry tries again.
  const get = () => void Promise.all([loadPage(), loadPaper()]).catch(() => {})
  if ('requestIdleCallback' in globalThis) requestIdleCallback(get, { timeout: 5000 })
  else setTimeout(get, 2000)
}
