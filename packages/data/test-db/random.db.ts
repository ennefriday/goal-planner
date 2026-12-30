import { afterAll, expect, it } from 'vitest'
import { randomRuns } from '../src/testing/random'
import { admin, closePools, realServer } from './real-server'

afterAll(closePools)

it('three devices always end up the same, whatever happens in between', async () => {
  await randomRuns(realServer, Number(process.env.RUNS ?? 20), 60)
  // What each account holds was counted right all along. Only those with a limit of their own: another test, at the same
  // time, deletes rows by hand.
  const { rows } = await admin.query(`select count(*)::int as all,
    count(*) filter (where bytes <> private.count_account(user_id))::int as wrong
    from private.account_use where max_bytes <> 25000000`)
  expect(rows[0].all).toBeGreaterThan(process.env.SEED ? 0 : 10)
  expect(rows[0].wrong).toBe(0)
}, 600_000)
