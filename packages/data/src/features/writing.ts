/**
 * One sitting at an entry, from opening the editor to leaving it. It decides when to save, what each save builds
 * on, and whether a text that arrives from another device may replace the one on the screen.
 */
import { type Entry, type EntryStart, hasWords, type journal } from './journal'

export interface EntryText {
  title: string | null
  /** Tiptap's document. */
  body: Record<string, unknown>
  plainText: string
}

type Stored = Pick<Entry, 'title' | 'body' | 'plainText' | 'textChangeId'>
type Journal = ReturnType<typeof journal>

export interface WritingState {
  /** `failed`: the last save didn't work. The words are kept, and saved again by themselves. */
  saving: 'nothing yet' | 'saving' | 'saved' | 'failed'
  problem: unknown
  /** Is the entry on this device? A new one is made by its first words. */
  exists: boolean
  /** What a new entry will start with. */
  start: EntryStart
}

export interface WritingOptions {
  id: string
  /** The entry as it was loaded. Null for a new one. */
  entry: Stored | null
  start?: EntryStart
  /** Another device changed the text, and nobody is typing here: show this instead. */
  onNewText: (text: Stored) => void
  now?: () => number
  /** Runs something later. Returns a function that cancels it. */
  after?: (ms: number, run: () => void) => () => void
}

/** Saves this long after the last key, and at least this often while someone keeps typing. */
const PAUSE = 300
const AT_LEAST = 900
/** Someone who typed this recently is still writing. Their text is not replaced under their hands. */
const STILL_WRITING = 8000
const TRY_AGAIN = 3000

export type Writing = ReturnType<typeof startWriting>

export function startWriting(journal: Journal, options: WritingOptions) {
  const {
    id,
    entry,
    start = {},
    onNewText,
    now = () => performance.now(),
    after = afterTimeout,
  } = options
  let state: WritingState = {
    saving: 'nothing yet',
    problem: null,
    exists: entry !== null,
    start,
  }
  let base = entry?.textChangeId ?? null
  /** The texts this sitting knows. One of them coming back from storage is no news. */
  const known = new Set([base])
  let latest: Stored | null = entry
  /** Reads the text off the screen. Set while it holds something that isn't saved. */
  let unsaved: (() => EntryText) | undefined
  let since = 0
  let typedAt = Number.NEGATIVE_INFINITY
  let cancelSave = () => {}
  let cancelLook = () => {}
  let line: Promise<unknown> = Promise.resolve()
  let waiting = 0

  const listeners = new Set<() => void>()
  const show = (changes: Partial<WritingState>) => {
    state = { ...state, ...changes }
    for (const listener of listeners) listener()
  }

  /** One thing at a time, in order. */
  const inLine = <T>(work: () => Promise<T>): Promise<T> => {
    waiting++
    const done = line.then(work).finally(() => {
      waiting--
      look()
    })
    line = done.catch(() => {})
    return done
  }

  const save = async (text: EntryText) => {
    // A new entry begins with its first word, not with its first empty line.
    if (!state.exists && !hasWords(text)) return
    try {
      base = await journal.saveText(id, text, base, state.start)
      known.add(base)
      show({ exists: true, problem: null, saving: unsaved || waiting > 1 ? 'saving' : 'saved' })
    } catch (problem) {
      unsaved ??= () => text
      show({ saving: 'failed', problem })
      // Also after the editor has gone, for as long as the app is open.
      plan(TRY_AGAIN)
    }
  }

  const flush = (): Promise<void> => {
    cancelSave()
    if (!unsaved) return line.then(() => {})
    // Read now: a moment later the editor may be gone.
    const text = unsaved()
    unsaved = undefined
    return inLine(() => save(text))
  }

  const plan = (ms: number) => {
    cancelSave()
    cancelSave = after(ms, () => void flush())
  }

  const look = () => {
    cancelLook()
    if (!latest || known.has(latest.textChangeId) || unsaved || waiting > 0) return
    const quietIn = typedAt + STILL_WRITING - now()
    if (quietIn > 0) {
      cancelLook = after(quietIn, look)
      return
    }
    base = latest.textChangeId
    known.add(base)
    onNewText(latest)
  }

  return {
    state: () => state,
    subscribe: (callback: () => void) => {
      listeners.add(callback)
      return () => {
        listeners.delete(callback)
      }
    },

    /** The text on the screen changed. `read` gives it as it is when it gets saved. */
    changed: (read: () => EntryText): void => {
      const moment = now()
      if (!unsaved) since = moment
      unsaved = read
      typedAt = moment
      if (state.exists && state.saving !== 'failed') show({ saving: 'saving' })
      plan(Math.max(0, Math.min(PAUSE, since + AT_LEAST - moment)))
    },

    /** The entry as storage has it now, whenever that changes. */
    stored: (next: Stored | null): void => {
      latest = next
      look()
    },

    /** Changes the mood, day, kind, goal or tags. A new entry gets them together with its first words. */
    describe: ({ tagIds, ...patch }: EntryStart): Promise<void> => {
      const merged = { ...state.start, ...patch, ...(tagIds && { tagIds }) }
      show({ start: merged })
      return inLine(async () => {
        if (!state.exists) return
        if (Object.keys(patch).length > 0) await journal.update(id, patch)
        if (tagIds) await journal.setTags(id, tagIds)
      })
    },

    flush,

    /** Saves what is left. An entry that was left without words is not kept. */
    close: async (): Promise<void> => {
      await flush()
      cancelLook()
      if (state.exists && state.saving === 'saved') await journal.trashIfEmpty(id)
    },
  }
}

const afterTimeout = (ms: number, run: () => void) => {
  const timer = setTimeout(run, ms)
  return () => clearTimeout(timer)
}
