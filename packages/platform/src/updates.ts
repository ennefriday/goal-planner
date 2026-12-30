/**
 * New versions of the app. On Windows the native part does all of it (`apps/app/src-tauri/src/updates.rs`): it knows
 * where to look, checks our signature and starts the installer. On Android the app only asks our page whether there is
 * one, and the person installs it. The web version and the test apps do neither.
 */
import { Capacitor } from '@capacitor/core'
import { publishedVersion } from '@goalwren/domain'
import { invoke } from '@tauri-apps/api/core'
import { SITE } from './config'
import { platform } from './device'

export const updatesItself = () => platform() === 'windows'

/** Looks for a new version and fetches it. Gives the version that is ready, if any. Fails without a connection. */
export async function lookForUpdate(): Promise<string | undefined> {
  if (!updatesItself()) return undefined
  return (await invoke<string | null>('update_look')) ?? undefined
}

/** Closes Goalwren and opens the new version. Whoever hears from this again knows that it failed. */
export const restartIntoUpdate = () => invoke<void>('update_restart')

/** Where a new version for Android is, with the steps to install it. */
export const DOWNLOAD_PAGE = `${SITE}/#get`

/** Is this the real Android app? The test app has an id of its own, and would lead to another app. */
export async function asksForUpdates(): Promise<boolean> {
  if (platform() !== 'android' || !SITE || !Capacitor.isPluginAvailable('App')) return false
  const { App } = await import('@capacitor/app')
  const { id } = await App.getInfo()
  return !id.endsWith('.dev')
}

/** The newest version that our page has for Android. It is asked without a word about who asks. */
export async function askForVersion(): Promise<string | null> {
  const answer = await fetch(`${SITE}/download/latest.json`, {
    cache: 'no-store',
    credentials: 'omit',
    // Only our own address may answer.
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10_000),
  })
  return answer.ok ? publishedVersion(await answer.json()) : null
}
