/**
 * The lock on the journal, for one account on this device. It never leaves the device.
 *
 * It protects the screen, not the data: someone who can read this device's storage can go around it. So the PIN
 * itself is never kept, only a slow salted hash of it.
 */
import { askFingerprint } from './biometrics'
import { type SecureStorage, secureStorage } from './secure-storage'

/** Minutes away from the app before it locks. */
export type LockAfter = 0 | 1 | 5

export interface LockState {
  /** `checking`: not known yet, so nothing may show. `off`: there is no lock. */
  phase: 'checking' | 'off' | 'locked' | 'open'
  after: LockAfter
  fingerprint: boolean
  /** How many digits the PIN has. 0 when the lock can only be removed by signing in again. */
  digits: number
  /** Milliseconds until the next try. It only counts down while the app is open. */
  waitLeft: number
}

export type PinAnswer = 'right' | 'wrong' | 'wait'

export const isPin = (text: string) => /^\d{4,6}$/.test(text)

interface Kept {
  salt: string
  hash: string
  rounds: number
  digits: number
  after: LockAfter
  fingerprint: boolean
  /** Wrong tries since it was last opened. */
  wrong: number
  waitLeft: number
}

type Moment = { wall: number; steady: number }

interface Device {
  storage: SecureStorage
  /** Says that there is a lock, in case what is kept in `storage` can't be read any more. */
  marker: { get(): boolean; set(on: boolean): void }
  /** The date and time, which the user can change, and a clock that nobody can. */
  wall: () => number
  steady: () => number
  every: (ms: number, run: () => void) => () => void
}

/** About half a second on a slow phone. */
const ROUNDS = 300_000
const FREE_TRIES = 5
const SECOND = 1000
const MINUTE = 60 * SECOND
const WAITS = [30 * SECOND, MINUTE, 2 * MINUTE, 5 * MINUTE, 10 * MINUTE, 15 * MINUTE]
/** How long to wait after this many wrong tries. */
const waitFor = (wrong: number) =>
  wrong < FREE_TRIES ? 0 : (WAITS[Math.min(wrong - FREE_TRIES, WAITS.length - 1)] ?? 0)
const SAVE_WAIT_EVERY = 5 * SECOND
/** How often it looks whether someone is still there. */
const LOOK_EVERY = 5 * SECOND

const NO_LOCK = { after: 0, fingerprint: false, digits: 0, waitLeft: 0 } as const

export type JournalLock = ReturnType<typeof openJournalLock>

export function openJournalLock(accountId: string, device: Device = thisDevice(accountId)) {
  const { storage, marker, wall, steady, every } = device
  const key = keyOf(accountId)
  let kept: Kept | null = null
  let state: LockState = { phase: 'checking', ...NO_LOCK }
  let awaySince: Moment | null = null
  let lastUse: Moment | null = null
  let stopCounting = () => {}
  let stopLooking = () => {}

  const thisMoment = (): Moment => ({ wall: wall(), steady: steady() })
  /** By the clock that ran further. The steady one stands still while a device sleeps, and the other can be changed. */
  const sinceThen = (then: Moment) => Math.max(wall() - then.wall, steady() - then.steady)

  const listeners = new Set<() => void>()
  const show = (phase: LockState['phase']) => {
    state = {
      phase,
      ...NO_LOCK,
      ...(kept && {
        after: kept.after,
        fingerprint: kept.fingerprint,
        digits: kept.digits,
        waitLeft: kept.waitLeft,
      }),
    }
    if (phase !== 'open') stopWatching()
    else if (!lastUse) watch()
    for (const listener of listeners) listener()
  }

  /**
   * A computer stays on, with the journal on the screen, long after someone has left it. So without a sign of anyone it
   * locks too, after the time that was chosen, or a minute for "at once".
   */
  const lockIfLeft = () => {
    if (!lastUse || !kept || awaySince) return
    if (sinceThen(lastUse) >= Math.max(kept.after, 1) * MINUTE) show('locked')
  }
  const watch = () => {
    lastUse = thisMoment()
    stopLooking = every(LOOK_EVERY, lockIfLeft)
  }
  const stopWatching = () => {
    stopLooking()
    lastUse = null
  }

  const save = async (next: Kept) => {
    kept = next
    await storage.setItem(key, JSON.stringify(next))
  }

  /** One at a time, so that every try is counted. */
  let turn: Promise<unknown> = Promise.resolve()
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const answer = turn.then(work)
    turn = answer.catch(() => {})
    return answer
  }

  /**
   * Writes down how much of the wait is over. Several tabs count the same wait, and the shortest of theirs is right. But one
   * that still counts an older wait takes over what is there now: a wrong try in another tab began a longer one.
   */
  const saveWait = async () => {
    const there = await read()
    if (!kept) return
    if (!there) return load()
    if (there.hash === kept.hash && there.wrong === kept.wrong) {
      return save({ ...kept, waitLeft: Math.min(kept.waitLeft, there.waitLeft) })
    }
    kept = there
    show(state.phase)
    countDown()
  }

  /**
   * The wait is time spent with the app open, by a clock that can't be set. So neither closing the app nor changing
   * the phone's date makes it shorter.
   */
  const countDown = () => {
    stopCounting()
    if (!kept || kept.waitLeft <= 0) return
    let last = steady()
    let savedAt = last
    stopCounting = every(SECOND / 4, () => {
      if (!kept) return stopCounting()
      const now = steady()
      kept = { ...kept, waitLeft: Math.max(0, kept.waitLeft - (now - last)) }
      last = now
      if (kept.waitLeft === 0) stopCounting()
      if (kept.waitLeft === 0 || now - savedAt >= SAVE_WAIT_EVERY) {
        savedAt = now
        void inTurn(saveWait).catch((error) => console.error('Lock', error))
      }
      show(state.phase)
    })
  }

  const read = async (): Promise<Kept | null> => {
    try {
      const saved = JSON.parse((await storage.getItem(key)) ?? 'null') as Kept | null
      return saved?.hash ? saved : null
    } catch {
      return null
    }
  }

  const load = async () => {
    kept = await read()
    show(kept || marker.get() ? 'locked' : 'off')
    countDown()
  }

  const remove = async () => {
    stopCounting()
    kept = null
    // The mark goes last: if this is cut short, the journal stays locked instead of open.
    await storage.removeItem(key)
    marker.set(false)
    awaySince = null
    show('off')
  }

  /** Is this the PIN? A wrong one is counted before it is looked at, so closing the app midway doesn't help. */
  const tryPin = async (pin: string): Promise<PinAnswer> => {
    // Another tab may have counted wrong tries, or changed the PIN.
    kept = await read()
    if (!kept) return 'wrong'
    if (kept.waitLeft > 0) {
      show(state.phase)
      countDown()
      return 'wait'
    }
    const wrong = kept.wrong + 1
    const tried = { ...kept, wrong, waitLeft: waitFor(wrong) }
    await save(tried)
    if ((await hashOf(pin, tried.salt, tried.rounds)) === tried.hash) {
      await save({ ...tried, wrong: 0, waitLeft: 0 })
      return 'right'
    }
    show(state.phase)
    countDown()
    return 'wrong'
  }

  const check = (pin: string) => inTurn(() => tryPin(pin))

  return {
    state: () => state,
    subscribe: (callback: () => void) => {
      listeners.add(callback)
      return () => {
        listeners.delete(callback)
      }
    },
    load,

    /** Sets a first PIN or a new one. The journal stays open for whoever set it. Refused while it is locked. */
    setPin: async (pin: string): Promise<void> => {
      if (!isPin(pin)) throw new Error('A PIN has 4 to 6 digits')
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)))
      const hash = await hashOf(pin, salt, ROUNDS)
      // Not before the slow part, because it can lock meanwhile. Another tab may have put a lock on.
      const isTheirs = state.phase === 'open' || (state.phase === 'off' && !marker.get())
      if (!isTheirs) throw new Error('The journal is locked')
      const { after = 1, fingerprint = false } = kept ?? {}
      await save({
        ...{ salt, hash, rounds: ROUNDS, digits: pin.length },
        ...{ after, fingerprint, wrong: 0, waitLeft: 0 },
      })
      marker.set(true)
      show('open')
    },

    /** Changes when it locks, or whether a fingerprint opens it. */
    change: async (choice: Partial<Pick<Kept, 'after' | 'fingerprint'>>): Promise<void> => {
      if (!kept || state.phase !== 'open') return
      await save({ ...kept, ...choice })
      show('open')
    },

    check,

    unlock: async (pin: string): Promise<PinAnswer> => {
      const answer = await check(pin)
      if (answer === 'right') {
        awaySince = null
        show('open')
      }
      return answer
    },

    unlockWithFingerprint: async (): Promise<boolean> => {
      if (!kept?.fingerprint || !(await askFingerprint('Open your journal'))) return false
      if (!kept) return false
      await save({ ...kept, wrong: 0, waitLeft: 0 })
      stopCounting()
      awaySince = null
      show('open')
      return true
    },

    lockNow: () => {
      if (state.phase === 'open') show('locked')
    },

    /** Takes the lock off. Ask for the PIN first, or for signing in again. */
    remove,

    /** Someone is there: a key, a click, a touch. First it looks how long nobody was, as a computer may have slept. */
    used: (): void => {
      lockIfLeft()
      if (lastUse) lastUse = thisMoment()
    },

    /** The app went out of sight, or came back. */
    away: (hidden: boolean): void => {
      // Another tab may have put a lock on, or taken it off.
      if (!hidden && state.phase !== 'checking' && (state.phase !== 'off') !== marker.get()) {
        show('checking')
        void load()
        return
      }
      if (state.phase !== 'open' || !kept) return
      if (hidden) {
        awaySince = thisMoment()
        if (kept.after === 0) show('locked')
        return
      }
      if (!awaySince) return
      // A clock that went backwards was changed, so nobody knows how long it was.
      const isTooLong = wall() < awaySince.wall || sinceThen(awaySince) >= kept.after * MINUTE
      awaySince = null
      if (isTooLong) show('locked')
      // Coming back is a sign of someone.
      else lastUse = thisMoment()
    },

    stop: () => {
      stopCounting()
      stopWatching()
      listeners.clear()
    },
  }
}

/** Signing out: whoever comes next starts without a lock. */
export async function forgetJournalLock(accountId: string): Promise<void> {
  const { storage, marker } = thisDevice(accountId)
  await storage.removeItem(keyOf(accountId))
  marker.set(false)
}

const keyOf = (accountId: string) => `goalwren.journal-lock.${accountId}`

function thisDevice(accountId: string): Device {
  const mark = `${keyOf(accountId)}.on`
  return {
    storage: secureStorage,
    marker: {
      get: () => {
        try {
          return localStorage.getItem(mark) !== null
        } catch {
          return false // storage is blocked, so no lock could be set either
        }
      },
      set: (on) => (on ? localStorage.setItem(mark, 'yes') : localStorage.removeItem(mark)),
    },
    wall: () => Date.now(),
    steady: () => performance.now(),
    every: (ms, run) => {
      const timer = setInterval(run, ms)
      return () => clearInterval(timer)
    },
  }
}

async function hashOf(pin: string, salt: string, rounds: number): Promise<string> {
  const text = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', text.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations: rounds },
    key,
    256,
  )
  return hex(new Uint8Array(bits))
}

const hex = (data: Uint8Array) =>
  Array.from(data, (byte) => byte.toString(16).padStart(2, '0')).join('')
