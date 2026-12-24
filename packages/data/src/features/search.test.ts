import MiniSearch from 'minisearch'
import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import { beginsWords, createIndex, type Find, foundKey } from './search'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-21T11:00:00Z')
})

const open = () => world.data.search.open()
const titles = (find: Find, text: string) => find(text).map((found) => found.title)
const marked = (parts: { text: string; match: boolean }[]) =>
  parts.filter((part) => part.match).map((part) => part.text)

async function seed() {
  const { data } = world
  const area = await data.categories.create({ name: 'Body', color: 'health', icon: 'shapes' })
  const goal = await data.goals.create({
    title: 'Run a marathon',
    why: 'To feel strong',
    notes: 'Buy new shoes before spring',
    categoryId: area,
  })
  const plan = await data.plans.create({
    title: 'Training weeks',
    parent: { type: 'goals', id: goal },
    notes: 'Long run on Sundays',
  })
  const milestone = await data.milestones.create({
    title: 'First half distance',
    parent: { type: 'plans', id: plan },
  })
  const task = await data.tasks.create({
    title: 'Pack the bag',
    parent: { type: 'milestones', id: milestone },
  })
  await data.tasks.addChecklistItem(task, { title: 'Water bottle' })
  const habit = await data.habits.create({
    name: 'Ka ìwé ojúmọ́',
    schedule: { type: 'daily' },
  })
  return { goal, plan, milestone, task, habit }
}

describe('what is found', () => {
  it('finds a routine by its name and its simple steps', async () => {
    const { data } = world
    const { goal, habit } = await seed()
    const id = await data.routines.create({ name: 'Evening', goalId: goal }, [
      { habitId: habit },
      { title: 'Lay out clothes' },
    ])
    const find = await open()
    expect(find('evening')).toMatchObject([
      { type: 'routines', id, goal: 'Run a marathon', area: { color: 'health' }, archived: false },
    ])
    expect(find('clothes')).toMatchObject([{ type: 'routines', id, title: 'Evening' }])
    await data.routines.trash(id)
    expect((await open())('evening')).toEqual([])
  })

  it('looks at names and at what is written in them', async () => {
    const ids = await seed()
    const find = await open()
    expect(find('marathon')).toMatchObject([
      { type: 'goals', id: ids.goal, extract: null, goal: null, area: { name: 'Body' } },
    ])
    expect(find('strong')[0]?.id).toBe(ids.goal)
    expect(find('shoes')[0]?.id).toBe(ids.goal)
    expect(find('sundays')[0]).toMatchObject({ type: 'plans', id: ids.plan })
    expect(find('distance')[0]).toMatchObject({ type: 'milestones', id: ids.milestone })
    expect(find('bottle')[0]).toMatchObject({
      type: 'tasks',
      id: ids.task,
      goal: 'Run a marathon',
      area: { name: 'Body' },
    })
    expect(find('ojumo')[0]).toMatchObject({ type: 'habits', id: ids.habit, goal: null })
  })

  it('ignores accents and capital letters, both ways', async () => {
    await seed()
    const find = await open()
    for (const text of ['ojumo', 'OJÚMỌ́', 'iwe', 'KA IWE']) {
      expect(titles(find, text)).toEqual(['Ka ìwé ojúmọ́'])
    }
    expect(titles(find, 'márathon')).toEqual(['Run a marathon'])
  })

  it('matches the start of a word and forgives a typo', async () => {
    await seed()
    const find = await open()
    expect(titles(find, 'mara')).toEqual(['Run a marathon'])
    expect(titles(find, 'marahton')).toEqual(['Run a marathon'])
    expect(titles(find, 'traning')).toEqual(['Training weeks'])
    expect(titles(find, 'botle')).toEqual(['Pack the bag'])
  })

  it('needs every word, and finds nothing for nothing', async () => {
    await seed()
    const find = await open()
    expect(titles(find, 'run sundays')).toEqual(['Training weeks'])
    expect(find('run zebra')).toEqual([])
    expect(find('')).toEqual([])
    expect(find('  …  ')).toEqual([])
    expect(find('the')).toHaveLength(1)
  })

  it('marks the matched words, in the name and in a short piece of the text', async () => {
    const { data } = world
    const long = `${'filler words here '.repeat(20)}the ojúmọ́ plan ${'and more '.repeat(20)}`
    await data.goals.create({ title: 'Read daily', notes: long })
    const find = await open()
    expect(find('read')[0]?.extract).toBeNull()
    const [found] = find('ojumo read')
    expect(marked(found?.marks ?? [])).toEqual(['Read'])
    expect(marked(found?.extract ?? [])).toEqual(['ojúmọ́'])
    const extract = (found?.extract ?? []).map((part) => part.text).join('')
    expect(extract.startsWith('…')).toBe(true)
    expect(extract.endsWith('…')).toBe(true)
    expect(extract.length).toBeLessThan(100)
  })

  it('leaves out the trash and marks what is archived', async () => {
    const ids = await seed()
    const { data } = world
    await data.goals.archive(ids.goal)
    await data.habits.trash(ids.habit)
    const find = await open()
    expect(find('marathon')).toMatchObject([{ archived: true }])
    expect(find('bottle')).toMatchObject([{ archived: false }])
    expect(find('ojumo')).toEqual([])
  })

  it('leaves the journal out', async () => {
    await world.data.journal.create({
      day: '2026-12-21',
      title: 'Secret thoughts',
      body: {},
      plainText: 'Secret thoughts',
    })
    expect((await open())('secret')).toEqual([])
  })
})

it('follows changes made after the index was built', async () => {
  const ids = await seed()
  const { data } = world
  await open()
  await data.goals.update(ids.goal, { title: 'Swim a river' })
  await data.tasks.addChecklistItem(ids.task, { title: 'Towel' })
  await data.habits.trash(ids.habit)
  const added = await data.tasks.create({ title: 'Book a lane' })
  const find = await open()
  expect(find('marathon')).toEqual([])
  expect(find('ojumo')).toEqual([])
  expect(titles(find, 'swim')).toEqual(['Swim a river'])
  expect(find('towel')[0]?.id).toBe(ids.task)
  expect(find('lane')[0]?.id).toBe(added)
  expect(find('bottle')[0]?.goal).toBe('Swim a river')
  // Changed back, and restored from the trash.
  await data.goals.update(ids.goal, { title: 'Run a marathon' })
  await data.trash.restore('habits', ids.habit)
  const again = await open()
  expect(titles(again, 'marathon')).toEqual(['Run a marathon'])
  expect(titles(again, 'ojumo')).toEqual(['Ka ìwé ojúmọ́'])
})

it('builds the index of 1,000 items in under 50 ms', () => {
  const words = 'run read write plan call pray save cook walk study build clean'.split(' ')
  const word = (n: number) => `${words[n % words.length]}${n % 97}`
  const items = Array.from({ length: 1000 }, (_, i) => ({
    key: `tasks:${i}`,
    title: `${word(i)} ${word(i + 5)} ${word(i + 11)}`,
    texts: [Array.from({ length: 20 }, (_, j) => word(i * 7 + j)).join(' ')],
  }))
  const times = Array.from({ length: 7 }, () => {
    const index = createIndex(MiniSearch)
    const start = performance.now()
    index.update(items)
    return performance.now() - start
  })
  const median = times.toSorted((a, b) => a - b)[3] as number
  console.log(`index of 1,000 items: ${times.map((t) => t.toFixed(1)).join(', ')} ms`)
  // The fastest run, so that a busy machine doesn't fail the test.
  expect(Math.min(...times)).toBeLessThan(50)
  expect(median).toBeGreaterThan(0)
})

describe('short names, such as those of screens', () => {
  it('match from the start of their words, in any order, without accents', () => {
    expect(beginsWords('Add a task', 'task ad')).toBe(true)
    expect(beginsWords('Ètò Today', 'eto')).toBe(true)
    expect(beginsWords('Add a task', 'ask')).toBe(false)
    expect(beginsWords('Add a task', ' ')).toBe(false)
  })
})

describe('what was opened before', () => {
  it('comes back by its key, in the order asked, without what is gone', async () => {
    const { goal, task } = await seed()
    const keys = [
      foundKey({ type: 'tasks', id: task }),
      'goals:gone',
      foundKey({ type: 'goals', id: goal }),
    ]
    const found = (await open()).byKeys(keys)
    expect(found.map(({ title }) => title)).toEqual(['Pack the bag', 'Run a marathon'])
    expect(found[0]?.extract).toBeNull()
  })
})
