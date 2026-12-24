import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { saveFiles } from './save-file'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1'
const FILES = [{ name: 'goalwren.json', type: 'application/json', text: '{}' }]
const share = vi.fn(async (_: { files: File[] }) => {})
const click = vi.fn()

const on = (userAgent: string, canShare = true) =>
  vi.stubGlobal('navigator', {
    userAgent,
    platform: '',
    maxTouchPoints: 5,
    share,
    canShare: () => canShare,
  })

beforeEach(() => {
  vi.clearAllMocks()
  share.mockResolvedValue()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL() {} })
  vi.stubGlobal('document', {
    createElement: () => ({ click, remove() {} }),
    body: { append() {} },
  })
  vi.useFakeTimers()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const failing = (name: string) => share.mockRejectedValue(Object.assign(new Error(), { name }))

it('an iPhone opens its share menu', async () => {
  on(IPHONE)
  expect(await saveFiles(FILES)).toBe('shared')
  const [file] = share.mock.calls[0]?.[0].files ?? []
  expect([file?.name, file?.type, await file?.text()]).toEqual([
    'goalwren.json',
    'application/json',
    '{}',
  ])
  failing('AbortError')
  expect(await saveFiles(FILES)).toBe('cancelled')
  expect(click).not.toHaveBeenCalled()
})

it.each([
  ['the tap was too long ago', () => failing('NotAllowedError'), IPHONE, true],
  ['it can’t share files', () => {}, IPHONE, false],
  ['it is a computer', () => {}, 'Mozilla/5.0 (Windows NT 10.0)', true],
])('downloads when %s', async (_, given, userAgent, canShare) => {
  on(userAgent, canShare)
  given()
  expect(await saveFiles(FILES)).toBe('downloaded')
  expect(click).toHaveBeenCalledOnce()
})
