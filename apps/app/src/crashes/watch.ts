/** Imported before anything else, so that an error in the rest of the app is seen too. */
import { noteError, reportsCrashes } from './book'

if (reportsCrashes) {
  // An error without its object is one of the browser's own messages, or of a foreign script.
  addEventListener('error', ({ error }) => error && noteError(error))
  addEventListener('unhandledrejection', ({ reason }) => noteError(reason))
}
