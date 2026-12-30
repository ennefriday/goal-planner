// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const fingerprint = vi.hoisted(() => ({ ask: vi.fn() }))
vi.mock('./biometrics', () => ({ askFingerprint: fingerprint.ask }))
vi.mock('./secure-storage', () => ({ secureStorage: {} }))

import { openJournalLock } from './journal-lock'

const MINUTE = 60_000

/** A phone: what it keeps survives a restart, its date can be changed, and its steady clock can't. */
function phone() {
  const saved = new Map<string, string>()
  const time = { wall: 1_000_000_000, steady: 0 }
  let marked = false
  let timers = new Set<() => void>()
  /** Another tab, next to those that are open. */
  const open = async () => {
    const lock = openJournalLock('me', {
      storage: {
        getItem: async (key) => saved.get(key) ?? null,
        setItem: async (key, value) => void saved.set(key, value),
        removeItem: async (key) => void saved.delete(key),
      },
      marker: { get: () => marked, set: (on) => (marked = on) },
      wall: () => time.wall,
      steady: () => time.steady,
      every: (_, run) => {
        timers.add(run)
        return () => timers.delete(run)
      },
    })
    await lock.load()
    return lock
  }
  const start = () => {
    timers = new Set()
    return open()
  }
  return {
    saved,
    time,
    start,
    open,
    /** Time passes while the app is open. */
    pass: (ms: number) => {
      time.wall += ms
      time.steady += ms
      for (const run of [...timers]) run()
    },
    kept: () => JSON.parse([...saved.values()][0] ?? 'null'),
  }
}

let device: ReturnType<typeof phone>
beforeEach(() => {
  device = phone()
  fingerprint.ask.mockReset()
})
const wrongly = async (lock: Awaited<ReturnType<typeof device.start>>, times: number) => {
  const answers = []
  for (let n = 0; n < times; n++) answers.push(await lock.unlock('0000'))
  return answers
}

describe('the PIN', () => {
  it('there is no lock until one is set, and it is locked at every start after that', async () => {
    const lock = await device.start()
    expect(lock.state().phase).toBe('off')
    await lock.setPin('4826')
    expect(lock.state()).toMatchObject({ phase: 'open', after: 1, digits: 4 })
    const again = await device.start()
    expect(again.state().phase).toBe('locked')
    expect(await again.unlock('1234')).toBe('wrong')
    expect(again.state().phase).toBe('locked')
    expect(await again.unlock('4826')).toBe('right')
    expect(again.state().phase).toBe('open')
  })

  it('has 4 to 6 digits', async () => {
    const lock = await device.start()
    for (const bad of ['123', '1234567', '12a4', '', '１２３４']) {
      await expect(lock.setPin(bad)).rejects.toThrow('4 to 6')
    }
    await lock.setPin('123456')
    expect(lock.state().digits).toBe(6)
  })

  it('is never kept, only a salted slow hash that differs each time', async () => {
    const lock = await device.start()
    await lock.setPin('482615')
    const first = device.kept()
    expect(JSON.stringify([...device.saved])).not.toContain('482615')
    expect(first.rounds).toBeGreaterThanOrEqual(200_000)
    await lock.setPin('482615')
    expect(device.kept().hash).not.toBe(first.hash)
    expect(device.kept().salt).not.toBe(first.salt)
  })

  it('a new PIN keeps the other choices', async () => {
    const lock = await device.start()
    await lock.setPin('1111')
    await lock.change({ after: 5, fingerprint: true })
    await lock.setPin('22222')
    expect(lock.state()).toMatchObject({ after: 5, fingerprint: true, digits: 5 })
    expect(await lock.check('1111')).toBe('wrong')
    expect(await lock.check('22222')).toBe('right')
  })

  it('no new PIN can be set while it is locked, also when it locked in the middle of that', async () => {
    const lock = await device.start()
    const other = await device.start()
    await lock.setPin('1111')
    const setting = lock.setPin('2222')
    lock.lockNow()
    await expect(setting).rejects.toThrow('locked')
    await expect(lock.setPin('2222')).rejects.toThrow('locked')
    expect(lock.state().phase).toBe('locked')
    // A tab that hasn't noticed the lock yet can't put another one in its place.
    expect(other.state().phase).toBe('off')
    await expect(other.setPin('2222')).rejects.toThrow('locked')
    expect(await lock.unlock('1111')).toBe('right')
  })

  it('a lock that can no longer be read stays shut, and signing in takes it off', async () => {
    const lock = await device.start()
    await lock.setPin('1111')
    device.saved.clear()
    const again = await device.start()
    expect(again.state()).toMatchObject({ phase: 'locked', digits: 0 })
    expect(await again.unlock('1111')).toBe('wrong')
    await again.remove()
    expect(again.state().phase).toBe('off')
    expect((await device.start()).state().phase).toBe('off')
  })
})

describe('wrong tries', () => {
  it('after five it waits, longer each time', async () => {
    const lock = await device.start()
    await lock.setPin('4826')
    lock.lockNow()
    expect(await wrongly(lock, 5)).toEqual(Array(5).fill('wrong'))
    expect(lock.state().waitLeft).toBe(30_000)
    // Even the right one has to wait, and trying it changes nothing.
    expect(await lock.unlock('4826')).toBe('wait')
    device.pass(29_000)
    expect(await lock.unlock('4826')).toBe('wait')
    device.pass(1_000)
    const waits = []
    for (let n = 0; n < 7; n++) {
      expect(await lock.unlock('0000')).toBe('wrong')
      waits.push(lock.state().waitLeft / MINUTE)
      device.pass(20 * MINUTE)
    }
    expect(waits).toEqual([1, 2, 5, 10, 15, 15, 15])
    expect(await lock.unlock('4826')).toBe('right')
    lock.lockNow()
    expect(await wrongly(lock, 1)).toEqual(['wrong'])
    expect(lock.state().waitLeft).toBe(0)
    // Its slow hash is slow on purpose, and this tries it many times.
  }, 20_000)

  it('neither a restart nor another date makes the wait shorter', async () => {
    const lock = await device.start()
    await lock.setPin('4826')
    lock.lockNow()
    await wrongly(lock, 5)
    device.pass(10_000)
    await vi.waitFor(() => expect(device.kept().waitLeft).toBe(20_000))
    device.time.wall += 365 * 24 * 60 * MINUTE
    const again = await device.start()
    expect(again.state().waitLeft).toBe(20_000)
    expect(await again.unlock('4826')).toBe('wait')
    device.time.wall -= 2 * 365 * 24 * 60 * MINUTE
    device.pass(19_000)
    expect(await again.unlock('4826')).toBe('wait')
    device.pass(1_000)
    expect(await again.unlock('4826')).toBe('right')
  })

  it('a try is counted before it is looked at', async () => {
    const lock = await device.start()
    await lock.setPin('4826')
    lock.lockNow()
    await wrongly(lock, 4)
    const trying = lock.unlock('0000')
    await vi.waitFor(() => expect(device.kept().wrong).toBe(5))
    // The app is killed here, before the answer.
    const again = await device.start()
    expect(again.state().waitLeft).toBe(30_000)
    await trying
  })

  it('more tabs don’t make the wait shorter, nor longer', async () => {
    const first = await device.start()
    await first.setPin('4826')
    first.lockNow()
    await wrongly(first, 5)
    const tabs = [first]
    // The others open one after another, while it waits.
    const pass = async (ms: number) => {
      for (let gone = 0; gone < ms; gone += 250) {
        device.pass(250)
        await Promise.resolve()
      }
      await new Promise((done) => setTimeout(done))
    }
    for (let n = 0; n < 12; n++) {
      await pass(1000)
      tabs.push(await device.open())
    }
    const triesWithin = async (seconds: number) => {
      let tries = 0
      for (let gone = 0; gone < seconds; gone++) {
        for (const tab of tabs) {
          if (tab.state().waitLeft === 0 && (await tab.unlock('0000')) === 'wrong') tries++
        }
        await pass(1000)
      }
      return tries
    }
    // One when the 30 seconds are over, and one a minute later, as with a single tab.
    expect(await triesWithin(18 + 60 + 10)).toBe(2)
    expect(device.kept()).toMatchObject({ wrong: 7 })
    // Two minutes from then on the right one opens it.
    await pass(2 * MINUTE)
    expect(await first.unlock('4826')).toBe('right')
  }, 20_000)

  it('two tries at once are both counted', async () => {
    const lock = await device.start()
    await lock.setPin('4826')
    await Promise.all([lock.unlock('0000'), lock.unlock('0001'), lock.unlock('0002')])
    expect(device.kept().wrong).toBe(3)
  })
})

describe('being away', () => {
  const opened = async (after: 0 | 1 | 5) => {
    const lock = await device.start()
    if (lock.state().phase === 'off') await lock.setPin('4826')
    else await lock.unlock('4826')
    await lock.change({ after })
    return lock
  }
  /** Out of sight for this long by each clock. The steady one stands still while a phone sleeps. */
  const goAway = (lock: Awaited<ReturnType<typeof opened>>, wall: number, steady = wall) => {
    lock.away(true)
    device.time.wall += wall
    device.time.steady += steady
    lock.away(false)
    return lock.state().phase
  }

  it('locks at once, or after the time that was chosen', async () => {
    const atOnce = await opened(0)
    atOnce.away(true)
    expect(atOnce.state().phase).toBe('locked')
    const later = await opened(1)
    expect(goAway(later, MINUTE - 1)).toBe('open')
    expect(goAway(later, MINUTE)).toBe('locked')
    const last = await opened(5)
    expect(goAway(last, 4 * MINUTE)).toBe('open')
    expect(goAway(last, 5 * MINUTE)).toBe('locked')
  })

  it('a phone that slept was away too, and a clock set back does not hide it', async () => {
    expect(goAway(await opened(5), 10 * MINUTE, 0)).toBe('locked')
    expect(goAway(await opened(5), 0, 10 * MINUTE)).toBe('locked')
    expect(goAway(await opened(5), -MINUTE, 0)).toBe('locked')
  })

  it('the fingerprint window hides the app for a moment, which does not lock it again', async () => {
    const lock = await opened(0)
    await lock.change({ fingerprint: true })
    lock.lockNow()
    lock.away(true)
    fingerprint.ask.mockResolvedValue(true)
    expect(await lock.unlockWithFingerprint()).toBe(true)
    lock.away(false)
    expect(lock.state().phase).toBe('open')
  })

  it('notices a lock that another tab put on or took off', async () => {
    const one = await device.start()
    const two = await device.start()
    await one.setPin('4826')
    two.away(false)
    expect(two.state().phase).toBe('checking')
    await vi.waitFor(() => expect(two.state().phase).toBe('locked'))
    await one.remove()
    two.away(false)
    await vi.waitFor(() => expect(two.state().phase).toBe('off'))
  })
})

describe('nobody there, with the window still on the screen', () => {
  const opened = async (after: 0 | 1 | 5) => {
    const lock = await device.start()
    if (lock.state().phase === 'off') await lock.setPin('4826')
    else await lock.unlock('4826')
    await lock.change({ after })
    return lock
  }

  it.each([
    [0, 1],
    [1, 1],
    [5, 5],
  ] as const)('set to %i, it locks after %i minutes', async (after, minutes) => {
    const lock = await opened(after)
    device.pass(minutes * MINUTE - 1)
    expect(lock.state().phase).toBe('open')
    device.pass(1)
    expect(lock.state().phase).toBe('locked')
  })

  it('stays open for as long as someone writes', async () => {
    const lock = await opened(1)
    for (let n = 0; n < 30; n++) {
      device.pass(MINUTE / 2)
      lock.used()
    }
    expect(lock.state().phase).toBe('open')
    device.pass(MINUTE)
    expect(lock.state().phase).toBe('locked')
    // Touching it afterwards opens nothing.
    lock.used()
    expect(lock.state().phase).toBe('locked')
  })

  it('a computer that slept is locked by the first touch, before that counts as someone being there', async () => {
    const lock = await opened(5)
    // Nothing runs while it sleeps, and the steady clock may stand still.
    device.time.wall += 60 * MINUTE
    lock.used()
    expect(lock.state().phase).toBe('locked')
  })

  it('a clock that is corrected by a little closes nothing', async () => {
    const lock = await opened(1)
    device.time.wall -= 5000
    lock.used()
    device.pass(1000)
    expect(lock.state().phase).toBe('open')
  })

  it('reading and then being away for a moment are not added up', async () => {
    const lock = await opened(1)
    device.pass(50_000)
    lock.away(true)
    device.pass(50_000)
    lock.away(false)
    device.pass(50_000)
    expect(lock.state().phase).toBe('open')
  })

  it('counts from the moment it was opened, and not while there is no lock', async () => {
    const lock = await device.start()
    device.pass(60 * MINUTE)
    lock.used()
    expect(lock.state().phase).toBe('off')
    await lock.setPin('4826')
    lock.lockNow()
    device.pass(60 * MINUTE)
    await lock.unlock('4826')
    device.pass(MINUTE / 2)
    expect(lock.state().phase).toBe('open')
  })
})

describe('the fingerprint', () => {
  it('only opens it when chosen, and starts the count of wrong tries again', async () => {
    const lock = await device.start()
    await lock.setPin('4826')
    lock.lockNow()
    fingerprint.ask.mockResolvedValue(true)
    expect(await lock.unlockWithFingerprint()).toBe(false)
    expect(fingerprint.ask).not.toHaveBeenCalled()
    await lock.unlock('4826')
    await lock.change({ fingerprint: true })
    lock.lockNow()
    await wrongly(lock, 5)
    fingerprint.ask.mockResolvedValueOnce(false)
    expect(await lock.unlockWithFingerprint()).toBe(false)
    expect(lock.state().phase).toBe('locked')
    expect(await lock.unlockWithFingerprint()).toBe(true)
    expect(lock.state()).toMatchObject({ phase: 'open', waitLeft: 0 })
  })

  it('no choice can be changed while it is locked', async () => {
    const lock = await device.start()
    await lock.setPin('4826')
    lock.lockNow()
    await lock.change({ after: 5, fingerprint: true })
    expect(lock.state()).toMatchObject({ after: 1, fingerprint: false })
  })
})
