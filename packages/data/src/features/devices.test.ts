import { expect, it } from 'vitest'
import { offlineData } from '../testing/harness'

const PHONE = '11111111-1111-4111-8111-111111111111'
const LAPTOP = '22222222-2222-4222-8222-222222222222'

it('says once a day that a device is in use, and again after an update', async () => {
  const { data, clock, store, queued } = await offlineData('2026-12-23T04:00:00Z')
  await data.devices.seen(PHONE, 'android', '0.1.0')
  const [row] = await store.db.devices.toArray()
  expect(row).toMatchObject({
    id: PHONE,
    platform: 'android',
    appVersion: '0.1.0',
    lastSeenAt: '2026-12-23T04:00:00.000Z',
    pushToken: null,
  })

  clock.now = '2026-12-23T22:59:00Z' // 23:59 in Lagos
  await data.devices.seen(PHONE, 'android', '0.1.0')
  expect(await store.db.devices.get(PHONE)).toEqual(row)
  await data.devices.seen(PHONE, 'android', '0.2.0')
  expect(await store.db.devices.get(PHONE)).toMatchObject({ appVersion: '0.2.0' })
  clock.now = '2026-12-23T23:01:00Z'
  await data.devices.seen(PHONE, 'android', '0.2.0')
  expect(await store.db.devices.get(PHONE)).toMatchObject({
    lastSeenAt: '2026-12-23T23:01:00.000Z',
  })
  expect(JSON.stringify(await queued('devices'))).not.toContain('push_token')
})

it('knows of another phone as long as that one can have reminders', async () => {
  const { data, clock } = await offlineData('2026-12-01T04:00:00Z')
  await data.devices.seen(LAPTOP, 'windows', '0.1.0')
  expect(await data.devices.hasOtherPhone(PHONE)).toBe(false)
  await data.devices.seen(PHONE, 'android', '0.1.0')
  expect(await data.devices.hasOtherPhone(PHONE)).toBe(false)
  expect(await data.devices.hasOtherPhone(LAPTOP)).toBe(true)
  clock.now = '2026-12-22T04:00:00Z'
  expect(await data.devices.hasOtherPhone(LAPTOP)).toBe(true)
  clock.now = '2026-12-24T04:00:00Z'
  expect(await data.devices.hasOtherPhone(LAPTOP)).toBe(false)
})

it('the server may also reach an iPhone, but a computer doesn’t count that as the Android app', async () => {
  const { data } = await offlineData('2026-12-01T04:00:00Z')
  await data.devices.seen(LAPTOP, 'windows', '0.1.0')
  expect(await data.devices.hasOtherReached(PHONE)).toBe(false)
  await data.devices.seen(PHONE, 'web', '0.1.0')
  expect(await data.devices.hasOtherReached(LAPTOP)).toBe(true)
  expect(await data.devices.hasOtherPhone(LAPTOP)).toBe(false)
})
