/** The login part of Supabase's web API in memory, for unit tests and for the screens' tests. */

export interface FakeRequest {
  method: string
  url: string
  headers: Record<string, string>
  body: string | null
}
export interface FakeAnswer {
  status: number
  body: unknown
  headers?: Record<string, string>
}

interface User {
  id: string
  email: string
  password: string
  confirmed: boolean
}

/** One session: who signed in, and when. Renewing keeps it, as `session_id` and `amr` in the real token do. */
interface Login {
  user: User
  at: number
}

const HOUR = 3600
const encode = (value: unknown) =>
  btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
const fail = (status: number, code: string, more = {}): FakeAnswer => ({
  status,
  body: { code, message: 'The app must not depend on this text', ...more },
  headers: { 'x-supabase-api-version': '2024-01-01' },
})
const ok = (body: unknown = {}): FakeAnswer => ({ status: 200, body })

export class FakeAuth {
  readonly users: User[] = []
  /** Every email sent, the newest last. New projects send eight digits. */
  readonly emails: { to: string; kind: 'new' | 'reset'; code: string }[] = []
  /** What was asked, such as `POST /signup`. */
  readonly asked: string[] = []
  /** Seconds until an access token expires. */
  tokenLife = HOUR
  private readonly codes = new Map<string, { kind: 'new' | 'reset'; user: User }>()
  private readonly refresh = new Map<string, Login>()
  /** The newest token that came in place of an older one. */
  private readonly newer = new Map<string, string>()
  private readonly access = new Map<string, { login: Login; until: number }>()
  private count = 0
  private failures: FakeAnswer[] = []

  addUser(email: string, password: string, confirmed = true): User {
    const user = { id: crypto.randomUUID(), email, password, confirmed }
    this.users.push(user)
    return user
  }

  /** The next request is answered with this error. */
  failNext(status: number, code: string, more = {}): void {
    this.failures.push(fail(status, code, more))
  }

  /** Ends every session of a user, as changing the password elsewhere or deleting the account does. */
  revoke(user: User): void {
    this.end((login) => login.user === user)
  }

  private end(isOver: (login: Login) => boolean): void {
    for (const [token, login] of this.refresh) if (isOver(login)) this.refresh.delete(token)
    for (const [token, { login }] of this.access) if (isOver(login)) this.access.delete(token)
  }

  private loginOf({ headers }: FakeRequest): Login | undefined {
    const known = this.access.get((headers.authorization ?? '').replace('Bearer ', ''))
    return known && known.until > Date.now() / 1000 ? known.login : undefined
  }

  /** Who a request comes from, if its token is still good. */
  userOf(request: FakeRequest): User | undefined {
    return this.loginOf(request)?.user
  }

  /** Did this session begin with a password or a code in the last ten minutes? As the database asks. */
  signedInJustNow(request: FakeRequest): boolean {
    const login = this.loginOf(request)
    return !!login && login.at > Date.now() - 600_000
  }

  /** A new session, as the app stores it. `at` is when the user signed in. */
  session(user: User, at = Date.now()) {
    return this.tokensFor({ user, at })
  }

  private tokensFor(login: Login) {
    const { user } = login
    const n = ++this.count
    const until = Math.floor(Date.now() / 1000) + this.tokenLife
    const access_token = [
      encode({ alg: 'none' }),
      encode({ sub: user.id, exp: until, n }),
      'x',
    ].join('.')
    const refresh_token = `refresh-${n}`
    this.access.set(access_token, { login, until })
    this.refresh.set(refresh_token, login)
    return {
      access_token,
      refresh_token,
      token_type: 'bearer',
      expires_in: this.tokenLife,
      expires_at: until,
      user: this.publicUser(user),
    }
  }

  private publicUser({ id, email }: User) {
    return { id, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' }
  }

  private send(kind: 'new' | 'reset', user: User) {
    const code = String(10_000_000 + ++this.count)
    this.codes.set(code, { kind, user })
    this.emails.push({ to: user.email, kind, code })
  }

  /** Answers a request to `/auth/v1/...`. */
  handle(request: FakeRequest): FakeAnswer {
    const { pathname, searchParams } = new URL(request.url)
    const path = pathname.replace('/auth/v1', '')
    const grant = searchParams.get('grant_type')
    this.asked.push(`${request.method} ${path}${grant ? ` ${grant}` : ''}`)
    const failure = this.failures.shift()
    if (failure) return failure
    const body = JSON.parse(request.body || '{}')
    const user = this.users.find(({ email }) => email === body.email)

    switch (path) {
      case '/signup': {
        // As the real server: an address that has an account looks like a new one, and gets no email.
        const fresh = user ?? this.addUser(body.email, body.password, false)
        if (!fresh.confirmed) this.send('new', fresh)
        return ok({
          ...this.publicUser(fresh),
          ...(fresh.confirmed && { id: crypto.randomUUID() }),
        })
      }
      case '/token':
        return this.token(grant, body, user)
      case '/verify': {
        const code = this.codes.get(body.token)
        const kind = body.type === 'recovery' ? 'reset' : 'new'
        if (!code || code.kind !== kind || code.user !== user) return fail(403, 'otp_expired')
        this.codes.delete(body.token)
        user.confirmed = true
        return ok(this.session(user))
      }
      case '/resend':
        if (user && !user.confirmed) this.send('new', user)
        return ok()
      case '/recover':
        if (user) this.send('reset', user)
        return ok()
      case '/user': {
        const me = this.userOf(request)
        if (!me) return fail(401, 'bad_jwt')
        if (request.method === 'GET') return ok(this.publicUser(me))
        if (me.password === body.password) return fail(422, 'same_password')
        me.password = body.password
        return ok(this.publicUser(me))
      }
      case '/logout': {
        // The app only ever ends its own session.
        const mine = this.loginOf(request)
        if (mine) this.end((login) => login === mine)
        return { status: 204, body: null }
      }
      default:
        return fail(404, 'not_found')
    }
  }

  private token(
    grant: string | null,
    body: Record<string, string>,
    user: User | undefined,
  ): FakeAnswer {
    if (grant === 'password') {
      if (!user || user.password !== body.password) return fail(400, 'invalid_credentials')
      return user.confirmed ? ok(this.session(user)) : fail(400, 'email_not_confirmed')
    }
    if (grant === 'refresh_token') {
      // As on Supabase, a token still works after its answer got lost, until the token that replaced it is used.
      const given = body.refresh_token ?? ''
      const current = this.newer.get(given) ?? given
      const login = this.refresh.get(current)
      if (!login) return fail(400, 'refresh_token_not_found')
      this.refresh.delete(current)
      const session = this.tokensFor(login)
      this.newer.set(given, session.refresh_token)
      return ok(session)
    }
    // Google: the tests use the user's id as the code or token that Google would give.
    const google = this.users.find(({ id }) => id === (body.auth_code ?? body.id_token))
    return google ? ok(this.session(google)) : fail(400, 'bad_oauth_callback')
  }
}
