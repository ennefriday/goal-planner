// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeAuth } from './testing/fake-auth'

const HOST = 'https://krrwpkmmqfmaapamixvf.supabase.co'
const native = vi.hoisted(() => ({
  platform: 'web',
  google: { initialize: vi.fn(), login: vi.fn(), logout: vi.fn() },
  config: { google: '' },
}))
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => native.platform } }))
vi.mock('capacitor-secure-storage-plugin', () => ({ SecureStoragePlugin: {} }))
vi.mock('@capgo/capacitor-social-login', () => ({ SocialLogin: native.google }))
vi.mock('./config', async (original) => ({
  ...(await original<typeof import('./config')>()),
  get GOOGLE_CLIENT_ID() {
    return native.config.google
  },
}))
vi.mock('./secure-storage', () => ({
  secureStorage: {
    getItem: async (key: string) => localStorage.getItem(key),
    setItem: async (key: string, value: string) => localStorage.setItem(key, value),
    removeItem: async (key: string) => localStorage.removeItem(key),
  },
}))

let server: FakeAuth
let online: boolean
/** What the database answers. */
let database: (authorization: string | null) => Response
let auth: typeof import('./auth')

/** Opens the app anew: what was in memory is gone, what was stored is still there. */
const open = async () => {
  vi.resetModules()
  auth = await import('./auth')
  await auth.startAuth()
}
const stored = () => localStorage.getItem('goalwren.session')
const lastCode = () => server.emails.at(-1)?.code ?? ''

beforeEach(async () => {
  localStorage.clear()
  history.replaceState(null, '', '/')
  native.platform = 'web'
  native.config.google = ''
  vi.clearAllMocks()
  server = new FakeAuth()
  online = true
  database = () => Response.json('rows')
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init: RequestInit = {}) => {
    if (!online) throw new TypeError('Failed to fetch')
    const headers = Object.fromEntries(
      [...new Headers(init.headers)].map(([name, value]) => [name.toLowerCase(), value]),
    )
    if (!String(input).startsWith(`${HOST}/auth/`)) return database(headers.authorization ?? null)
    const answer = server.handle({
      method: init.method ?? 'GET',
      url: String(input),
      headers,
      body: init.body ? String(init.body) : null,
    })
    const body = answer.status === 204 ? null : JSON.stringify(answer.body)
    return new Response(body, { status: answer.status, headers: answer.headers })
  })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  await open()
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('creating an account', () => {
  it('sends a code, and the code signs in', async () => {
    expect(await auth.createAccount('new@example.com', 'long enough')).toBeNull()
    expect(auth.authState().account).toBeNull()
    expect(await auth.confirmEmail('new@example.com', '00000000')).toBe('wrong_code')
    expect(await auth.confirmEmail('new@example.com', lastCode())).toBeNull()
    expect(auth.authState()).toMatchObject({
      account: { id: server.users[0]?.id, email: 'new@example.com' },
      ended: false,
    })
  })

  it('remembers that the account was made here, and only then', async () => {
    await auth.createAccount('new@example.com', 'long enough')
    await auth.confirmEmail('new@example.com', lastCode())
    expect(auth.authState().account?.isNew).toBe(true)
    await open()
    expect(auth.authState().account?.isNew).toBe(true)
    // Signing in again on this device changes nothing about it. On another device it isn't new.
    await auth.signIn('new@example.com', 'long enough')
    expect(auth.authState().account?.isNew).toBe(true)
    localStorage.clear()
    await open()
    await auth.signIn('new@example.com', 'long enough')
    expect(auth.authState().account?.isNew).toBeUndefined()
  })

  it('looks the same for an address that has an account', async () => {
    server.addUser('known@example.com', 'secret words')
    expect(await auth.createAccount('known@example.com', 'long enough')).toBeNull()
    server.failNext(422, 'user_already_exists')
    expect(await auth.createAccount('known@example.com', 'long enough')).toBeNull()
    expect(await auth.sendCode('new', 'known@example.com')).toBeNull()
    expect(await auth.sendCode('reset', 'nobody@example.com')).toBeNull()
    expect(server.emails).toEqual([])
  })
})

describe('signing in', () => {
  it('keeps the user signed in after a restart, also without a connection', async () => {
    const user = server.addUser('me@example.com', 'secret words')
    expect(await auth.signIn('me@example.com', 'wrong words')).toBe('wrong_password')
    expect(await auth.signIn('nobody@example.com', 'wrong words')).toBe('wrong_password')
    expect(await auth.signIn('me@example.com', 'secret words')).toBeNull()
    online = false
    await open()
    expect(auth.authState()).toMatchObject({ account: { id: user.id }, ended: false })
  })

  it('sends a new code when the address was never confirmed', async () => {
    server.addUser('me@example.com', 'secret words', false)
    expect(await auth.signIn('me@example.com', 'secret words')).toBe('not_confirmed')
    expect(await auth.confirmEmail('me@example.com', lastCode())).toBeNull()
    expect(auth.authState().account?.email).toBe('me@example.com')
  })

  it.each([
    [429, 'over_request_rate_limit', 'too_many'],
    [429, 'over_email_send_rate_limit', 'too_many'],
    [422, 'weak_password', 'weak_password'],
    [400, 'email_address_invalid', 'bad_email'],
    [500, 'unexpected_failure', 'unknown'],
    [400, 'something_new', 'unknown'],
  ])('%i %s means %s', async (status, code, problem) => {
    server.failNext(status, code)
    expect(await auth.signIn('me@example.com', 'secret words')).toBe(problem)
  })

  it('tells a leaked password from a short one, and no connection from both', async () => {
    server.failNext(422, 'weak_password', { weak_password: { reasons: ['pwned'] } })
    expect(await auth.createAccount('me@example.com', 'password1')).toBe('leaked_password')
    online = false
    expect(await auth.signIn('me@example.com', 'secret words')).toBe('offline')
  })

  it('checks a new password before sending it', () => {
    expect(auth.passwordProblem('1234567')).toBe('weak_password')
    expect(auth.passwordProblem('12345678')).toBeNull()
    expect(auth.passwordProblem('é'.repeat(36))).toBeNull()
    expect(auth.passwordProblem('é'.repeat(37))).toBe('long_password')
  })
})

describe('resetting a password', () => {
  beforeEach(() => {
    server.addUser('me@example.com', 'old words')
  })

  it('signs in only once the new password is saved, and uses the code once', async () => {
    await auth.sendCode('reset', 'me@example.com')
    const code = lastCode()
    expect(await auth.finishReset('me@example.com', 'nope', 'new words')).toBe('wrong_code')

    server.handle = ((real) => (request) => {
      if (request.url.endsWith('/user')) server.failNext(422, 'weak_password')
      return real(request)
    })(server.handle.bind(server))
    expect(await auth.finishReset('me@example.com', code, 'new words')).toBe('weak_password')
    expect(auth.authState().account).toBeNull()
    // Coming back from another app wakes the client up, which finds the session.
    document.dispatchEvent(new Event('visibilitychange'))
    await new Promise((done) => setTimeout(done, 20))
    expect(auth.authState().account).toBeNull()

    server.handle = FakeAuth.prototype.handle.bind(server)
    expect(await auth.finishReset('me@example.com', code, 'better words')).toBeNull()
    expect(auth.authState().account?.email).toBe('me@example.com')
    expect(server.asked.filter((what) => what === 'POST /verify')).toHaveLength(2)
    expect(server.users[0]?.password).toBe('better words')
  })

  it('accepts the password the user already had', async () => {
    await auth.sendCode('reset', 'me@example.com')
    expect(await auth.finishReset('me@example.com', lastCode(), 'old words')).toBeNull()
    expect(auth.authState().account).not.toBeNull()
  })

  it('leaves nothing behind when it is given up halfway', async () => {
    await auth.sendCode('reset', 'me@example.com')
    server.handle = ((real) => (request) => {
      if (request.url.endsWith('/user')) server.failNext(422, 'weak_password')
      return real(request)
    })(server.handle.bind(server))
    await auth.finishReset('me@example.com', lastCode(), 'new words')
    expect(stored()).not.toBeNull()
    await auth.leaveReset()
    expect(stored()).toBeNull()
  })
})

describe('a session', () => {
  const me = { email: 'me@example.com', password: 'secret words' }
  const ask = async () => {
    const { data, error, status } = await (await auth.connect()).rpc('pull_changes')
    return { data, error: error?.message, status }
  }
  beforeEach(async () => {
    server.addUser(me.email, me.password)
    server.tokenLife = 60 // expires so soon that it is renewed before every use
  })

  it('that can only not be renewed now does not end, and nothing is asked as nobody', async () => {
    await auth.signIn(me.email, me.password)
    vi.useFakeTimers()
    vi.setSystemTime(Date.now() + 10 * 60_000)
    online = false
    const opening = open()
    await vi.advanceTimersByTimeAsync(60_000)
    await opening
    expect(auth.authState()).toMatchObject({ account: { email: me.email }, ended: false })
    const seen: (string | null)[] = []
    database = (authorization) => {
      seen.push(authorization)
      return Response.json('rows')
    }
    const asking = ask()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(await asking).toMatchObject({ data: null, status: 0 })
    expect(seen).toEqual([])
  })

  it('that the server ended asks to sign in again, and keeps the account', async () => {
    await auth.signIn(me.email, me.password)
    server.revoke(server.users[0] as never)
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(Date.now() + 10 * 60_000)
    await open()
    await vi.waitFor(() => expect(auth.authState().ended).toBe(true))
    expect(auth.authState().account?.email).toBe(me.email)
    expect(await ask()).toMatchObject({ error: 'not_signed_in', status: 401 })
    vi.useRealTimers()
    expect(await auth.signIn(me.email, me.password)).toBeNull()
    expect(auth.authState().ended).toBe(false)
  })

  it('that cannot be read from the phone any more asks to sign in again', async () => {
    await auth.signIn(me.email, me.password)
    localStorage.removeItem('goalwren.session')
    await open()
    await vi.waitFor(() => expect(auth.authState().ended).toBe(true))
    expect(auth.authState().account?.email).toBe(me.email)
  })

  it('that looks fresh on a slow clock is renewed when the server refuses it', async () => {
    server.tokenLife = 3600
    await auth.signIn(me.email, me.password)
    const seen: (string | null)[] = []
    database = (authorization) => {
      seen.push(authorization)
      return seen.length === 1
        ? Response.json({ message: 'JWT expired', code: 'PGRST303' }, { status: 401 })
        : Response.json('rows')
    }
    expect(await ask()).toMatchObject({ data: 'rows' })
    expect(new Set(seen).size).toBe(2)
  })

  it('of someone else is refused while the first account is on this device', async () => {
    await auth.signIn(me.email, me.password)
    localStorage.removeItem('goalwren.session')
    await open()
    server.addUser('other@example.com', 'other words')
    expect(await auth.signIn('other@example.com', 'other words')).toBe('other_account')
    expect(auth.authState()).toMatchObject({ account: { email: me.email }, ended: true })
    expect(stored()).toBeNull()
  })

  it('ends on this device at once when signing out, also without a connection', async () => {
    server.tokenLife = 3600
    await auth.signIn(me.email, me.password)
    online = false
    await auth.signOut()
    expect(auth.authState()).toMatchObject({ account: null, ended: false })
    expect(localStorage).toHaveLength(0)
    await open()
    expect(auth.authState().account).toBeNull()
  })

  it('is given up on the server too when signing out', async () => {
    server.tokenLife = 3600
    await auth.signIn(me.email, me.password)
    const { told } = await auth.signOut()
    await told
    expect(server.asked.at(-1)).toBe('POST /logout')
  })

  it('nobody hears that the account is gone before the last clean-up is done', async () => {
    await auth.signIn(me.email, me.password)
    const seen: unknown[] = []
    auth.onAuthState(() => seen.push('gone'))
    await auth.signOut(async () => {
      seen.push(localStorage.getItem('goalwren.account'), auth.authState().account?.email)
    })
    expect(seen).toEqual([null, me.email, 'gone'])
  })

  it('follows another tab that signs in or out', async () => {
    const account = JSON.stringify({ id: 'x', email: 'x@example.com' })
    localStorage.setItem('goalwren.account', account)
    dispatchEvent(new StorageEvent('storage', { key: 'goalwren.account' }))
    expect(auth.authState().account?.email).toBe('x@example.com')
    localStorage.clear()
    dispatchEvent(new StorageEvent('storage', { key: 'goalwren.account' }))
    expect(auth.authState().account).toBeNull()
  })
})

describe('deleting the account', () => {
  const me = { email: 'me@example.com', password: 'secret words' }
  const HOUR = 60 * 60_000
  beforeEach(async () => {
    const user = server.addUser(me.email, me.password)
    database = (authorization) => {
      const request = {
        method: '',
        url: '',
        body: null,
        headers: { authorization: authorization ?? '' },
      }
      if (!server.userOf(request)) return Response.json({ message: 'JWT expired' }, { status: 401 })
      return server.signedInJustNow(request)
        ? new Response(null, { status: 204 })
        : Response.json({ message: 'sign_in_again', code: '28000' }, { status: 403 })
    }
    // Signed in yesterday.
    const session = server.session(user, Date.now() - 24 * HOUR)
    localStorage.setItem('goalwren.account', JSON.stringify({ id: user.id, email: me.email }))
    localStorage.setItem('goalwren.session', JSON.stringify(session))
    await open()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('needs a new sign-in. Renewing the session is not one', async () => {
    expect(await auth.deleteAccount()).toBe('prove_again')
    await (await auth.connect()).auth.refreshSession()
    expect(await auth.deleteAccount()).toBe('prove_again')
  })

  it('works right after the password, also when it takes two tries', async () => {
    const before = stored()
    expect(await auth.proveIdentity(me.email, { password: 'wrong words' })).toBe('wrong_password')
    expect(stored()).toBe(before)
    expect(auth.authState()).toMatchObject({ account: { email: me.email }, ended: false })
    expect(await auth.proveIdentity(me.email, { password: me.password })).toBeNull()
    online = false
    expect(await auth.deleteAccount()).toBe('offline')
    online = true
    expect(await auth.deleteAccount()).toBeNull()
  })

  it('works with a code, for someone who has no password or forgot it', async () => {
    await auth.sendCode('reset', me.email)
    expect(await auth.proveIdentity(me.email, { code: '00000000' })).toBe('wrong_code')
    expect(await auth.proveIdentity(me.email, { code: lastCode() })).toBeNull()
    expect(await auth.deleteAccount()).toBeNull()
    expect(server.users[0]?.password).toBe(me.password)
  })

  it('counts as done when the account is already gone', async () => {
    database = () => Response.json({ message: 'account_gone', code: '28000' }, { status: 403 })
    expect(await auth.deleteAccount()).toBeNull()
  })
})

describe('Google', () => {
  it('is not offered without a client id, nor on Windows', () => {
    expect(auth.googleAvailable()).toBe(false)
    native.config.google = 'id'
    expect(auth.googleAvailable()).toBe(true)
    vi.stubGlobal('isTauri', true)
    expect(auth.googleAvailable()).toBe(false)
  })

  describe('on Android', () => {
    beforeEach(async () => {
      native.platform = 'android'
      native.config.google = 'web-client-id'
      native.google.logout.mockResolvedValue(undefined)
      await open()
    })

    it('sends the hashed nonce to Google and the real one to the server', async () => {
      const user = server.addUser('me@gmail.com', '')
      native.google.login.mockResolvedValue({
        result: { responseType: 'online', idToken: user.id },
      })
      const sent = vi.spyOn(server, 'handle')
      expect(await auth.signInWithGoogle()).toBeNull()
      expect(auth.authState().account?.email).toBe('me@gmail.com')

      const hashed = native.google.login.mock.calls[0]?.[0].options.nonce
      const { nonce } = JSON.parse(sent.mock.calls[0]?.[0].body ?? '{}')
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce))
      expect(hashed).toBe(Buffer.from(digest).toString('hex'))
    })

    it('closing the picker is not an error, anything else is', async () => {
      native.google.login.mockRejectedValue(Object.assign(new Error(), { code: 'USER_CANCELLED' }))
      expect(await auth.signInWithGoogle()).toBeNull()
      vi.spyOn(console, 'error').mockImplementation(() => {})
      native.google.login.mockRejectedValue(new Error('No Google Play'))
      expect(await auth.signInWithGoogle()).toBe('google_failed')
    })
  })

  describe('on the web', () => {
    beforeEach(() => {
      native.config.google = 'web-client-id'
    })
    const comeBack = async (query: string) => {
      // What the client keeps while the user is at Google.
      localStorage.setItem('goalwren.session-code-verifier', JSON.stringify('verifier'))
      history.replaceState(null, '', `/${query}`)
      vi.resetModules()
      auth = await import('./auth')
      expect(auth.authState().checking).toBe(localStorage.getItem('goalwren.account') === null)
      await auth.startAuth()
      expect(auth.authState().checking).toBe(false)
      expect(location.search + location.hash).toBe('')
    }

    it('signs in on the way back', async () => {
      const user = server.addUser('me@gmail.com', '')
      await comeBack(`?code=${user.id}`)
      expect(auth.authState()).toMatchObject({ account: { id: user.id }, problem: null })
    })

    it('says so when the user or Google said no', async () => {
      await comeBack('?error=access_denied&error_code=x#error=access_denied')
      expect(auth.authState()).toMatchObject({ account: null, problem: 'google_failed' })
    })

    it('refuses another account than the one on this device', async () => {
      localStorage.setItem('goalwren.account', JSON.stringify({ id: 'me', email: 'me@x.com' }))
      const other = server.addUser('other@gmail.com', '')
      await comeBack(`?code=${other.id}`)
      expect(auth.authState()).toMatchObject({
        account: { id: 'me' },
        ended: true,
        problem: 'other_account',
      })
    })
  })
})
