// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import { DataProvider, type Live, useData, useLive, useSyncStatus, useToday } from './react'
import type { Sync, SyncStatus } from './sync/engine'
import { offlineData } from './testing/harness'

let world: Awaited<ReturnType<typeof offlineData>>
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  world = await offlineData('2026-12-23T11:00:00Z')
})

function Screen<P, T>({ hook, props, seen }: { hook: (props: P) => T; props: P; seen: T[] }) {
  seen.push(hook(props))
  return null
}

/** Renders a hook and keeps every value it gave. */
async function render<P, T>(hook: (props: P) => T, props: P) {
  const seen: T[] = []
  const root = createRoot(document.createElement('div'))
  const show = (next: P) =>
    act(async () =>
      root.render(
        createElement(
          DataProvider,
          { value: world.data },
          createElement(Screen<P, T>, { hook, props: next, seen }),
        ),
      ),
    )
  await show(props)
  const settled = (check: (value: T | undefined) => void) =>
    vi.waitFor(async () => {
      await act(() => new Promise((done) => setTimeout(done, 5)))
      check(seen.at(-1))
    })
  return { seen, show, settled, close: () => act(async () => root.unmount()) }
}

it('useLive loads, follows changes, and never shows the answer to an earlier question', async () => {
  const { tasks } = world.data
  const [one, two] = [await tasks.create({ title: 'One' }), await tasks.create({ title: 'Two' })]
  const view = await render(
    (id: string) => ({ id, ...useLive((data) => data.tasks.get(id), [id]) }),
    one,
  )
  expect(view.seen[0]).toEqual({ id: one, value: undefined, error: undefined })
  await view.settled((now) => expect(now?.value?.task.title).toBe('One'))
  await act(() => tasks.update(one, { title: 'One, changed' }))
  await view.settled((now) => expect(now?.value?.task.title).toBe('One, changed'))
  await view.show(two)
  await view.settled((now) => expect(now?.value?.task.title).toBe('Two'))
  for (const { id, value } of view.seen) if (value) expect(value.task.id).toBe(id)
  await view.close()
})

it('useLive hands over errors, and the app hears of them', async () => {
  const heard = vi.fn()
  vi.stubGlobal('reportError', heard)
  const broken = async (): Promise<string> => {
    throw new Error('Broken')
  }
  const view = await render((): Live<string> => useLive(broken, []), null)
  await view.settled((now) => expect(now?.error).toMatchObject({ message: 'Broken' }))
  expect(heard).toHaveBeenCalledWith(expect.objectContaining({ message: 'Broken' }))
  await view.close()
  vi.unstubAllGlobals()
})

it('useToday follows the clock and the setting', async () => {
  const view = await render(useToday, undefined)
  await view.settled((day) => expect(day).toBe('2026-12-23'))
  world.clock.now = '2026-12-24T00:30:00Z'
  await act(async () => document.dispatchEvent(new Event('visibilitychange')))
  await view.settled((day) => expect(day).toBe('2026-12-24'))
  await act(() => world.data.profile.update({ dayEndsAt: 180 }))
  await view.settled((day) => expect(day).toBe('2026-12-23'))
  await view.close()
})

it('useSyncStatus shows the latest status', async () => {
  let status = { phase: 'idle' } as SyncStatus
  let changed = () => {}
  const sync = {
    status: () => status,
    subscribe: (callback: () => void) => {
      changed = callback
      return () => {}
    },
  } as Sync
  const view = await render(() => useSyncStatus(sync).phase, null)
  await act(async () => {
    status = { ...status, phase: 'offline' }
    changed()
  })
  expect(view.seen).toEqual(['idle', 'offline'])
  await view.close()
})

it('useData without a provider says what is missing', () => {
  expect(() => useData()).toThrow()
})
