import type { Over } from '@goalwren/domain'
import { expect, it, vi } from 'vitest'
import { startTelling } from './telling'

vi.stubGlobal('localStorage', { getItem: () => '"laptop"', setItem: () => {} })

type Changes = Parameters<Parameters<Parameters<typeof startTelling>[0]['onSent']>[0]>[0]
const change = (id: string) => ({ id }) as unknown as Changes[number]
const settle = () => new Promise((done) => setTimeout(done))

function world({ hasPhone = true } = {}) {
  let sent = (_: Changes) => {}
  const told = vi.fn(async (_device: string, _over: readonly Over[]) => 'done' as const)
  startTelling(
    {
      onSent: (callback) => {
        sent = callback
        return () => {}
      },
    },
    {
      devices: { hasOtherReached: async () => hasPhone },
      stoppedBy: async (changes) =>
        changes.filter(({ id }) => id !== 'rename').map(({ id }) => ({ type: 'task', id })),
    },
    { tell: told },
  )
  return { send: (...ids: string[]) => sent(ids.map(change)), told }
}

it('tells the other phones what is over, and nothing when nothing is', async () => {
  const { send, told } = world()
  send('milk', 'rename')
  await settle()
  expect(told.mock.calls).toEqual([['laptop', [{ type: 'task', id: 'milk' }]]])
  send('rename')
  await settle()
  expect(told).toHaveBeenCalledOnce()
})

it('stays quiet when no other phone was seen lately', async () => {
  const { send, told } = world({ hasPhone: false })
  send('milk')
  await settle()
  expect(told).not.toHaveBeenCalled()
})

it('puts together what comes while it is telling, and goes on after a failure', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { send, told } = world()
  told.mockRejectedValueOnce(new Error('no'))
  send('milk')
  await settle()
  let finish = () => {}
  told.mockImplementationOnce(() => new Promise((done) => (finish = () => done('done'))))
  send('call')
  await settle()
  send('fly')
  send('read')
  await settle()
  expect(told).toHaveBeenCalledTimes(2)
  finish()
  await settle()
  expect(told.mock.calls.at(-1)?.[1].map(({ id }) => id)).toEqual(['fly', 'read'])
})
