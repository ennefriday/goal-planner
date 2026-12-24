import { expect, it, vi } from 'vitest'
import { tapFeedback } from './haptics'

const impact = vi.hoisted(() => vi.fn())
vi.mock('@capacitor/haptics', () => ({
  Haptics: { impact },
  ImpactStyle: { Light: 'LIGHT' },
}))

it('taps lightly, and stays silent where the device can’t', async () => {
  impact.mockResolvedValueOnce(undefined)
  tapFeedback()
  expect(impact).toHaveBeenCalledWith({ style: 'LIGHT' })
  impact.mockRejectedValueOnce(new Error('unavailable'))
  tapFeedback()
  // An unhandled rejection would fail this test.
  await new Promise((done) => setTimeout(done))
})
