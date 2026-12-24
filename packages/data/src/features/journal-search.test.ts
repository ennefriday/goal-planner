import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import type { EntryFilter, FindEntries } from './journal-search'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-23T11:00:00Z')
})
const text = (words: string, title: string | null = null) => ({
  title,
  body: { type: 'doc', text: words },
  plainText: words,
})
const found = (find: FindEntries, words: string, filter?: EntryFilter) =>
  find(words, filter).map(({ entry }) => entry.plainText)

async function seed() {
  const { journal, goals } = world.data
  const family = await journal.createTag('Family')
  const work = await journal.createTag('Work')
  const goalId = await goals.create({ title: 'Run a marathon' })
  await journal.create(
    { ...text('Dinner with Adébáyọ̀ was calm', 'A good evening'), day: '2026-12-20', mood: 5 },
    [family],
  )
  await journal.create({ ...text('A long meeting about money'), day: '2026-12-21', mood: 2 }, [
    work,
  ])
  await journal.create(
    { ...text('Ten slow kilometres'), day: '2026-12-22', mood: 5, goalId, kind: 'reflection' },
    [work],
  )
  return { family, work, goalId }
}

describe('what is found', () => {
  it('looks at titles, texts and tags, and forgives accents and small mistakes', async () => {
    await seed()
    const find = await world.data.journalSearch.open()
    expect(found(find, 'evening')).toEqual(['Dinner with Adébáyọ̀ was calm'])
    expect(found(find, 'adebayo')).toEqual(['Dinner with Adébáyọ̀ was calm'])
    expect(found(find, 'kilometers')).toEqual(['Ten slow kilometres'])
    expect(found(find, 'meetng')).toEqual(['A long meeting about money'])
    expect(found(find, 'family')).toEqual(['Dinner with Adébáyọ̀ was calm'])
    expect(found(find, 'nothing like it')).toEqual([])
    expect(find('money')[0]?.extract).toContainEqual({ text: 'money', match: true })
    expect(find('good')[0]).toMatchObject({
      marks: [{ text: 'A ' }, { text: 'good', match: true }, { text: ' evening' }],
      extract: null,
    })
  })

  it('narrows by tag, mood, kind and goal, with or without words', async () => {
    const { family, work, goalId } = await seed()
    const find = await world.data.journalSearch.open()
    expect(found(find, '', { tagId: work })).toEqual([
      'Ten slow kilometres',
      'A long meeting about money',
    ])
    expect(found(find, '', { mood: 5 })).toHaveLength(2)
    expect(found(find, '', { mood: 5, tagId: family })).toEqual(['Dinner with Adébáyọ̀ was calm'])
    expect(found(find, '', { kind: 'reflection' })).toEqual(['Ten slow kilometres'])
    expect(found(find, '', { goalId })).toEqual(['Ten slow kilometres'])
    expect(found(find, 'meeting', { goalId })).toEqual([])
    expect(found(find, 'slow', { goalId, mood: 5 })).toEqual(['Ten slow kilometres'])
  })
})

it('follows every change', async () => {
  const { journal } = world.data
  const { family } = await seed()
  const answers: FindEntries[] = []
  const watching = world.data
    .watch(world.data.journalSearch.open)
    .subscribe({ next: (find) => answers.push(find) })
  const next = async (count: number) => {
    await expect.poll(() => answers.length).toBeGreaterThanOrEqual(count)
    return answers.at(-1) as FindEntries
  }
  const first = await next(1)
  const id = first('meeting')[0]?.entry.id ?? ''
  const base = first('meeting')[0]?.entry.textChangeId ?? null
  await journal.saveText(id, text('A short walk'), base)
  await expect.poll(async () => found(answers.at(-1) as FindEntries, 'walk')).toHaveLength(1)
  expect(found(answers.at(-1) as FindEntries, 'meeting')).toEqual([])
  await journal.setTags(id, [family])
  await expect.poll(() => found(answers.at(-1) as FindEntries, 'family')).toHaveLength(2)
  await journal.trash(id)
  await expect.poll(() => found(answers.at(-1) as FindEntries, 'walk')).toEqual([])
  watching.unsubscribe()
})

it('stays fast with 1,000 entries', async () => {
  const words =
    'river stone bread light window garden letter market summer winter music paper'.split(' ')
  const { store, data } = world
  await store.db.journal_entries.bulkPut(
    Array.from({ length: 1000 }, (_, n) => {
      const plainText = Array.from({ length: 150 }, (_, w) => words[(n + w * 5) % 12]).join(' ')
      return {
        id: crypto.randomUUID(),
        createdAt: '2026-12-01T00:00:00Z',
        updatedAt: '',
        deletedAt: null,
        rev: 1,
        goalId: null,
        day: '2026-12-01',
        kind: 'daily' as const,
        title: `Entry ${n}`,
        body: {},
        plainText,
        mood: null,
        conflictOf: null,
        textChangeId: null,
      }
    }),
  )
  const opening = performance.now()
  const find = await data.journalSearch.open()
  const opened = performance.now()
  expect(find('windw gard')).toHaveLength(1000)
  const searched = performance.now()
  expect(find('entry 777')[0]?.entry.title).toBe('Entry 777')
  console.info(
    `1,000 entries: open ${Math.round(opened - opening)} ms, search ${Math.round(searched - opened)} ms`,
  )
  // Generous, for a slow machine in the middle of other work. The numbers on a real browser are in the e2e test.
  expect(opened - opening).toBeLessThan(5000)
  expect(searched - opened).toBeLessThan(1000)
})
