import { beforeEach, expect, it, vi } from 'vitest'

const notes = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => notes.get(key) ?? null,
  setItem: (key: string, value: string) => notes.set(key, value),
  removeItem: (key: string) => notes.delete(key),
})
const { did, step, erase } = vi.hoisted(() => {
  const did: string[] = []
  return { did, step: (name: string) => async () => void did.push(name), erase: vi.fn() }
})
vi.mock('@goalwren/data', () => ({ eraseData: erase, pushServer: () => ({}) }))
vi.mock('../push/saving', () => ({ stopHearing: step('push'), leavePush: step('server') }))
vi.mock('../reminders/replan', () => ({ removeReminders: step('reminders') }))
vi.mock('@goalwren/platform/journal-lock', () => ({ forgetJournalLock: step('lock') }))
vi.mock('@goalwren/platform/auth', () => ({
  connect: vi.fn(),
  signOut: async (last: () => Promise<void>) => {
    did.push('account')
    await last()
  },
}))

import { cutShort, finishLeaving, leave } from './leave'

const me = { id: 'me', discard: false, goHome: async () => {} }
const REST = ['push', 'reminders', 'server', 'account', 'lock']
beforeEach(() => {
  notes.clear()
  did.length = 0
})

it('is noted before anything goes, and the lock goes after the account', async () => {
  const clear = async () => {
    expect(cutShort()).toEqual({ id: 'me', discard: false })
    did.push('data')
    return true
  }
  expect(await leave(me, clear)).toBe(true)
  expect(did).toEqual(['data', ...REST])
  expect(notes.size).toBe(0)
})

it('changes nothing when something is unsent or can’t be cleared, also not at the next start', async () => {
  expect(await leave(me, async () => false)).toBe(false)
  expect(cutShort()).toBeNull()
  await expect(leave(me, () => Promise.reject(new Error('no')))).rejects.toThrow('no')
  expect(cutShort()).toBeNull()
  expect(did).toEqual([])
})

it('finishes at the next start, unless something unsent is still there', async () => {
  notes.set('goalwren.signing-out', JSON.stringify({ id: 'me', discard: false }))
  erase.mockResolvedValueOnce(false)
  await finishLeaving(me)
  expect([did, notes.size]).toEqual([[], 0])

  notes.set('goalwren.signing-out', JSON.stringify({ id: 'me', discard: true }))
  erase.mockResolvedValueOnce(true)
  await finishLeaving({ ...me, discard: true })
  expect(erase).toHaveBeenLastCalledWith('me', { discard: true })
  expect([did, notes.size]).toEqual([REST, 0])
})

it('stays noted while it can’t be finished', async () => {
  notes.set('goalwren.signing-out', JSON.stringify({ id: 'me', discard: true }))
  erase.mockRejectedValueOnce(new Error('broken'))
  await expect(finishLeaving(me)).rejects.toThrow('broken')
  expect(cutShort()).not.toBeNull()
})
