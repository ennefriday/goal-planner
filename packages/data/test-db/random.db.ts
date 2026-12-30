import { afterAll, expect, it } from 'vitest'
import { randomRuns } from '../src/testing/random'
import { admin, closePools, realServer } from './real-server'

afterAll(closePools)

it('three devices always end up the same, whatever happens in between', async () => {
  await randomRuns(realServer, Number(process.env.RUNS ?? 20), 60)
  const wrong = 'select * from private.account_use where bytes <> private.count_account(user_id)'
  expect((await admin.query(wrong)).rows).toEqual([])
}, 600_000)
