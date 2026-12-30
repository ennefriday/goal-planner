import { endAfterEachStep } from '../leaving/cut-short'
import { fromHomeScreen } from './phones'
import { expect, test } from './site'

test.setTimeout(120_000)

test('signing out that is cut short on an iPhone leaves the journal locked, or nothing at all', async ({
  browser,
}) => {
  const { signedOut, locked } = await endAfterEachStep({ browser, prepare: fromHomeScreen })
  expect(locked).toBeGreaterThan(0)
  expect(signedOut).toBeGreaterThan(8)
})
