import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { IDBFactory } from 'fake-indexeddb'
import { expect, it } from 'vitest'
import { sendAgain } from './again'
import { createDatabase, NEW_STATE } from './db'
import { saveIncoming } from './incoming'
import { offlineData } from './testing/harness'

const [CREATED, LATER, LAST] = [
  '2026-12-20T10:00:00.000Z',
  '2026-12-21T10:00:00.000Z',
  '2026-12-22T10:00:00.000Z',
]
const task = (id: string, rev: number, times: Record<string, string>, fields = {}) => ({
  table: 'tasks',
  row: {
    ...{ id, rev, title: 'Task', status: 'todo', created_at: CREATED, deleted_at: null },
    ...{ updated_at: Object.values(times).sort().at(-1), field_times: times, ...fields },
  },
})
const lost = async (rows: Parameters<typeof saveIncoming>[1], rev: number) => {
  const { store } = await offlineData('2026-12-23T11:00:00.000Z')
  await saveIncoming(store.db, rows, { rev: 100 })
  await sendAgain(store.db, { restoredAt: LAST, rev })
  const entries = await store.db.outbox.orderBy('seq').toArray()
  return { store, changes: entries.map(({ change }) => change) }
}

it('sends only what was changed after the backup, each field with its own time', async () => {
  const { store, changes } = await lost(
    [
      task('in-the-backup', 50, { title: CREATED }),
      task('after-it', 51, { title: LAST, notes: LATER }, { notes: 'Note' }),
    ],
    50,
  )
  expect(changes.map(({ row_id, edited_at, fields }) => [row_id, edited_at, fields])).toEqual([
    ['after-it', CREATED, { title: 'Task', notes: 'Note' }],
    ['after-it', LATER, { title: 'Task', notes: 'Note' }],
    ['after-it', LAST, { title: 'Task' }],
  ])
  expect(changes.every(({ again }) => again)).toBe(true)
  expect(await store.db.state.get('sync')).toMatchObject({ rev: 0, restoredAt: LAST })
})

it('says nothing about a row nobody ever touched', async () => {
  const profile = { id: 'ada', rev: 60, created_at: CREATED, updated_at: CREATED, deleted_at: null }
  const fields = { theme: 'system', week_start: 'monday', day_ends_at: 0, field_times: {} }
  const { store, changes } = await lost([{ table: 'profiles', row: { ...profile, ...fields } }], 50)
  expect(changes).toEqual([])
  expect(await store.db.server_rows.count()).toBe(0)
})

it('sends deletions first for what is gone, and last for what is in the trash', async () => {
  const { changes } = await lost(
    [
      task('trashed', 60, { title: CREATED, deleted_at: LATER }, { deleted_at: LATER }),
      { table: 'tasks', row: { id: 'gone', rev: 61, purged_at: LAST } },
      { table: 'habit_logs', row: { id: 'log-of-a-gone-habit', rev: 62, purged_at: LAST } },
      { table: 'tasks', row: { id: 'gone-before', rev: 40, purged_at: CREATED } },
    ],
    50,
  )
  expect(changes.map(({ row_id, edited_at, fields }) => [row_id, edited_at, fields])).toEqual([
    ['gone', LAST, { deleted_at: LAST }],
    ['trashed', CREATED, { title: 'Task' }],
    ['trashed', LATER, { deleted_at: LATER }],
  ])
})

it('leaves half of something to a device that has all of it', async () => {
  const times = { title: CREATED }
  const { store, changes } = await lost(
    [
      // The connection broke before the habit and the area were here.
      {
        table: 'habit_logs',
        row: {
          ...{ id: 'log', rev: 60, habit_id: 'not-here', day: '2026-12-20', done: true },
          ...{ created_at: CREATED, updated_at: CREATED, deleted_at: null, field_times: {} },
        },
      },
      task('one', 61, times, { category_id: 'not-here' }),
    ],
    50,
  )
  expect(changes.map(({ row_id, fields }) => [row_id, fields])).toEqual([
    ['one', { title: 'Task' }],
  ])
  expect(await store.db.habit_logs.count()).toBe(0)
  expect((await store.db.tasks.get('one'))?.categoryId).toBe('not-here')
})

it('puts what still waited behind it, and tries what was refused once more', async () => {
  const { store, data } = await offlineData('2026-12-23T11:00:00.000Z')
  await saveIncoming(store.db, [task('one', 60, { title: LATER })], { rev: 100 })
  await data.tasks.update('one', { title: 'Mine' })
  await store.db.outbox.toCollection().modify({ failed: { code: 'missing_field', field: null } })
  await sendAgain(store.db, { restoredAt: LAST, rev: 50 })
  const entries = await store.db.outbox.orderBy('seq').toArray()
  expect(entries.map(({ change }) => change.fields.title)).toEqual(['Task', 'Task', 'Mine'])
  expect(entries.some(({ failed }) => failed)).toBe(false)
  expect((await store.db.tasks.get('one'))?.title).toBe('Mine')
})

it('a device of an older version keeps everything, and downloads once more', async () => {
  Object.assign(Dexie.dependencies, { indexedDB: new IDBFactory() })
  const now = createDatabase('ada')
  const older = new Dexie(now.name)
  const stores = now.tables.filter(({ name }) => name !== 'field_times')
  older
    .version(1)
    .stores(
      Object.fromEntries(
        stores.map(({ name, schema }) => [
          name,
          [schema.primKey, ...schema.indexes].map(({ src }) => src).join(),
        ]),
      ),
    )
  await older.table('state').add({ ...NEW_STATE, rev: 57, complete: true })
  await older.table('tasks').add({ id: 'one', title: 'Kept' })
  await older.table('outbox').add({ table: 'tasks', rowId: 'one' })
  older.close()

  await now.open()
  expect(await now.state.get('sync')).toMatchObject({ rev: 0, complete: true })
  expect(await now.tasks.count()).toBe(1)
  expect(await now.outbox.count()).toBe(1)
  now.close()
})
