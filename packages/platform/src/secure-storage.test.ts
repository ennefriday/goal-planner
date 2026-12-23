// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({
  platform: 'android',
  plugin: { get: vi.fn(), set: vi.fn(), remove: vi.fn() },
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => native.platform } }))
vi.mock('capacitor-secure-storage-plugin', () => ({ SecureStoragePlugin: native.plugin }))

let storage: typeof import('./secure-storage')['secureStorage']
beforeEach(async () => {
  vi.resetAllMocks()
  vi.resetModules()
  localStorage.clear()
  storage = (await import('./secure-storage')).secureStorage
})

describe('on Android', () => {
  beforeEach(() => {
    native.platform = 'android'
  })

  it('reads the Keystore once, and keeps nothing in the browser', async () => {
    native.plugin.get.mockResolvedValue({ value: 'session' })
    expect(await storage.getItem('key')).toBe('session')
    expect(await storage.getItem('key')).toBe('session')
    expect(native.plugin.get).toHaveBeenCalledOnce()
    await storage.setItem('key', 'newer')
    expect(await storage.getItem('key')).toBe('newer')
    expect(native.plugin.set).toHaveBeenCalledWith({ key: 'key', value: 'newer' })
    expect(localStorage).toHaveLength(0)
  })

  it('a value that is missing or cannot be decrypted is no value', async () => {
    native.plugin.get.mockRejectedValue(new Error('Item with given key does not exist'))
    native.plugin.remove.mockRejectedValue(new Error('Item with given key does not exist'))
    expect(await storage.getItem('key')).toBeNull()
    await storage.removeItem('key')
    expect(await storage.getItem('key')).toBeNull()
  })
})

it('elsewhere uses the browser storage', async () => {
  native.platform = 'web'
  await storage.setItem('key', 'value')
  expect(localStorage.getItem('key')).toBe('value')
  expect(await storage.getItem('key')).toBe('value')
  await storage.removeItem('key')
  expect(await storage.getItem('key')).toBeNull()
  expect(native.plugin.get).not.toHaveBeenCalled()
})
