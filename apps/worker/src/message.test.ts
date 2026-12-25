import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearMessage, showMessage, sizeOf } from './message'
import { item, slot } from './testing/outside'

const device = { user: 'user-id', token: 'token', platform: 'android' }
const NOW = new Date('2027-01-02T06:00:30.000Z')
beforeEach(() => void vi.useFakeTimers({ now: NOW }))
afterEach(() => void vi.useRealTimers())

it('a reminder is data only, all of it text, and in a hurry', () => {
  const at = '2027-01-02T06:00:00.000Z'
  expect(showMessage(device, item(7, { at }))).toEqual({
    token: 'token',
    data: {
      v: '1',
      kind: 'show',
      user: 'user-id',
      id: '7',
      at,
      title: 'Title 7',
      body: 'Body 7',
      category: 'reminders',
      buttons: 'reminder',
      slots: JSON.stringify([slot(7)]),
    },
    android: { priority: 'HIGH', ttl: '14370s' },
  })
})

it('one without buttons leaves them out', () => {
  const { data } = showMessage(device, item(7, { buttons: undefined }))
  expect(data).not.toHaveProperty('buttons')
})

it('an installation id is said to be one', () => {
  const fid = 'dQw4w9WgXcQ_dQw4w9WgXc'
  expect(clearMessage({ ...device, token: fid }, [])).toMatchObject({ fid })
  expect(clearMessage({ ...device, token: fid }, [])).not.toHaveProperty('token')
})

it('taking away is in no hurry', () => {
  expect(clearMessage(device, [slot(1), { type: 'task', id: 'x' }])).toEqual({
    token: 'token',
    data: {
      v: '1',
      kind: 'clear',
      user: 'user-id',
      slots: JSON.stringify([slot(1), { type: 'task', id: 'x' }]),
    },
    android: { priority: 'NORMAL', ttl: '14400s' },
  })
})

it.each([
  ['just before its end', '2027-01-02T02:00:31.000Z', '1s'],
  ['after its end', '2027-01-02T01:00:00.000Z', '1s'],
  ['of a phone whose clock runs ahead', '2027-01-02T09:00:00.000Z', '14400s'],
])('one %s lives no longer than it should', (_, at, ttl) => {
  expect(showMessage(device, item(1, { at }))).toMatchObject({ android: { ttl } })
})

it.each(['x', 'é', '漢', '😀'])(
  'the longest texts the database allows fit, written in %s',
  (char) => {
    const slots = Array.from({ length: 30 }, (_, n) => slot(n))
    const long = item(2_147_483_647, { title: char.repeat(200), body: char.repeat(1000), slots })
    const { data } = showMessage({ ...device, user: crypto.randomUUID() }, long)
    expect(sizeOf(data)).toBeLessThanOrEqual(4000)
    expect(JSON.parse(data.slots ?? '')).toEqual(slots)
    expect(data.body).toMatch(new RegExp(`^(${char})+…$`, 'u'))
    expect(data.title).toMatch(new RegExp(`^(${char})+…?$`, 'u'))
  },
)

describe('for an iPhone', () => {
  const iPhone = { ...device, platform: 'web' }

  it('it holds the same, and asks the browser’s own service for hurry', () => {
    const at = '2027-01-02T06:00:00.000Z'
    const { data } = showMessage(device, item(7, { at }))
    expect(showMessage(iPhone, item(7, { at }))).toEqual({
      token: 'token',
      data,
      webpush: { headers: { Urgency: 'high', TTL: '14370' } },
    })
  })

  it('a long one fits in what Apple allows, encrypted and with every character escaped', () => {
    const slots = Array.from({ length: 30 }, (_, n) => slot(n))
    const { data } = showMessage(
      iPhone,
      item(1, { title: '日'.repeat(200), body: '日'.repeat(1000), slots }),
    )
    expect(JSON.parse(data.slots ?? '')).toHaveLength(15)
    expect(data.body).toMatch(/^日+…$/)
    const escaped = JSON.stringify(data).replace(/[^ -~]/g, () => '\\u0000')
    expect(escaped.length).toBeLessThan(4096 - 300)
  })
})
