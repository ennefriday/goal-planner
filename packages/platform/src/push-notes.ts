/**
 * The few things that the web version and its service worker tell each other. A service worker can't read
 * localStorage, and also runs while the app is closed.
 */
interface Notes {
  /** Whose pushes are shown. Nobody's while it is missing. */
  user: string
  /** What was tapped and not answered yet, oldest first. */
  taps: PushedReminder[]
  /** What Firebase was last told, and when. */
  address: { endpoint: string; at: number }
}

/** A reminder as the server sent it. The fields are described in apps/worker/README.md. */
export interface PushedReminder {
  id: number
  title: string
  body: string
  at: string
  /** Not checked yet. */
  slots: unknown
}

const NAME = 'goalwren-push'
const STORE = 'notes'

const asked = <T>(request: IDBRequest<T>) =>
  new Promise<T>((done, failed) => {
    request.onsuccess = () => done(request.result)
    request.onerror = () => failed(request.error)
  })

/** Reads a note and puts what `change` makes of it in its place, in one go. Gives what it was. */
async function update<K extends keyof Notes>(
  key: K,
  change?: (old: Notes[K] | undefined) => Notes[K] | undefined,
): Promise<Notes[K] | undefined> {
  const opening = indexedDB.open(NAME, 1)
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE)
  const db = await asked(opening)
  try {
    const store = db.transaction(STORE, change ? 'readwrite' : 'readonly').objectStore(STORE)
    const old = await asked<Notes[K] | undefined>(store.get(key))
    if (change) {
      const next = change(old)
      if (next === undefined) await asked(store.delete(key))
      else await asked(store.put(next, key))
    }
    return old
  } finally {
    db.close()
  }
}

export const readPushNote = <K extends keyof Notes>(key: K) => update(key)
export const savePushNote = <K extends keyof Notes>(key: K, value: Notes[K]) =>
  update(key, () => value)
/** Takes a note away and gives what it was. */
export const takePushNote = <K extends keyof Notes>(key: K) => update(key, () => undefined)
export const addTap = (tap: PushedReminder) => update('taps', (taps = []) => [...taps, tap])
