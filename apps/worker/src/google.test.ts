import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { accessToken, forgetAccessToken, readServiceAccount } from './google'
import { ACCOUNT, json, Outside, PRIVATE_KEY, publicKey, serviceAccount } from './testing/outside'

let outside: Outside
beforeEach(() => {
  outside = new Outside()
  vi.stubGlobal('fetch', outside.fetch)
  vi.useFakeTimers({ now: new Date('2027-01-02T06:00:00.000Z') })
  forgetAccessToken()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const account = readServiceAccount(serviceAccount())

const fromBase64Url = (text = '') =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

it('asks Google with a request signed by the key', async () => {
  expect(await accessToken(account)).toBe('access')
  const [call] = outside.tokenCalls
  const form = new URLSearchParams(call?.body)
  expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer')
  const [head, claims, signature] = (form.get('assertion') ?? '').split('.')
  const read = (part?: string) => JSON.parse(new TextDecoder().decode(fromBase64Url(part)))
  expect(read(head)).toEqual({ alg: 'RS256', typ: 'JWT' })
  const now = Date.now() / 1000
  expect(read(claims)).toEqual({
    iss: ACCOUNT,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })
  const isRight = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    fromBase64Url(signature),
    new TextEncoder().encode(`${head}.${claims}`),
  )
  expect(isRight).toBe(true)
})

it('keeps the token until shortly before it ends', async () => {
  await accessToken(account)
  vi.advanceTimersByTime(54 * 60_000)
  await accessToken(account)
  expect(outside.tokenCalls).toHaveLength(1)
  vi.advanceTimersByTime(60_000)
  await accessToken(account)
  expect(outside.tokenCalls).toHaveLength(2)
})

it('a new key does not use the token of the old one', async () => {
  await accessToken(account)
  await accessToken({ ...account, private_key: `${PRIVATE_KEY}\n` })
  expect(outside.tokenCalls).toHaveLength(2)
})

it.each([
  ['nothing', '', 'BAD_JSON'],
  ['half a file', serviceAccount().slice(0, 100), 'BAD_JSON'],
  ['google-services.json', '{"project_info": {"project_id": "x"}}', 'BAD_JSON'],
  ['no key in it', serviceAccount({ private_key: '' }), 'BAD_JSON'],
  ['null', 'null', 'BAD_JSON'],
])('%s is not a service account', (_, text, code) => {
  expect(() => readServiceAccount(text)).toThrow(expect.objectContaining({ code }))
})

it.each([
  ['a damaged key', { ...account, private_key: PRIVATE_KEY.slice(0, 500) }, null, 'BAD_KEY'],
  ['a removed key', account, json(400, { error: 'invalid_grant' }), 'invalid_grant'],
  ['trouble at Google', account, json(503, 'busy'), 'HTTP_503'],
  ['an odd answer', account, json(200, {}), 'HTTP_200'],
  ['no connection', account, new Error('secret text'), 'NETWORK'],
])('%s is said without any of its text', async (_, used, answer, code) => {
  if (answer) outside.google = () => answer
  const error = await accessToken(used).catch((each) => each)
  expect(error).toMatchObject({ code })
  expect(error.message).toMatch(/^[\w .]+$/)
})
