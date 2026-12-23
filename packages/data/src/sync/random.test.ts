import { it } from 'vitest'
import { fakeServer } from '../testing/harness'
import { randomRuns } from '../testing/random'

// RUNS=500 for a long session.
it('three devices always end up the same, whatever happens in between', async () => {
  await randomRuns(fakeServer(), Number(process.env.RUNS ?? 15), 60)
}, 600_000)
