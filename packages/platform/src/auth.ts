/**
 * The one file for signing in. Screens only use what is exported here, and never see Supabase.
 *
 * Two things are kept apart on purpose. The **account** says whose things are on this device. It is known at once,
 * without any network, and only signing out removes it. The **session** lets this device reach the server. It can
 * end at any time, and then the user signs in again while everything stays where it is.
 */
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { type AuthProblem, problemOf } from './auth-problems'
import { GOOGLE_CLIENT_ID, SUPABASE_KEY, SUPABASE_URL } from './config'
import { platform } from './device'
import { secureStorage } from './secure-storage'

export { type AuthProblem, MIN_PASSWORD, passwordProblem } from './auth-problems'

const ACCOUNT = 'goalwren.account'
const SESSION = 'goalwren.session'
/** A request that hangs this long has failed. */
const GIVE_UP_AFTER = 30_000

export interface Account {
  id: string
  email: string
  /** Made on this device, with a code from an email. So it began with nothing in it. */
  isNew?: true
}

export interface AuthState {
  /** Whose things are on this device. */
  account: Account | null
  /** The user has to sign in again before this device can sync. */
  ended: boolean
  /** Coming back from Google, and not yet sure who it is. */
  checking: boolean
  /** What went wrong on the way back from Google. */
  problem: AuthProblem | null
}

let state: AuthState = {
  account: readAccount(),
  ended: false,
  checking: comesFromGoogle() && !readAccount(),
  problem: null,
}
const listeners = new Set<() => void>()

function show(changes: Partial<AuthState>) {
  state = { ...state, ...changes }
  for (const listener of listeners) listener()
}

export const authState = (): AuthState => state

export function onAuthState(callback: () => void): () => void {
  listeners.add(callback)
  return () => listeners.delete(callback)
}

function readAccount(): Account | null {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCOUNT) ?? 'null')
    if (!saved?.id) return null
    return { id: saved.id, email: saved.email ?? '', ...(saved.isNew && { isNew: true }) }
  } catch {
    return null // storage is blocked, or not ours
  }
}

// The client

let client: Promise<SupabaseClient> | undefined

/** The client, loaded when it is first needed, so the app opens without waiting for it. */
export function connect(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(
    ({ createClient }) => {
      const created = createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { storage: secureStorage, storageKey: SESSION, flowType: 'pkce' },
        // The sync engine has its own rules for trying again.
        db: { retry: false },
        global: { fetch: send },
      })
      created.auth.onAuthStateChange(() => void look())
      return created
    },
    (error) => {
      client = undefined
      throw error
    },
  )
  return client
}

/** Makes sure a request for the user's data goes out as that user, or not at all. */
async function send(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const limited = { ...init, signal: init.signal ?? AbortSignal.timeout(GIVE_UP_AFTER) }
  if (!String(input).startsWith(`${SUPABASE_URL}/rest/`)) return fetch(input, limited)

  const headers = new Headers(init.headers)
  if (headers.get('Authorization') === `Bearer ${SUPABASE_KEY}`) {
    // The client found no usable session and would ask as nobody. Say which of the two it is.
    if (await secureStorage.getItem(SESSION))
      throw new TypeError('The session could not be renewed')
    return Response.json({ message: 'not_signed_in' }, { status: 401 })
  }
  const answer = await fetch(input, limited)
  if (answer.status !== 401) return answer
  // On a device whose clock is behind, an old token still looks fresh. The server knows better.
  const { data } = await (await connect()).auth.refreshSession()
  if (!data.session) return answer
  headers.set('Authorization', `Bearer ${data.session.access_token}`)
  return fetch(input, { ...limited, headers })
}

/**
 * After anything happened to the session, here or in another tab: is there still one? It is read from where it
 * is kept, because the news may be old. A session that could only not be renewed right now is still there.
 */
async function look(): Promise<void> {
  const session = await secureStorage.getItem(SESSION)
  // A reset code brings a session before the new password is saved. `finishReset` decides when that is done.
  if (proven) return
  const account = readAccount()
  const ended = account !== null && session === null
  if (ended !== state.ended) show({ account, ended })
}

/** Takes a session as this device's. False when it is someone else's: things of two people never mix. */
function adopt({ user }: Session, isNew = false): boolean {
  const known = readAccount()
  if (known && known.id !== user.id) {
    void secureStorage.removeItem(SESSION)
    show({ ended: true })
    return false
  }
  const account: Account = {
    id: user.id,
    email: user.email ?? '',
    ...((isNew || known?.isNew) && { isNew: true }),
  }
  try {
    localStorage.setItem(ACCOUNT, JSON.stringify(account))
  } catch {
    // Storage is blocked. It works until the app closes.
  }
  if (state.account?.id !== account.id || state.account.email !== account.email || state.ended) {
    show({ account, ended: false, problem: null })
  }
  return true
}

/** Call it once, when the app starts. */
export async function startAuth(): Promise<void> {
  // Another tab signed in or out.
  addEventListener('storage', ({ key }) => {
    if (key === ACCOUNT || key === null) show({ account: readAccount(), ended: false })
  })
  const returning = comesFromGoogle()
  if (!state.account && !returning) {
    // Nobody is signed in, so what a sign-out that was cut short left behind goes too.
    return secureStorage.removeItem(SESSION)
  }
  try {
    const { auth } = await connect()
    await auth.initialize()
    if (!returning) return
    const { data } = await auth.getSession()
    if (!data.session) show({ problem: 'google_failed' })
    else if (!adopt(data.session)) show({ problem: 'other_account' })
  } catch (error) {
    console.error('Sign-in', error)
    if (returning) show({ problem: 'google_failed' })
  } finally {
    if (returning) history.replaceState(history.state, '', location.pathname)
    show({ checking: false })
  }
}

// Email and password. Each step gives back what went wrong, or null.

type Step = (auth: SupabaseClient['auth']) => Promise<{
  data?: { session?: Session | null } | null
  error: unknown
}>

async function attempt(step: Step, isNew = false): Promise<AuthProblem | null> {
  let auth: SupabaseClient['auth']
  try {
    ;({ auth } = await connect())
  } catch {
    return 'offline'
  }
  try {
    const { data, error } = await step(auth)
    if (error) return problemOf(error)
    return data?.session && !adopt(data.session, isNew) ? 'other_account' : null
  } catch (error) {
    console.error('Sign-in', error)
    return 'unknown'
  }
}

export async function signIn(email: string, password: string): Promise<AuthProblem | null> {
  proven = undefined
  const problem = await attempt((auth) => auth.signInWithPassword({ email, password }))
  if (problem === 'not_confirmed') await sendCode('new', email)
  return problem
}

/**
 * Sends a code to the address. An address that already has an account gets no code, and the answer looks the
 * same, so nobody can find out who uses Goalwren.
 */
export async function createAccount(email: string, password: string): Promise<AuthProblem | null> {
  proven = undefined
  return attempt(async (auth) => {
    const answer = await auth.signUp({ email, password })
    const { code } = answer.error ?? {}
    // The server only says this when it is set up without confirmation emails. Even then we don't pass it on.
    if (code === 'user_already_exists' || code === 'email_exists') return { error: null }
    return answer
  })
}

/** Finishes creating an account. */
export const confirmEmail = (email: string, token: string): Promise<AuthProblem | null> =>
  attempt((auth) => auth.verifyOtp({ email, token, type: 'email' }), true)

/** Never tells whether the address has an account. */
export const sendCode = (reason: 'new' | 'reset', email: string): Promise<AuthProblem | null> =>
  attempt((auth) =>
    reason === 'new' ? auth.resend({ type: 'signup', email }) : auth.resetPasswordForEmail(email),
  )

/** The address whose reset code was right, until its new password is saved. */
let proven: string | undefined

/** A code works once. When only the password was refused, calling this again doesn't use the code again. */
export const finishReset = (
  email: string,
  token: string,
  password: string,
): Promise<AuthProblem | null> =>
  attempt(async (auth) => {
    if (proven !== email) {
      proven = email
      const { error } = await auth.verifyOtp({ email, token, type: 'recovery' })
      if (error) {
        proven = undefined
        return { error }
      }
    }
    const { error } = await auth.updateUser({ password })
    // It already is the password, which is what the user wants.
    if (error && error.code !== 'same_password') return { error }
    proven = undefined
    return auth.getSession()
  })

/** The code that already proved who this is, so a refused password can be tried again. */
let used: string | undefined

/** For someone signed in: a code from `sendCode('reset', email)` and the new password. The session stays. */
export const changePassword = (
  email: string,
  token: string,
  password: string,
): Promise<AuthProblem | null> =>
  attempt(async (auth) => {
    if (used !== token) {
      const { error } = await auth.verifyOtp({ email, token, type: 'recovery' })
      if (error) return { error }
      used = token
    }
    const { error } = await auth.updateUser({ password })
    // It already is the password, which is what the user wants.
    if (error && error.code !== 'same_password') return { error }
    used = undefined
    return auth.getSession()
  })

/** Forgets a reset that was left halfway. */
export async function leaveReset(): Promise<void> {
  if (!proven) return
  proven = undefined
  await secureStorage.removeItem(SESSION)
}

// Google

/** Windows needs its own way back from the browser, which comes later. */
export const googleAvailable = (): boolean => GOOGLE_CLIENT_ID !== '' && platform() !== 'windows'

/** Google accounts exist, but this platform can't sign in with one. Setting a password helps. */
export const googleElsewhere = (): boolean => GOOGLE_CLIENT_ID !== '' && !googleAvailable()

function comesFromGoogle(): boolean {
  if (platform() !== 'web' || GOOGLE_CLIENT_ID === '') return false
  const params = new URLSearchParams(`${location.search}&${location.hash.slice(1)}`)
  return params.has('code') || params.has('error')
}

/** On the web this leaves the page. The rest happens in `startAuth` when the user comes back. */
export async function signInWithGoogle(): Promise<AuthProblem | null> {
  proven = undefined
  if (platform() === 'web') {
    const redirectTo = `${location.origin}/`
    return attempt((auth) =>
      auth.signInWithOAuth({ provider: 'google', options: { redirectTo } }).then(({ error }) => ({
        error,
      })),
    )
  }
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)))
  let token: string | null
  try {
    token = await askAndroid(nonce)
  } catch (error) {
    if ((error as { code?: string }).code === 'USER_CANCELLED') return null
    console.error('Google', error)
    return 'google_failed'
  }
  if (!token) return 'google_failed'
  const id = token
  return attempt((auth) => auth.signInWithIdToken({ provider: 'google', token: id, nonce }))
}

/** Android's own account picker. Google gets the nonce hashed, and the server compares it with the real one. */
async function askAndroid(nonce: string): Promise<string | null> {
  const { SocialLogin } = await import('@capgo/capacitor-social-login')
  await SocialLogin.initialize({
    google: { webClientId: GOOGLE_CLIENT_ID, skipAuthOnlyAuthorizationAfterSignIn: true },
  })
  const hashed = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(nonce))))
  const { result } = await SocialLogin.login({ provider: 'google', options: { nonce: hashed } })
  // We only needed the token. This also makes the picker ask again next time.
  await SocialLogin.logout({ provider: 'google' }).catch(() => {})
  return result.responseType === 'online' ? result.idToken : null
}

const bytes = (text: string) => new TextEncoder().encode(text)
const hex = (data: Uint8Array) =>
  Array.from(data, (byte) => byte.toString(16).padStart(2, '0')).join('')

/**
 * For someone signed in, before something that can't be undone: signs in once more, with the password or a code from
 * `sendCode('reset', email)`. The server remembers when that was. A code works once.
 */
export const proveIdentity = (
  email: string,
  proof: { password: string } | { code: string },
): Promise<AuthProblem | null> =>
  attempt((auth) =>
    'password' in proof
      ? auth.signInWithPassword({ email, password: proof.password })
      : auth.verifyOtp({ email, token: proof.code, type: 'recovery' }),
  )

/**
 * Removes the account and everything it has on the server. Clear this device afterwards, with `signOut`. Needs a
 * connection and `proveIdentity` in the ten minutes before: the server checks that, and otherwise it is
 * `prove_again`.
 */
export async function deleteAccount(): Promise<AuthProblem | null> {
  try {
    const { error, status } = await (await connect()).rpc('delete_account')
    // Already gone, on another device perhaps.
    if (!error || error.message === 'account_gone') return null
    if (error.message === 'sign_in_again') return 'prove_again'
    console.error('Delete account', error)
    return status ? 'unknown' : 'offline'
  } catch {
    return 'offline'
  }
}

/**
 * Forgets the account and the session. Clear the user's things first, with `sync.signOut`. `last` runs once the account
 * is gone from this device, before any screen hears of it. The server is told afterwards, and nobody has to wait for that.
 */
export async function signOut(last = async () => {}): Promise<{ told: Promise<void> }> {
  const saved = await secureStorage.getItem(SESSION)
  await secureStorage.removeItem(SESSION)
  localStorage.removeItem(ACCOUNT)
  await last()
  show({ account: null, ended: false, problem: null })
  return { told: endOnServer(saved) }
}

/** Best effort. Not `auth.signOut`, which waits for the network before it lets go. */
async function endOnServer(session: string | null): Promise<void> {
  try {
    const token = JSON.parse(session ?? '{}').access_token
    if (token) await (await connect()).auth.admin.signOut(token, 'local')
  } catch (error) {
    console.warn('Sign-out', error)
  }
}
