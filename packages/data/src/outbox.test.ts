import { beforeEach, describe, expect, it } from 'vitest'
import { saveIncoming } from './incoming'
import { confirm, reject, takeBatch } from './outbox'
import { offlineData } from './testing/harness'
import { toWire } from './wire'

const NOW = '2026-12-23T11:00:00.000Z'
const LATER = '2026-12-23T11:05:00.000Z'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  world = await offlineData(NOW)
})
const queue = () => world.store.db.outbox.orderBy('seq').toArray()
const send = (limit = 500) =>
  takeBatch(world.store.db, limit, { serverNow: Date.parse(world.clock.now), offset: 0 })
const answer = async (status: 'applied' | 'outdated' | 'gone') =>
  confirm(
    world.store.db,
    (await send()).changes.map(({ id }) => ({ change_id: id, status })),
    1,
  )
/** A task the server already has. */
const knownTask = async () => {
  const id = await world.data.tasks.create({ title: 'Task' })
  await answer('applied')
  return id
}

describe('joining unsent changes', () => {
  it('joins edits of the same field, and keeps different fields apart with their own times', async () => {
    const id = await knownTask()
    await world.data.tasks.update(id, { title: 'A' })
    await world.data.tasks.update(id, { title: 'B' })
    world.clock.now = LATER
    await world.data.tasks.update(id, { notes: 'N' })
    expect((await queue()).map(({ change }) => [change.fields, change.edited_at])).toEqual([
      [{ title: 'B' }, NOW],
      [{ notes: 'N' }, LATER],
    ])
  })

  it('joins everything into a row that only this device knows', async () => {
    const id = await world.data.tasks.create({ title: 'A' })
    await world.data.tasks.update(id, { notes: 'N', priority: 2 })
    const mine = (await queue()).filter((entry) => entry.rowId === id)
    expect(mine.map((entry) => entry.change.fields)).toMatchObject([
      { title: 'A', notes: 'N', priority: 2 },
    ])
  })

  it('never puts a link ahead of the row it links to', async () => {
    const id = await world.data.tasks.create({ title: 'Task' })
    const goal = await world.data.goals.create({ title: 'Goal' })
    await world.data.tasks.update(id, { parent: { type: 'goals', id: goal } })
    const order = (await queue()).filter(({ table }) => table === 'tasks' || table === 'goals')
    expect(order.map((entry) => entry.rowId)).toEqual([id, goal, id])
  })
})

describe('answers', () => {
  it('a losing edit gives way to what the device had before it', async () => {
    const id = await knownTask()
    await world.data.tasks.update(id, { title: 'Too late' })
    await answer('outdated')
    expect((await world.data.tasks.get(id))?.task.title).toBe('Task')
    expect(await world.store.db.server_rows.count()).toBe(0)
  })

  it('an item that is gone for good disappears, with what still waited for it', async () => {
    const id = await knownTask()
    await world.data.tasks.update(id, { title: 'Edit' })
    const { changes } = await send()
    await world.data.tasks.update(id, { notes: 'Another' })
    await confirm(
      world.store.db,
      changes.map((change) => ({ change_id: change.id, status: 'gone' as const })),
      1,
    )
    expect(await world.store.db.tasks.get(id)).toBeUndefined()
    expect(await queue()).toEqual([])
  })

  it('a refused edit is repaired by the next one, under an id the server has not seen', async () => {
    const id = await knownTask()
    await world.data.tasks.update(id, { title: 'Bad' })
    const { changes, fresh } = await send()
    await world.data.tasks.update(id, { title: 'Good' })
    const refused = changes[0]?.id ?? ''
    await reject(world.store.db, [{ change_id: refused, code: 'bad_value', field: 'title' }], fresh)
    const entries = await queue()
    expect(entries).toMatchObject([{ change: { fields: { title: 'Good' } }, sent: false }])
    expect(entries[0]?.failed).toBeUndefined()
    expect(entries[0]?.change.id).not.toBe(refused)
  })

  it('a refused text keeps its place when only the mood changes: the next text builds on it', async () => {
    const { journal } = world.data
    const text = (words: string) => ({ title: null, body: { words }, plainText: words })
    const id = await journal.create(text('One'))
    const { changes, fresh } = await send()
    const change_id = changes[0]?.id ?? ''
    await reject(world.store.db, [{ change_id, code: 'account_full', field: null }], fresh)
    await journal.update(id, { mood: 4 })
    const [entry] = await queue()
    expect((await journal.get(id))?.entry.textChangeId).toBe(entry?.change.id)
    await journal.saveText(id, text('Two'), (await journal.get(id))?.entry.textChangeId ?? null)
    expect((await queue()).map(({ change }) => change.fields)).toMatchObject([
      { plain_text: 'Two', mood: 4 },
    ])
  })

  it('a refused batch may be split differently, but what was sent before stays as it was', async () => {
    const id = await knownTask()
    await world.data.tasks.update(id, { title: 'Perhaps arrived' })
    await send()
    await world.data.tasks.update(id, { title: 'Next' })
    expect((await queue()).map((entry) => entry.sent)).toEqual([true, false])
    const { changes, fresh } = await send()
    await reject(
      world.store.db,
      [{ change_id: changes[1]?.id ?? '', code: 'x', field: null }],
      fresh,
    )
    expect((await queue()).map((entry) => entry.sent)).toEqual([true, false])
  })
})

describe('rows that arrive while changes wait', () => {
  it('keep the unsent fields and take the rest', async () => {
    const id = await knownTask()
    await world.data.tasks.update(id, { title: 'Mine' })
    const row = await world.store.db.tasks.get(id)
    const incoming = { ...toWire({ ...row, title: 'Theirs', notes: 'Theirs' }), id, rev: 9 }
    await saveIncoming(world.store.db, [{ table: 'tasks', row: incoming }], { rev: 9 })
    expect((await world.data.tasks.get(id))?.task).toMatchObject({ title: 'Mine', notes: 'Theirs' })
    await answer('outdated')
    expect((await world.data.tasks.get(id))?.task.title).toBe('Theirs')
  })

  it('an unsent journal text stays the one the next edit builds on', async () => {
    const { journal } = world.data
    const text = (words: string) => ({ title: null, body: { words }, plainText: words })
    const id = await journal.create(text('Start'))
    await answer('applied')
    const base = (await journal.get(id))?.entry.textChangeId ?? null
    const mine = await journal.saveText(id, text('Mine'), base)
    const row = await world.store.db.journal_entries.get(id)
    const theirs = { ...row, ...text('Theirs'), textChangeId: crypto.randomUUID() }
    const incoming = { ...toWire(theirs), id, rev: 9 }
    await saveIncoming(world.store.db, [{ table: 'journal_entries', row: incoming }], { rev: 9 })
    expect((await journal.get(id))?.entry).toMatchObject({ plainText: 'Mine', textChangeId: mine })
  })

  it('a journal text that became the other version gives way to the one that won', async () => {
    const { journal } = world.data
    const text = (words: string) => ({ title: null, body: { words }, plainText: words })
    const id = await journal.create(text('Start'))
    await answer('applied')
    const mine = async (at: string) => {
      world.clock.now = at
      await journal.saveText(id, text('Mine'), (await journal.get(id))?.entry.textChangeId ?? null)
      const row = await world.store.db.journal_entries.get(id)
      const theirs = {
        ...row,
        ...text('Theirs'),
        textChangeId: crypto.randomUUID(),
        updatedAt: '2026-12-23T12:00:00.000Z',
      }
      const incoming = { ...toWire(theirs), id, rev: 9 }
      await saveIncoming(world.store.db, [{ table: 'journal_entries', row: incoming }], { rev: 9 })
      const { changes } = await send()
      const copy_id = crypto.randomUUID()
      await confirm(
        world.store.db,
        changes.map((change) => ({ change_id: change.id, status: 'applied', copy_id })),
        10,
      )
      return (await journal.get(id))?.entry.plainText
    }
    // It waited for a long time, for example because the account was full.
    expect(await mine('2026-12-23T11:30:00.000Z')).toBe('Theirs')
    expect(await mine('2026-12-23T12:30:00.000Z')).toBe('Mine')
  })

  it('from a table this version does not know are left alone', async () => {
    const row = { id: 'x', rev: 1 }
    await saveIncoming(world.store.db, [{ table: 'from_the_future', row }], { rev: 1 })
    expect((await world.store.db.state.get('sync'))?.rev).toBe(1)
  })
})

it('sends big changes in batches the server accepts', async () => {
  const words = 'x'.repeat(90_000)
  for (let n = 0; n < 15; n++) {
    await world.data.journal.create({ title: null, body: { words }, plainText: words })
  }
  const { changes } = await send()
  expect(changes.length).toBeLessThan(15)
  expect(JSON.stringify(changes).length).toBeLessThan(2_100_000)
})
