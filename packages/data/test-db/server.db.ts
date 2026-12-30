/** What only the real server can show: purging, and a server that is behind the device. */
import { afterAll, beforeEach, expect, it } from 'vitest'
import { expectSame, TestDevice } from '../src/testing/harness'
import { admin, closePools, realServer } from './real-server'

afterAll(closePools)

let user: string
let phone: TestDevice
let laptop: TestDevice
beforeEach(async () => {
  user = await realServer.newUser()
  phone = await TestDevice.start(realServer, user)
  laptop = await TestDevice.start(realServer, user)
  await phone.settle()
  await laptop.settle()
})
const settleAll = async () => {
  for (const device of [phone, laptop, phone, laptop]) {
    await device.settle()
    expect(device.sync.status().problems).toEqual([])
  }
  await expectSame(realServer, user, [phone, laptop])
}

it('a new account starts with its profile and ten life areas', async () => {
  expect(await phone.data.categories.list()).toHaveLength(10)
  expect(await phone.data.profile.get()).toMatchObject({ theme: 'system', weekStart: 'monday' })
})

it('the areas of a welcome that began without a connection are the ones the server makes', async () => {
  const other = await realServer.newUser()
  const device = await TestDevice.start(realServer, other)
  device.online = false
  await device.data.welcome.startAnyway()
  await device.data.welcome.saveGoal('run', 'health', 'habit')
  await device.data.welcome.finish()
  device.online = true
  await device.settle()
  expect(device.sync.status().problems).toEqual([])
  const areas = await device.data.categories.list()
  expect(areas).toHaveLength(10)
  expect(areas.every(({ isDefault }) => isDefault)).toBe(true)
  expect((await device.data.goals.list())[0]?.area).toMatchObject({ color: 'health' })
  await expectSame(realServer, other, [device])
})

it('after 30 days in the trash a goal is gone, and its tasks and habits live on', async () => {
  const { data } = phone
  const [area] = await data.categories.list()
  const goal = await data.goals.create({ title: 'Goal', categoryId: area?.id })
  const plan = await data.plans.create({ title: 'Plan', parent: { type: 'goals', id: goal } })
  const parent = { type: 'plans', id: plan } as const
  const task = await data.tasks.create({ title: 'Task', parent })
  const habit = await data.habits.create({ name: 'Habit', schedule: { type: 'daily' }, parent })
  await data.habits.tick(habit)
  const gone = await data.habits.create({ name: 'Gone', schedule: { type: 'daily' } })
  await data.habits.tick(gone)
  await data.habits.trash(gone)
  await data.goals.trash(goal)
  await settleAll()

  for (const table of ['goals', 'plans', 'habits']) {
    await admin.query(
      `update ${table} set deleted_at = deleted_at - interval '31 days' where user_id = $1`,
      [user],
    )
  }
  // The laptop was offline all this time, and still has work for things that no longer exist.
  await laptop.data.trash.restore('habits', gone)
  await laptop.data.habits.untick(gone)
  await laptop.data.tasks
    .create({ title: 'Late', parent: { type: 'tasks', id: task } as never })
    .catch(() => {})
  await admin.query('select purge_trash()')
  await settleAll()

  expect(laptop.sync.status().problems).toEqual([])
  expect(await data.trash.list()).toEqual([])
  expect(await laptop.data.habits.get(gone)).toBeNull()
  expect(await laptop.rows('habit_logs')).toHaveLength(1)
  for (const { data: seen } of [phone, laptop]) {
    expect(await seen.tasks.get(task)).toMatchObject({
      goal: null,
      area: { color: area?.color },
      task: { goalId: null, planId: null, categoryId: area?.id },
    })
    expect(await seen.habits.get(habit)).toMatchObject({
      area: { color: area?.color },
      streak: { current: 1 },
    })
  }
})

it('something new under an item that is gone for good goes up, or goes too', async () => {
  const task = await phone.data.tasks.create({ title: 'Task' })
  const goal = await phone.data.goals.create({ title: 'Goal' })
  await phone.data.goals.trash(goal)
  await settleAll()
  await laptop.data.trash.restore('goals', goal)
  const under = await laptop.data.tasks.create({
    title: 'Under it',
    parent: { type: 'goals', id: goal },
  })
  await laptop.data.goals.update(goal, { progressMode: 'number', numberTarget: 5 })
  await laptop.data.goals.addUpdate(goal, { value: 1 })
  await phone.data.tasks.trash(task)
  await phone.settle()
  await laptop.data.tasks.addChecklistItem(task, { title: 'Item' })
  await admin.query(
    `update goals set deleted_at = deleted_at - interval '31 days' where user_id = $1`,
    [user],
  )
  await admin.query(
    `update tasks set deleted_at = deleted_at - interval '31 days' where user_id = $1`,
    [user],
  )
  await admin.query('select purge_trash()')
  await settleAll()
  expect(laptop.sync.status().problems).toEqual([])
  expect(await laptop.data.goals.list()).toEqual([])
  expect(await laptop.rows('goal_updates')).toEqual([])
  expect(await laptop.rows('checklist_items')).toEqual([])
  expect((await phone.data.tasks.get(under))?.task).toMatchObject({
    title: 'Under it',
    goalId: null,
  })
})

// How it goes when the server says when it was restored is in restore.db.ts.
it('a server that is behind without saying why gets back everything it lacks', async () => {
  const kept = await phone.data.tasks.create({ title: 'In the backup' })
  await settleAll()
  const lost = await phone.data.tasks.create({ title: 'After the backup' })
  await phone.settle()
  // Back to how it was before the last sync.
  await admin.query('delete from activity where user_id = $1 and item_id = $2', [user, lost])
  await admin.query('delete from tasks where user_id = $1 and id = $2', [user, lost])
  await admin.query(
    'update user_sync set rev = (select max(rev) from activity where user_id = $1) where user_id = $1',
    [user],
  )
  await phone.data.tasks.update(kept, { notes: 'Unsent' })
  await phone.settle()
  const onServer = (await realServer.rows(user, 'tasks')).map(({ title, notes }) => [title, notes])
  expect(onServer.sort()).toEqual([
    ['After the backup', null],
    ['In the backup', 'Unsent'],
  ])
  expect((await phone.data.tasks.get(lost))?.task.title).toBe('After the backup')
  await laptop.settle()
  expect((await laptop.data.tasks.get(kept))?.task.notes).toBe('Unsent')
  await settleAll()
})

it('a deleted account says so, and keeps what is on the device', async () => {
  await phone.data.tasks.create({ title: 'Mine' })
  await admin.query('delete from auth.users where id = $1', [user])
  await phone.sync.now()
  expect(phone.sync.status()).toMatchObject({ phase: 'account_gone', waiting: 2 })
})
