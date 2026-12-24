/** The app's own calls against the real push functions, so that the two can't drift apart. */
import type { ReminderSlot } from '@goalwren/domain'
import { afterAll, expect, it } from 'vitest'
import { type PushItem, pushServer } from '../src/sync/push'
import { admin, closePools, realServer, supabaseOver } from './real-server'

afterAll(closePools)

const HABIT = '11111111-1111-4111-8111-111111111111'
const slot: ReminderSlot = { type: 'habit', id: HABIT, day: '2099-01-02', time: '06:00' }
const item = (id: number, slots: ReminderSlot[] = [slot]): PushItem => ({
  id,
  at: `2099-01-02T06:00:0${id}.000Z`,
  title: 'Pray',
  body: '',
  category: 'reminders',
  buttons: 'reminder',
  slots,
})
const rows = async (user: string) =>
  (await admin.query('select * from private.push_devices where user_id = $1', [user])).rows

it('saves, hears what was done elsewhere, and is dropped', async () => {
  const user = await realServer.newUser()
  const client = supabaseOver(user)
  const server = pushServer(async () => client)
  const [phone, laptop] = [crypto.randomUUID(), crypto.randomUUID()]

  const evening: ReminderSlot = { type: 'evening', day: '2099-01-02', time: '20:00' }
  const paused: PushItem = { ...item(3, [{ ...evening, type: 'paused' }]), buttons: undefined }
  // The API gets it as JSON, where what is undefined is left out.
  const items = JSON.parse(JSON.stringify([item(1), item(2, [slot, evening]), paused]))
  expect(await server.save(phone, 'token', items)).toBe('done')
  expect(await rows(user)).toMatchObject([{ device_id: phone, items }])

  const done = [{ type: 'habit' as const, id: HABIT, day: '2099-01-02' }]
  expect(await server.tell(laptop, done)).toBe('done')
  const [row] = await rows(user)
  expect(row.items.map(({ id }: PushItem) => id)).toEqual([2, 3])
  expect(row.items[0].slots).toEqual([evening])
  expect(row.told.map(({ slot }: { slot: unknown }) => slot)).toEqual(done)

  expect(await server.drop(phone)).toBe('done')
  expect(await rows(user)).toEqual([])
})

it('refuses what the app must not send', async () => {
  const user = await realServer.newUser()
  const server = pushServer(async () => supabaseOver(user))
  const twice = [item(1), item(1)]
  expect(await server.save(crypto.randomUUID(), 'token', twice)).toBe('refused')
  const many = Array.from({ length: 201 }, (_, n) => item(n + 1))
  expect(await server.save(crypto.randomUUID(), 'token', many)).toBe('refused')
})
