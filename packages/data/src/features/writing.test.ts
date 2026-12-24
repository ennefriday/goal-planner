import { beforeEach, describe, expect, it } from 'vitest'
import { fakeServer, offlineData, TestDevice } from '../testing/harness'
import { type EntryText, startWriting, type WritingOptions } from './writing'

const text = (words: string, title: string | null = null): EntryText => ({
  title,
  body: { type: 'doc', text: words },
  plainText: words,
})

/** A clock that only moves when told to, and runs what was planned on the way. */
function clock() {
  let time = 0
  let planned: { at: number; run: () => void }[] = []
  return {
    now: () => time,
    after: (ms: number, run: () => void) => {
      const plan = { at: time + ms, run }
      planned.push(plan)
      return () => {
        planned = planned.filter((other) => other !== plan)
      }
    },
    pass: (ms: number) => {
      const end = time + ms
      for (;;) {
        const next = planned.filter(({ at }) => at <= end).sort((a, b) => a.at - b.at)[0]
        if (!next) break
        time = next.at
        planned = planned.filter((other) => other !== next)
        next.run()
      }
      time = end
    },
  }
}

const id = '11111111-1111-4111-8111-111111111111'
let world: Awaited<ReturnType<typeof offlineData>>
let time: ReturnType<typeof clock>
let shown: string[]
beforeEach(async () => {
  world = await offlineData('2026-12-23T11:00:00Z')
  time = clock()
  shown = []
})
const write = (data = world.data, options: Partial<WritingOptions> = {}) =>
  startWriting(data.journal, {
    id,
    entry: null,
    onNewText: (next) => shown.push(next.plainText ?? ''),
    ...time,
    ...options,
  })
const stored = async (entryId = id) => (await world.data.journal.get(entryId))?.entry

describe('saving', () => {
  it('waits for a short pause, and never longer than a second while someone keeps typing', async () => {
    const saves: string[] = []
    const { journal } = world.data
    const counting = {
      ...journal,
      saveText: (...args: Parameters<typeof journal.saveText>) => {
        saves.push(args[1].plainText)
        return journal.saveText(...args)
      },
    }
    const writing = write({ ...world.data, journal: counting })
    let typed = ''
    for (let key = 0; key < 20; key++) {
      typed += 'a'
      const now = typed
      writing.changed(() => text(now))
      time.pass(100)
    }
    await writing.flush()
    // 2 seconds of typing: at 900, at 1800 and the rest.
    expect(saves.map((save) => save.length)).toEqual([9, 18, 20])
    expect(writing.state()).toMatchObject({ saving: 'saved', exists: true })
    expect((await stored())?.plainText).toBe(typed)
  })

  it('a new entry begins with its first word, with the mood chosen before', async () => {
    const tag = await world.data.journal.createTag('Work')
    const writing = write(undefined, { start: { mood: 4 } })
    await writing.describe({ kind: 'reflection', tagIds: [tag] })
    writing.changed(() => text('  \n'))
    await writing.flush()
    expect(await stored()).toBeUndefined()
    writing.changed(() => text('One'))
    await writing.flush()
    expect(await world.data.journal.get(id)).toMatchObject({
      entry: { mood: 4, kind: 'reflection', day: '2026-12-23', plainText: 'One' },
      tags: [{ name: 'Work' }],
    })
    await writing.describe({ mood: null, tagIds: [] })
    expect(await world.data.journal.get(id)).toMatchObject({ entry: { mood: null }, tags: [] })
  })

  it('opening and leaving a new entry leaves nothing behind, and neither does taking it all back', async () => {
    await write().close()
    expect(await world.store.db.journal_entries.count()).toBe(0)
    const writing = write()
    writing.changed(() => text('One'))
    await writing.flush()
    writing.changed(() => text(''))
    await writing.close()
    expect(await stored()).toBeUndefined()
    expect(await world.data.trash.list()).toEqual([])
  })

  it('leaving saves what was typed a moment ago', async () => {
    const writing = write()
    writing.changed(() => text('One'))
    await writing.close()
    expect((await stored())?.plainText).toBe('One')
  })

  it('a goal that was deleted meanwhile does not keep the words from being saved', async () => {
    const goalId = await world.data.goals.create({ title: 'Run' })
    const writing = write(undefined, { start: { goalId } })
    await world.data.goals.trash(goalId)
    writing.changed(() => text('One'))
    await writing.flush()
    expect(await stored()).toMatchObject({ plainText: 'One', goalId: null })
  })

  it('an entry deleted under someone who is writing comes back with their words', async () => {
    const writing = write()
    writing.changed(() => text('One'))
    await writing.flush()
    await world.data.journal.trash(id)
    writing.changed(() => text('One two'))
    await writing.flush()
    expect((await stored())?.plainText).toBe('One two')
  })

  it('what could not be saved is kept and tried again', async () => {
    const { journal } = world.data
    let broken = true
    const writing = write({
      ...world.data,
      journal: {
        ...journal,
        saveText: (...args) =>
          broken ? Promise.reject(new Error('The disk is full')) : journal.saveText(...args),
      },
    })
    writing.changed(() => text('One'))
    await writing.flush()
    expect(writing.state().saving).toBe('failed')
    broken = false
    time.pass(3000)
    await writing.flush()
    expect(writing.state()).toMatchObject({ saving: 'saved', problem: null })
    expect((await stored())?.plainText).toBe('One')
  })
})

describe('two devices', () => {
  const devices = async () => {
    const server = fakeServer()
    const user = await server.newUser()
    const phone = await TestDevice.start(server, user)
    const laptop = await TestDevice.start(server, user)
    const settle = async () => {
      for (let round = 0; round < 3; round++) {
        await phone.sync.now()
        await laptop.sync.now()
      }
    }
    await phone.data.journal.saveText(id, text('Start'), null, {})
    await settle()
    const sitting = async (device: TestDevice) => {
      const entry = (await device.data.journal.get(id))?.entry ?? null
      const writing = write(device.data, { entry })
      return {
        ...writing,
        type: async (words: string) => {
          writing.changed(() => text(words))
          await writing.flush()
        },
        look: async () => writing.stored((await device.data.journal.get(id))?.entry ?? null),
      }
    }
    const texts = async (device: TestDevice) =>
      (await device.data.journal.versions(id)).map((entry) => entry.plainText)
    return { phone, laptop, settle, sitting, texts }
  }

  it('a text from elsewhere replaces an open one that nobody is typing in', async () => {
    const { phone, laptop, settle, sitting, texts } = await devices()
    const reading = await sitting(phone)
    const writing = await sitting(laptop)
    await writing.type('Start and more')
    await settle()
    await reading.look()
    expect(shown).toEqual(['Start and more'])
    // Going on from there is no clash.
    await reading.type('Start and more, and the end')
    await settle()
    expect(await texts(laptop)).toEqual(['Start and more, and the end'])
  })

  it('it waits while someone is still writing, and never replaces unsaved words', async () => {
    const { phone, laptop, settle, sitting, texts } = await devices()
    const here = await sitting(phone)
    const there = await sitting(laptop)
    await here.type('Here')
    await settle()
    await there.look()
    shown = []
    await there.type('There')
    await settle()
    time.pass(5000)
    await here.look()
    expect(shown).toEqual([])
    here.changed(() => text('Here, still typing'))
    await here.look()
    expect(shown).toEqual([])
    await here.flush()
    await settle()
    expect((await texts(phone)).sort()).toEqual(['Here, still typing', 'There'])
    // Its own text coming back is no news either.
    await here.look()
    time.pass(60_000)
    expect(shown).toEqual([])
  })

  it('whichever version is kept has the tags of both, and is an ordinary entry again', async () => {
    const { phone, settle, sitting, laptop, texts } = await devices()
    const { journal, trash } = phone.data
    await journal.setTags(id, [await journal.createTag('Work')])
    await settle()
    const clash = async () => {
      const here = await sitting(phone)
      const there = await sitting(laptop)
      await here.type('Here')
      await there.type('There')
      await settle()
    }
    await clash()
    const [, copy] = await journal.versions(id)
    const others = await journal.keepOnly(copy?.id ?? '')
    expect(others).toEqual([id])
    await settle()
    expect((await journal.get(copy?.id ?? ''))?.tags).toMatchObject([{ name: 'Work' }])
    expect((await journal.get(copy?.id ?? ''))?.hasOtherVersion).toBe(false)
    await trash.restore('journal_entries', id)
    expect((await journal.get(id))?.hasOtherVersion).toBe(true)

    await journal.keepVersions(id)
    await settle()
    expect(await texts(laptop)).toHaveLength(1)
    expect((await laptop.data.journal.get(copy?.id ?? ''))?.entry.conflictOf).toBeNull()
  })

  it('a long sitting on both sides makes two versions, not twenty', async () => {
    const { phone, laptop, settle, sitting, texts } = await devices()
    const here = await sitting(phone)
    const there = await sitting(laptop)
    for (let round = 1; round <= 10; round++) {
      await here.type(`Here ${round}`)
      await there.type(`There ${round}`)
      await settle()
      await here.look()
      await there.look()
    }
    expect((await texts(phone)).sort()).toEqual(['Here 10', 'There 10'])
    expect((await texts(laptop)).sort()).toEqual(['Here 10', 'There 10'])
  })
})
