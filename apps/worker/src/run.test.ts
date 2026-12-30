import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { forgetAccessToken } from './google'
import worker from './index'
import { run } from './run'
import {
  type Answer,
  envWith,
  firebaseError,
  item,
  job,
  json,
  Outside,
  SECRET,
  serviceAccount,
  slot,
} from './testing/outside'

let outside: Outside
let logs: string[]
beforeEach(() => {
  outside = new Outside()
  logs = []
  forgetAccessToken()
  vi.stubGlobal('fetch', outside.fetch)
  for (const kind of ['log', 'error'] as const) {
    vi.spyOn(console, kind).mockImplementation((text) => void logs.push(text))
  }
})
afterEach(() => {
  // Whatever happened: only plain sentences, counts and codes, and nothing about anyone.
  for (const line of logs) {
    expect(line).toMatch(/^\{"message":"[\w .]+"(,"\w+":("\w+"|\d+))*\}$/)
    expect(line).not.toMatch(/Title|Body|token-|user of|lease|ffff|PRIVATE KEY|may repeat/)
  }
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
const lastLog = () => JSON.parse(logs.at(-1) ?? '{}')

it('nothing is due: one request, and no word to Google', async () => {
  await run(envWith())
  expect(outside.calls).toHaveLength(1)
  expect(outside.taken).toEqual([{ secret: SECRET, max_pushes: 40, platforms: ['android', 'web'] }])
  expect(outside.calls[0]?.headers.get('apikey')).toBe('public-key')
  expect(logs).toEqual(['{"message":"Done."}'])
})

it('wakes by the clock', async () => {
  await worker.scheduled({ cron: '* * * * *', scheduledTime: 0, noRetry: () => {} }, envWith())
  expect(outside.taken).toHaveLength(1)
})

it('sends each one and reports it', async () => {
  const jobs = [job('token-a', [item(1), item(2)], [slot(9)]), job('token-b', [item(1)])]
  outside.jobs = [jobs]
  await run(envWith())
  expect(outside.sent.map(({ token, data }) => [token, data.kind, data.user, data.id])).toEqual([
    ['token-a', 'show', 'user of token-a', '1'],
    ['token-a', 'show', 'user of token-a', '2'],
    ['token-a', 'clear', 'user of token-a', undefined],
    ['token-b', 'show', 'user of token-b', '1'],
  ])
  const send = outside.calls.find(({ url }) => url.endsWith('messages:send'))
  expect(send?.headers.get('authorization')).toBe('Bearer access')
  const at = (n: number, id: number) => ({ id, at: jobs[n]?.show[id - 1]?.at })
  expect(outside.reported).toEqual([
    {
      lease: jobs[0]?.lease,
      shown: [at(0, 1), at(0, 2)],
      cleared: [slot(9)],
      gone: false,
      retry: false,
    },
    { lease: jobs[1]?.lease, shown: [at(1, 1)], cleared: [], gone: false, retry: false },
  ])
  expect(lastLog()).toEqual({ message: 'Done.', sent: 4 })
})

const invalid = (more: object) => firebaseError(400, 'INVALID_ARGUMENT', 'INVALID_ARGUMENT', more)
it.each<[string, () => Answer, object, object]>([
  [
    'an app that was removed',
    () => firebaseError(404, 'NOT_FOUND', 'UNREGISTERED'),
    { gone: true },
    { gone: 1, UNREGISTERED: 1 },
  ],
  [
    'a token that is no token',
    () => invalid({ message: 'The registration token is not a valid FCM registration token' }),
    { gone: true },
    { gone: 1, INVALID_TOKEN: 1 },
  ],
  [
    'the same, said by its field',
    () => invalid({ details: [{ fieldViolations: [{ field: 'message.token' }] }] }),
    { gone: true },
    { gone: 1, INVALID_TOKEN: 1 },
  ],
  [
    'an installation id that is none',
    () => invalid({ details: [{ fieldViolations: [{ field: 'message.fid' }] }] }),
    { gone: true },
    { gone: 1, INVALID_TOKEN: 1 },
  ],
  [
    'a message Firebase will never take',
    () => invalid({}),
    { gone: false, retry: false },
    { hopeless: 1, INVALID_ARGUMENT: 1 },
  ],
  [
    'too many',
    () => firebaseError(429, 'RESOURCE_EXHAUSTED', 'QUOTA_EXCEEDED'),
    { gone: false, retry: true, shown: [] },
    { later: 1, QUOTA_EXCEEDED: 1 },
  ],
  [
    'Firebase is down',
    () => new Response('<html>', { status: 503 }),
    { gone: false, retry: true, shown: [] },
    { later: 1, HTTP_503: 1 },
  ],
  [
    'no connection',
    () => new TypeError('token-a'),
    { gone: false, retry: true, shown: [] },
    { later: 1, NETWORK: 1 },
  ],
  [
    'a key of another Firebase project: every phone keeps its token',
    () => firebaseError(403, 'PERMISSION_DENIED', 'SENDER_ID_MISMATCH'),
    { gone: false, retry: true },
    { later: 1, SENDER_ID_MISMATCH: 1 },
  ],
  [
    'a browser’s service that refuses our web key: only that push waits',
    () => firebaseError(401, 'UNAUTHENTICATED', 'THIRD_PARTY_AUTH_ERROR'),
    { gone: false, retry: true },
    { later: 1, THIRD_PARTY_AUTH_ERROR: 1 },
  ],
  [
    'an address that is not there: the same',
    () => firebaseError(404, 'NOT_FOUND'),
    { gone: false, retry: true },
    { later: 1, NOT_FOUND: 1 },
  ],
  [
    'a code that is no code',
    () => firebaseError(500, 'token-a is bad'),
    { gone: false, retry: true },
    { later: 1, HTTP_500: 1 },
  ],
])('%s', async (_, answer, result, counts) => {
  outside.jobs = [[job('token-a', [item(1)])]]
  outside.firebase = answer
  await run(envWith())
  expect(outside.reported).toEqual([expect.objectContaining(result)])
  expect(lastLog()).toEqual({ message: 'Done.', ...counts })
})

it('a device that is gone gets nothing more, and the others do', async () => {
  outside.jobs = [
    [
      job(
        'token-gone',
        Array.from({ length: 20 }, (_, n) => item(n + 1)),
      ),
      job('token-b', [item(1)]),
    ],
  ]
  outside.firebase = (token) =>
    token === 'token-gone' ? firebaseError(404, 'NOT_FOUND', 'UNREGISTERED') : json(200, {})
  await run(envWith())
  expect(outside.sent.length).toBeLessThan(10)
  expect(outside.reported).toMatchObject([{ gone: true }, { gone: false, retry: false }])
})

it('what failed is tried again, what was sent is not', async () => {
  outside.jobs = [[job('token-a', [item(1), item(2)], [slot(9)])]]
  outside.firebase = (_, body) =>
    body.includes('Title 1') ? json(200, {}) : firebaseError(503, 'UNAVAILABLE', 'UNAVAILABLE')
  await run(envWith())
  expect(outside.reported).toMatchObject([{ shown: [{ id: 1 }], cleared: [], retry: true }])
})

it.each([401, 403])(
  'Firebase refuses the key with %i: stop, and say what went out',
  async (status) => {
    outside.jobs = [Array.from({ length: 30 }, (_, n) => job(`token-${n}`, [item(1)]))]
    outside.firebase = (token) =>
      token === 'token-0' ? json(200, {}) : firebaseError(status, 'PERMISSION_DENIED')
    await run(envWith())
    expect(outside.sent.length).toBeLessThan(15)
    expect(outside.reported).toHaveLength(30)
    expect(outside.reported.filter(({ retry }) => retry)).toHaveLength(29)
    expect(outside.reported.some(({ gone }) => gone)).toBe(false)
    expect(lastLog()).toMatchObject({
      message: 'Firebase does not accept FCM_SERVICE_ACCOUNT.',
      code: 'PERMISSION_DENIED',
      sent: 1,
    })
    // It may have been the token alone, so the next minute asks for a new one.
    outside.jobs = [[job('token-0', [item(1)])]]
    await run(envWith())
    expect(outside.tokenCalls).toHaveLength(2)
  },
)

it.each([401, 403])(
  'an odd %i about the devices of one account: everyone else gets theirs',
  async (status) => {
    const odd = Array.from({ length: 10 }, (_, n) => ({
      ...job(`token-odd-${n}`, [item(1)]),
      user: 'user of all',
    }))
    outside.jobs = [[...odd, ...Array.from({ length: 20 }, (_, n) => job(`token-${n}`, [item(1)]))]]
    outside.firebase = (token) =>
      token.startsWith('token-odd') ? firebaseError(status, 'PERMISSION_DENIED') : json(200, {})
    await run(envWith())
    expect(outside.reported.filter(({ retry }) => !retry)).toHaveLength(20)
    expect(outside.reported.slice(0, 10)).toEqual(
      odd.map(({ lease }) => ({ lease, shown: [], cleared: [], gone: false, retry: true })),
    )
    expect(lastLog()).toMatchObject({ message: 'Done.', sent: 20, PERMISSION_DENIED: 10 })
  },
)

it.each([401, 403])(
  'Firebase refuses the key with %i, and only one phone was due',
  async (status) => {
    outside.jobs = [[job('token-a', [item(1)])]]
    outside.firebase = () => firebaseError(status, 'PERMISSION_DENIED')
    await run(envWith())
    expect(outside.sent).toHaveLength(1)
    expect(outside.reported).toMatchObject([{ shown: [], gone: false, retry: true }])
    expect(lastLog()).toMatchObject({
      message: 'Firebase does not accept FCM_SERVICE_ACCOUNT.',
      code: 'PERMISSION_DENIED',
    })
  },
)

it('Google refuses the key: nothing is sent, and the database gives it out again later', async () => {
  outside.jobs = [[job('token-a', [item(1)])]]
  outside.google = () => json(400, { error: 'invalid_grant', error_description: 'token-a' })
  await run(envWith())
  expect(outside.sent).toEqual([])
  expect(outside.reported).toEqual([])
  expect(lastLog()).toEqual({
    message: 'Google does not accept FCM_SERVICE_ACCOUNT.',
    code: 'invalid_grant',
  })
})

it.each([
  [{ PUSH_SECRET: undefined }, 'PUSH_SECRET is not set yet.', 'NOT_SET_UP'],
  [{ PUSH_SECRET: ' ' }, 'PUSH_SECRET is not set yet.', 'NOT_SET_UP'],
  [{ FCM_SERVICE_ACCOUNT: '' }, 'FCM_SERVICE_ACCOUNT is not set yet.', 'NOT_SET_UP'],
  [
    { FCM_SERVICE_ACCOUNT: 'Title' },
    'FCM_SERVICE_ACCOUNT is not the JSON file from Firebase.',
    'BAD_JSON',
  ],
])('not set up: one line, and nobody is asked (%o)', async (changes, message, code) => {
  await run(envWith(changes))
  expect(outside.calls).toEqual([])
  expect(logs.map((line) => JSON.parse(line))).toEqual([{ message, code }])
})

it('a secret pasted with a space or a new line still works', async () => {
  await run(envWith({ PUSH_SECRET: ` ${SECRET}\n`, FCM_SERVICE_ACCOUNT: `\n${serviceAccount()} ` }))
  expect(outside.taken).toMatchObject([{ secret: SECRET }])
})

it.each<[string, Answer, string, string]>([
  [
    'a wrong secret',
    json(403, { code: '28000', message: 'not_allowed' }),
    'Supabase does not accept PUSH_SECRET.',
    '28000',
  ],
  [
    'a database without the functions',
    json(404, { code: 'PGRST202', message: 'x' }),
    'Supabase has no push functions yet.',
    'PGRST202',
  ],
  ['a paused project', json(540, 'x'), 'Supabase answered with an error.', 'HTTP_540'],
  ['no connection', new Error(SECRET), 'Supabase could not be reached.', 'NETWORK'],
  ['an answer that makes no sense', json(200, { a: 1 }), 'Something unexpected went wrong.', 'BUG'],
])('%s', async (_, answer, message, code) => {
  outside.database = () => answer
  await run(envWith())
  expect(outside.sent).toEqual([])
  expect(lastLog()).toEqual({ message, code })
})

it('a report that fails is made once more', async () => {
  outside.jobs = [[job('token-a', [item(1)])]]
  const usual = outside.database
  let reports = 0
  outside.database = (name, args) =>
    name === 'report_pushes' && ++reports === 1 ? json(500, {}) : usual(name, args)
  await run(envWith())
  expect(reports).toBe(2)
  expect(lastLog()).toEqual({ message: 'Done.', sent: 1 })
})

/** As the database does it: never more than asked for. */
const endless = (args: Record<string, unknown>) =>
  json(
    200,
    Array.from({ length: Number(args.max_pushes) }, (_, n) => job(`token-${n}`, [item(1)])),
  )

it('a full minute stays inside the free plan: 50 requests, six at a time', async () => {
  let open = 0
  let most = 0
  const usual = outside.database
  let failed = false
  outside.database = (name, args) => {
    if (name === 'take_pushes') return endless(args)
    if (failed) return usual(name, args)
    failed = true
    return json(500, {})
  }
  outside.firebase = async () => {
    most = Math.max(most, ++open)
    await new Promise((done) => setTimeout(done, 1))
    open--
    return json(200, {})
  }
  await run(envWith())
  expect(outside.sent).toHaveLength(40)
  expect(outside.calls.length).toBeLessThanOrEqual(45)
  expect(most).toBe(6)
})

it('a paid plan needs only a larger number', async () => {
  const usual = outside.database
  outside.database = (name, args) => (name === 'take_pushes' ? endless(args) : usual(name, args))
  await run(envWith({ SENDS_PER_RUN: '120' }))
  expect(outside.taken.map(({ max_pushes }) => max_pushes)).toEqual([50, 50, 20])
  expect(outside.sent).toHaveLength(120)
  expect(outside.tokenCalls).toHaveLength(1)
})

it('no new round starts once the minute is almost over', async () => {
  vi.useFakeTimers()
  const usual = outside.database
  outside.database = (name, args) => (name === 'take_pushes' ? endless(args) : usual(name, args))
  outside.firebase = () => {
    vi.advanceTimersByTime(1000)
    return json(200, {})
  }
  await run(envWith({ SENDS_PER_RUN: '1000' }))
  expect(outside.sent).toHaveLength(50)
})

it.each(['', 'many', '0'])('a limit of "%s" sends nothing', async (limit) => {
  await run(envWith({ SENDS_PER_RUN: limit }))
  expect(outside.calls).toEqual([])
})
