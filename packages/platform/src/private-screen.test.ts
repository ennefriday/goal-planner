import { beforeEach, expect, it, vi } from 'vitest'

const phone = vi.hoisted(() => ({ calls: [] as string[] }))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'android' } }))
vi.mock('@capacitor/privacy-screen', () => ({
  PrivacyScreen: {
    enable: async () => void phone.calls.push('on'),
    disable: async () => void phone.calls.push('off'),
  },
}))

import { keepScreenPrivate } from './private-screen'

const heard = async () => {
  await new Promise((done) => setTimeout(done, 5))
  return phone.calls.splice(0)
}
beforeEach(() => void phone.calls.splice(0))

it('stays private until the last one lets go', async () => {
  const one = keepScreenPrivate()
  const two = keepScreenPrivate()
  expect(await heard()).toEqual(['on'])
  one()
  // Letting go twice doesn't count for someone else.
  one()
  expect(await heard()).toEqual([])
  two()
  expect(await heard()).toEqual(['off'])
})

it('uncovers nothing between two private screens', async () => {
  const one = keepScreenPrivate()
  await heard()
  one()
  const two = keepScreenPrivate()
  expect(await heard()).toEqual([])
  two()
  expect(await heard()).toEqual(['off'])
})
