import type { Page, Route } from '@playwright/test'
import { FakeServer } from '../../../packages/data/src/testing/fake-server'
import { FakeAuth, type FakeRequest } from '../../../packages/platform/src/testing/fake-auth'
import { FakePush } from './fake-push'

type Change = Parameters<FakeServer['apply']>[1][number]

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    'authorization, apikey, content-type, prefer, x-client-info, x-supabase-api-version, accept-profile, content-profile',
  'access-control-allow-methods': '*',
  'access-control-expose-headers': 'x-supabase-api-version',
}

/** Supabase as the app sees it: login, and the database's rules, both in memory. */
export class FakeSupabase {
  readonly auth = new FakeAuth()
  readonly data = new FakeServer()
  readonly push = new FakePush()
  /** No request arrives. */
  down = false
  /** The user's account was deleted. */
  gone = false
  /** Changes to these tables are refused. */
  readonly refusing = new Set<string>()
  /** This much of the user's account is used, from 0 to 1. More than 1 leaves no room for anything new. */
  fill(user: { id: string }, share: number): void {
    const account = this.data.account(user.id)
    account.limit = Math.floor(account.used / share)
  }
  /** Holds back the answers for the user's data until this is resolved. */
  hold: Promise<unknown> | undefined

  async serve(page: Page): Promise<void> {
    // The app itself comes over http here, and from https://localhost inside Android. So this is everything else, and no
    // test can reach a real server.
    await page.route(
      ({ protocol, hostname }) => protocol === 'https:' && hostname !== 'localhost',
      (route) => this.answer(route),
    )
    // Accepts the connection and says nothing, as when no other device is active.
    await page.routeWebSocket(/^wss:/, () => {})
  }

  /** Something another device of this user saves. */
  save(
    user: { id: string },
    table: Change['table'],
    fields: Change['fields'],
    id?: string,
    edited_at = new Date().toISOString(),
  ): string {
    const row_id = id ?? crypto.randomUUID()
    const change = { id: crypto.randomUUID(), table, row_id, edited_at, fields }
    const answer = this.data.apply(user.id, [change])
    if (!answer.ok) throw new Error(JSON.stringify(answer.failed))
    return row_id
  }

  private async answer(route: Route): Promise<void> {
    const request = route.request()
    if (this.down) return route.abort('internetdisconnected')
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const asked: FakeRequest = {
      method: request.method(),
      url: request.url(),
      headers: request.headers(),
      body: request.postData(),
    }
    const isData = asked.url.includes('/rest/v1/')
    if (isData) await this.hold
    const { status, body, headers } = isData ? this.rest(asked) : this.auth.handle(asked)
    // The page may have been closed or reloaded meanwhile.
    await route
      .fulfill({
        status,
        headers: { ...CORS, ...headers },
        ...(body !== null && { json: body }),
      })
      .catch(() => {})
  }

  private rest(request: FakeRequest): { status: number; body: unknown; headers?: undefined } {
    const user = this.auth.userOf(request)
    if (!user) return { status: 401, body: { code: 'PGRST303', message: 'JWT expired' } }
    if (this.gone) return { status: 403, body: { code: '28000', message: 'account_gone' } }
    const { pathname, searchParams } = new URL(request.url)
    const what = pathname.replace('/rest/v1/', '')
    const args = JSON.parse(request.body || '{}')
    if (what === 'rpc/apply_changes') {
      const failed = (args.changes as Change[])
        .filter(({ table }) => this.refusing.has(table))
        .map(({ id }) => ({ change_id: id, code: 'bad_value', field: null }))
      const server_time = new Date().toISOString()
      if (failed.length > 0) return { status: 200, body: { ok: false, server_time, failed } }
      return { status: 200, body: this.data.apply(user.id, args.changes) }
    }
    const pushed = this.push.answer(user.id, what.replace('rpc/', ''), args)
    if (pushed) return pushed
    if (what === 'rpc/delete_account') {
      if (!this.auth.signedInJustNow(request)) {
        return { status: 403, body: { code: '28000', message: 'sign_in_again' } }
      }
      this.gone = true
      this.push.forget(user.id)
      return { status: 200, body: null }
    }
    if (what === 'rpc/account_room') return { status: 200, body: this.data.room(user.id) }
    if (what === 'rpc/empty_trash') {
      this.data.emptyTrash(user.id)
      return { status: 200, body: null }
    }
    if (what === 'rpc/pull_changes') {
      return { status: 200, body: this.data.pull(user.id, args.since, args.max_rows) }
    }
    const { rev, rows } = this.data.account(user.id)
    if (what === 'user_sync') return { status: 200, body: [{ rev }] }
    const after = searchParams.get('id')?.replace('gt.', '') ?? ''
    const body = [...rows.values()]
      .filter(({ table, row }) => table === what && !row.purged_at && row.id > after)
      .map(({ row }) => row)
      .sort((a, b) => (a.id < b.id ? -1 : 1))
    return { status: 200, body }
  }
}
