import { afterEach, expect, it, vi } from 'vitest'
import { rewardFeedback, tapFeedback } from './haptics'

const { impact, isNativePlatform } = vi.hoisted(() => ({
  impact: vi.fn(async () => {}),
  isNativePlatform: vi.fn(() => false),
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform } }))
vi.mock('@capacitor/haptics', () => ({
  Haptics: { impact },
  ImpactStyle: { Light: 'LIGHT', Medium: 'MEDIUM' },
}))

afterEach(() => {
  impact.mockClear()
  vi.unstubAllGlobals()
})

it('taps lightly, and stays silent where the device can’t', async () => {
  tapFeedback()
  expect(impact).toHaveBeenCalledWith({ style: 'LIGHT' })
  impact.mockRejectedValueOnce(new Error('unavailable'))
  tapFeedback()
  // An unhandled rejection would fail this test.
  await new Promise((done) => setTimeout(done))
})

it('vibrates once for a badge on a phone, and in a browser only after a touch', () => {
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: false } })
  rewardFeedback()
  expect(impact).not.toHaveBeenCalled()
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } })
  rewardFeedback()
  expect(impact).toHaveBeenCalledTimes(1)
  vi.stubGlobal('navigator', {})
  isNativePlatform.mockReturnValueOnce(true)
  rewardFeedback()
  expect(impact).toHaveBeenCalledTimes(2)
  expect(impact).toHaveBeenLastCalledWith({ style: 'MEDIUM' })
})
