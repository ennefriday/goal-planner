import { beforeEach, describe, expect, it } from 'vitest'
import { offlineData } from '../testing/harness'
import { EXPORT_VERSION } from './export'
import { journalMarkdown } from './journal-markdown'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData('2026-12-23T11:00:00Z')
  world.clock.runs = true
})

const area = (name: string) =>
  world.data.categories.create({ name, color: 'career', icon: 'music' })

describe('life areas of one’s own', () => {
  it('keep their colour on everything when deleted, and can be brought back', async () => {
    const { data } = world
    const music = await area('Music')
    const goal = await data.goals.create({ title: 'Play a song', categoryId: music })
    await data.tasks.create({ title: 'Buy strings', categoryId: music })
    await data.habits.create({ name: 'Practise', categoryId: music, schedule: { type: 'daily' } })
    await data.categories.trash(music)

    expect(await data.categories.list()).toEqual([])
    expect((await data.categories.all()).map((each) => each.name)).toEqual(['Music'])
    expect((await data.goals.list())[0]?.area).toMatchObject({ name: 'Music', color: 'career' })
    expect((await data.habits.list())[0]?.area).toMatchObject({ color: 'career' })
    const tree = await data.links.tree(['goals'])
    expect(tree[0]?.area).toMatchObject({ color: 'career' })
    const found = (await data.search.open())('Buy strings')
    expect(found[0]?.area).toMatchObject({ color: 'career' })

    // Other changes still save, and a deleted area can't be chosen afresh.
    await data.goals.update(goal, { title: 'Play two songs' })
    await expect(data.goals.create({ title: 'New', categoryId: music })).rejects.toThrow('trash')

    await data.categories.restore(music)
    expect((await data.categories.list()).map((each) => each.name)).toEqual(['Music'])
  })

  it('refuse a name that is already used, whatever its capitals', async () => {
    const music = await area('Music')
    await expect(area('  music ')).rejects.toThrow('You already have “Music”.')
    const other = await area('Art')
    await expect(world.data.categories.update(other, { name: 'MUSIC' })).rejects.toThrow('Music')
    await world.data.categories.update(music, { name: 'MUSIC' })
    await world.data.categories.trash(music)
    await area('Music')
  })

  it('refuse a name that is too long', async () => {
    await expect(area('a'.repeat(41))).rejects.toThrow()
    await area('a'.repeat(40))
  })

  it('are put in the order the user wants', async () => {
    const ids = [await area('One'), await area('Two'), await area('Three')]
    await world.data.categories.reorder([ids[2], ids[0], ids[1]] as string[])
    expect((await world.data.categories.list()).map((each) => each.name)).toEqual([
      'Three',
      'One',
      'Two',
    ])
    await area('Four')
    expect((await world.data.categories.list()).at(-1)?.name).toBe('Four')
  })

  it('leave the ten that come with Goalwren alone', async () => {
    const id = crypto.randomUUID()
    await world.store.write((writer) =>
      writer.save('categories', id, { name: 'Health', color: 'health', isDefault: true }),
    )
    await expect(world.data.categories.trash(id)).rejects.toThrow('stays')
    await expect(world.data.categories.update(id, { name: 'Gym' })).rejects.toThrow('stays')
  })
})

describe('export', () => {
  const read = async () => {
    const files = await world.data.export.all({ email: 'me@example.com', locale: 'en-GB' })
    return { ...files, json: JSON.parse(files.data) }
  }

  it('holds everything the user saved, as it was saved', async () => {
    const { data } = world
    await data.profile.update({ displayName: 'Ìyá Adé', weekStart: 'sunday', dayEndsAt: 150 })
    await data.notificationSettings.update('habits', { time: '07:30' })
    const music = await area('Orin 🎵')
    const goal = await data.goals.create({
      title: 'Learn 漢字 and Ọ̀rọ̀ 🌱',
      why: 'For Mum',
      categoryId: music,
    })
    const plan = await data.plans.create({ title: 'Winter', parent: { type: 'goals', id: goal } })
    await data.milestones.create({ title: 'Ten words', parent: { type: 'plans', id: plan } })
    await data.tasks.create({
      title: 'Buy a book',
      parent: { type: 'goals', id: goal },
      checklist: [{ title: 'Ask at the shop', done: true }],
    })
    const habit = await data.habits.create({
      name: 'Practise',
      schedule: { type: 'daily' },
      times: [{ time: '18:00' }],
    })
    await data.habits.tick(habit)
    const tag = await data.journal.createTag('família')
    await data.journal.create(
      {
        title: 'A good day ☀️',
        mood: 4,
        body: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Ẹ kú ọjọ́' }] }],
        },
        plainText: 'Ẹ kú ọjọ́',
      },
      [tag],
    )
    const gone = await data.tasks.create({ title: 'Deleted task' })
    await data.tasks.trash(gone)

    const { json, data: text } = await read()
    expect(json).toMatchObject({
      format: 'goalwren-export',
      version: EXPORT_VERSION,
      account: { email: 'me@example.com', name: 'Ìyá Adé' },
      settings: {
        weekStartsOn: 'sunday',
        dayEndsAt: '02:30',
        reminders: [{ type: 'habits', time: '07:30' }],
      },
    })
    expect(json.areas).toEqual([expect.objectContaining({ name: 'Orin 🎵', colour: 'career' })])
    expect(json.goals[0]).toMatchObject({ title: 'Learn 漢字 and Ọ̀rọ̀ 🌱', why: 'For Mum' })
    expect(json.plans[0]).toMatchObject({ title: 'Winter', goalId: goal })
    expect(json.milestones[0]).toMatchObject({ title: 'Ten words', planId: plan })
    expect(json.tasks.map((task: { title: string }) => task.title)).toEqual([
      'Buy a book',
      'Deleted task',
    ])
    expect(json.tasks[0].checklist).toEqual([
      expect.objectContaining({ title: 'Ask at the shop', done: true }),
    ])
    expect(json.tasks[1].deletedAt).toBeTruthy()
    expect(json.habits[0]).toMatchObject({
      name: 'Practise',
      times: [expect.objectContaining({ time: '18:00' })],
      log: [expect.objectContaining({ done: true })],
    })
    expect(json.journal[0]).toMatchObject({ text: 'Ẹ kú ọjọ́', tags: ['família'], mood: 4 })
    expect(json.history.length).toBeGreaterThan(0)
    // Nothing that only the app understands.
    expect(text).not.toMatch(/"rev"|textChangeId|userId|field_times|outbox|:null/)
  })

  it('writes the journal oldest first, with date, mood and tags', async () => {
    const { data, clock } = world
    const tag = await data.journal.createTag('work')
    const words = (plainText: string) => ({ title: null, plainText, body: { type: 'doc' } })
    clock.now = '2026-12-24T11:00:00Z'
    await data.journal.create({ ...words('Second day'), title: 'Later' })
    clock.now = '2026-12-22T11:00:00Z'
    await data.journal.create({ ...words('First day'), mood: 5 }, [tag])
    const gone = await data.journal.create(words('Thrown away'))
    await data.journal.trash(gone)

    const { journal, json } = await read()
    expect(journal).toBe(
      '# Journal\n\n## Tuesday, 22 December 2026\n\n_Mood: Great · Tags: work_\n\nFirst day\n\n---\n\n' +
        '## Thursday, 24 December 2026\n\n### Later\n\nSecond day\n',
    )
    // The trash is part of what is theirs, so the data file has it.
    expect(json.journal).toHaveLength(3)
  })

  it('keeps headings, lists, quotes and bold in the journal', () => {
    const text = (words: string, ...marks: string[]) => ({
      type: 'text',
      text: words,
      marks: marks.map((type) => ({ type })),
    })
    const paragraph = (...content: object[]) => ({ type: 'paragraph', content })
    const item = (content: string, attrs?: object) => ({
      type: 'listItem',
      attrs,
      content: [paragraph(text(content))],
    })
    const written = journalMarkdown(
      [
        {
          day: '2026-12-24',
          title: null,
          mood: null,
          tags: [],
          otherVersion: false,
          plainText: null,
          body: {
            type: 'doc',
            content: [
              { type: 'heading', attrs: { level: 2 }, content: [text('Plans')] },
              paragraph(text('Very ', 'bold'), text('good', 'italic')),
              { type: 'orderedList', attrs: { start: 2 }, content: [item('two'), item('three')] },
              { type: 'taskList', content: [item('done', { checked: true }), item('not')] },
              { type: 'blockquote', content: [paragraph(text('A quote'))] },
            ],
          },
        },
      ],
      'en-GB',
    )
    expect(written).toContain(
      '#### Plans\n\n**Very** *good*\n\n2. two\n3. three\n\n- [x] done\n- [ ] not\n\n> A quote\n',
    )
  })

  it('takes a moment for ten thousand items', async () => {
    const { store } = world
    const base = { createdAt: world.clock.now, updatedAt: world.clock.now, deletedAt: null, rev: 0 }
    await store.db.table('habit_logs').bulkAdd(
      Array.from({ length: 10_000 }, (_, n) => ({
        ...base,
        id: crypto.randomUUID(),
        habitId: `h${n % 20}`,
        day: '2026-12-01',
        done: true,
      })),
    )
    const started = performance.now()
    await read()
    expect(performance.now() - started).toBeLessThan(5000)
  })
})
