/**
 * The one file for giving the user a file of their own. Android and iPhone open their share menu. Everywhere else,
 * Windows included, it is a download: WebView2 handles one by itself, so the Windows app needs no plugin or permission.
 */
import { Capacitor } from '@capacitor/core'
import { browser } from './browser'

export interface OutFile {
  name: string
  /** Such as `application/json`. */
  type: string
  text: string
}

/** Where files wait for the share menu: in the app's own cache, which needs no permission. */
const FOLDER = 'export'

const onAndroid = () => Capacitor.getPlatform() === 'android'

/** On Android the share menu takes all files at once. */
export async function saveFiles(files: OutFile[]): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (!onAndroid()) {
    const shared = await shareInBrowser(files)
    if (shared) return shared
    for (const file of files) download(file)
    return 'downloaded'
  }
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ])
  await removeSharedFiles()
  const uris: string[] = []
  for (const { name, text } of files) {
    const path = `${FOLDER}/${name}`
    const { uri } = await Filesystem.writeFile({
      ...{ path, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 },
      recursive: true,
    })
    uris.push(uri)
  }
  try {
    await Share.share({ files: uris, dialogTitle: 'Keep your export' })
  } catch (error) {
    // Nothing took them, so they go at once.
    await removeSharedFiles()
    if (/cancel/i.test(String((error as Error).message))) return 'cancelled'
    throw error
  }
  // Not removed yet: the app that was chosen may still be reading them. See `removeSharedFiles`.
  return 'shared'
}

/** An app on the home screen of an iPhone has no downloads to look at, but its share menu has "Save to Files". */
async function shareInBrowser(files: OutFile[]): Promise<'shared' | 'cancelled' | null> {
  if (browser().phone !== 'iphone') return null
  const share = { files: files.map(({ name, type, text }) => new File([text], name, { type })) }
  if (!navigator.canShare?.(share)) return null
  try {
    await navigator.share(share)
    return 'shared'
  } catch (error) {
    // Anything but closing the menu: a download still works.
    return (error as Error).name === 'AbortError' ? 'cancelled' : null
  }
}

/** Removes what was shared. Call it when the user has moved on, and when the app starts. */
export async function removeSharedFiles(): Promise<void> {
  if (!onAndroid()) return
  try {
    const { Filesystem, Directory } = await import('@capacitor/filesystem')
    await Filesystem.rmdir({ path: FOLDER, directory: Directory.Cache, recursive: true })
  } catch {
    // There was nothing to remove.
  }
}

function download({ name, type, text }: OutFile): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  // Not at once: some browsers read it only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
