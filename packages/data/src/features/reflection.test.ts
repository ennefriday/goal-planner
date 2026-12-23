import { beforeEach, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-23T11:00:00Z')
})
const text = (words: string) => ({
  title: null,
  body: { type: 'doc', text: words },
  plainText: words,
})

it('both halves of a check-in are one row, and the next morning sees what to improve', async () => {
  const { checkIns } = world.data
  await checkIns.saveMorning({ topTaskIds: [] })
  await checkIns.saveEvening({ mood: 3, improve: 'Start earlier', win: ' ' })
  await expect(checkIns.saveEvening({ mood: 6 })).rejects.toThrow('from 1 to 5')
  expect(await checkIns.list()).toMatchObject([
    { day: '2026-12-23', mood: 3, win: null, improve: 'Start earlier', topTaskIds: [] },
  ])
  expect(await checkIns.improveFor('2026-12-24')).toBe('Start earlier')
  expect(await checkIns.improveFor('2026-12-23')).toBeNull()
})

it('typing in the journal makes one change until it is sent, then the next builds on it', async () => {
  const { data, store } = world
  const id = await data.journal.create(text('One'))
  let base = (await data.journal.get(id))?.entry.textChangeId ?? null
  base = await data.journal.saveText(id, text('One two'), base)
  expect(await store.db.outbox.toArray()).toMatchObject([
    { isNew: true, change: { id: base, fields: { plain_text: 'One two' } } },
  ])
  await store.db.outbox.toCollection().modify({ sent: true })
  const next = await data.journal.saveText(id, text('One two three'), base)
  expect((await store.db.outbox.toArray())[1]?.change).toMatchObject({ id: next, base })
  expect(next).not.toBe(base)
  // The same text again is no change.
  expect(await data.journal.saveText(id, text('One two three'), next)).toBe(next)
  expect(await store.db.outbox.count()).toBe(2)
})

it('two editors open on one text do not swallow each other', async () => {
  const { data, store } = world
  const id = await data.journal.create(text('Start'))
  await store.db.outbox.clear()
  const base = (await data.journal.get(id))?.entry.textChangeId ?? null
  await data.journal.saveText(id, text('In one tab'), base)
  await data.journal.saveText(id, text('In another tab'), base)
  const changes = (await store.db.outbox.toArray()).map((entry) => entry.change)
  expect(changes).toMatchObject([
    { base, fields: { plain_text: 'In one tab' } },
    { base, fields: { plain_text: 'In another tab' } },
  ])
})

it('tags are reused by name, and a list never splits a day', async () => {
  const { journal } = world.data
  const tag = await journal.createTag('Work')
  expect(await journal.createTag(' work ')).toBe(tag)
  const days = ['2026-12-20', '2026-12-21', '2026-12-21', '2026-12-22']
  for (const day of days) await journal.create({ ...text(day), day }, [tag])
  const page = await journal.list({ limit: 2 })
  expect(page.map(({ entry }) => entry.day)).toEqual(['2026-12-22', '2026-12-21', '2026-12-21'])
  const rest = await journal.list({ limit: 2, before: page.at(-1)?.entry.day })
  expect(rest.map(({ entry }) => entry.day)).toEqual(['2026-12-20'])
  const [first] = rest
  expect(first?.tags.map(({ name }) => name)).toEqual(['Work'])
  await journal.setTags(first?.entry.id ?? '', [])
  expect((await journal.get(first?.entry.id ?? ''))?.tags).toEqual([])
  await journal.setTags(first?.entry.id ?? '', [tag])
  expect((await journal.get(first?.entry.id ?? ''))?.tags).toHaveLength(1)
})
