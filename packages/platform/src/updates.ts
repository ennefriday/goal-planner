/**
 * New versions of the Windows app. The native part does all of it (`apps/app/src-tauri/src/updates.rs`): it knows where
 * to look, checks our signature and starts the installer. Everywhere else, and in the test app, there are none.
 */
import { invoke } from '@tauri-apps/api/core'
import { platform } from './device'

export const updatesItself = () => platform() === 'windows'

/** Looks for a new version and fetches it. Gives the version that is ready, if any. Fails without a connection. */
export async function lookForUpdate(): Promise<string | undefined> {
  if (!updatesItself()) return undefined
  return (await invoke<string | null>('update_look')) ?? undefined
}

/** Closes Goalwren and opens the new version. Whoever hears from this again knows that it failed. */
export const restartIntoUpdate = () => invoke<void>('update_restart')
