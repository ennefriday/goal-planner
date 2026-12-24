/** The window of the Windows app. Where it was, and that there is only one, is up to the native part. */
import { getCurrentWindow } from '@tauri-apps/api/window'
import { platform } from './device'

/** Gives the title bar the app's theme. `system` leaves it to Windows. */
export function matchTitleBar(theme: 'system' | 'light' | 'dark') {
  if (platform() !== 'windows') return
  getCurrentWindow()
    .setTheme(theme === 'system' ? null : theme)
    .catch((error) => console.error('Window', error))
}
