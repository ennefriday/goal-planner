import { beforeEach, expect, it, vi } from 'vitest'
import {
  followPush,
  forgetPush,
  onPushToken,
  pushSupported,
  registerForPush,
  unregisterFromPush,
} from './push'

const phone = vi.hoisted(() => ({ platform: 'android', hasPlugin: true }))
const plugin = vi.hoisted(() => ({
  register: vi.fn(),
  unregister: vi.fn(),
  follow: vi.fn(),
  forget: vi.fn(),
  addListener: vi.fn(),
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => phone.platform, isPluginAvailable: () => phone.hasPlugin },
  registerPlugin: () => plugin,
}))

beforeEach(() => {
  vi.resetAllMocks()
  Object.assign(phone, { platform: 'android', hasPlugin: true })
})

it('says whose pushes are heard, and from when on they are shown', async () => {
  const after = new Date('2026-12-29T19:00:00Z')
  await followPush('user', after)
  expect(plugin.follow).toHaveBeenLastCalledWith({ user: 'user', after: after.getTime() })
  await followPush('user', null)
  expect(plugin.follow).toHaveBeenLastCalledWith({ user: 'user' })
})

it('passes on each address until told to stop', async () => {
  const remove = vi.fn()
  plugin.addListener.mockResolvedValue({ remove })
  const heard = vi.fn()
  const stop = onPushToken(heard)
  plugin.addListener.mock.calls[0]?.[1]({ token: 'one' })
  expect(heard).toHaveBeenCalledWith('one')
  stop()
  await vi.waitFor(() => expect(remove).toHaveBeenCalledOnce())
})

it('a phone without Google Play services just has no push', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(await registerForPush()).toBe(true)
  plugin.register.mockRejectedValue(new Error('SERVICE_NOT_AVAILABLE'))
  expect(await registerForPush()).toBe(false)
})

it.each([
  ['in a browser', { platform: 'web' }],
  ['in an older Android app', { hasPlugin: false }],
])('does nothing %s', async (_, change) => {
  Object.assign(phone, change)
  expect(pushSupported()).toBe(false)
  expect(await registerForPush()).toBe(false)
  await followPush('user', null)
  await forgetPush()
  await unregisterFromPush()
  onPushToken(() => {})()
  for (const call of Object.values(plugin)) expect(call).not.toHaveBeenCalled()
})
