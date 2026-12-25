/** Stands in for Supabase, Google and Firebase. Nothing real is ever called. */
import { vi } from 'vitest'
import type { Item, Job, Slot } from '../database'
import type { Env } from '../env'

export const PROJECT = 'test-project'
export const SECRET = 'f'.repeat(64)
export const ACCOUNT = 'sender@test-project.iam.gserviceaccount.com'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
export const SEND_URL = `https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`

const keys = (await crypto.subtle.generateKey(
  {
    name: 'RSASSA-PKCS1-v1_5',
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: 'SHA-256',
  },
  true,
  ['sign', 'verify'],
)) as CryptoKeyPair
const der = (await crypto.subtle.exportKey('pkcs8', keys.privateKey)) as ArrayBuffer
const lines = btoa(String.fromCharCode(...new Uint8Array(der))).replace(/.{64}/g, '$&\n')
export const PRIVATE_KEY = `-----BEGIN PRIVATE KEY-----\n${lines}\n-----END PRIVATE KEY-----\n`
export const publicKey = keys.publicKey

export const serviceAccount = (changes: object = {}) =>
  JSON.stringify({
    type: 'service_account',
    project_id: PROJECT,
    private_key_id: 'key-id',
    private_key: PRIVATE_KEY,
    client_email: ACCOUNT,
    ...changes,
  })

export const envWith = (changes: Partial<Env> = {}): Env => ({
  SUPABASE_URL: 'https://db.test',
  SUPABASE_KEY: 'public-key',
  SENDS_PER_RUN: '40',
  PUSH_SECRET: SECRET,
  FCM_SERVICE_ACCOUNT: serviceAccount(),
  ...changes,
})

export interface Call {
  url: string
  headers: Headers
  body: string
}
export type Answer = Response | Error

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** As Firebase writes its errors. */
export const firebaseError = (status: number, name: string, errorCode?: string, more = {}) =>
  json(status, {
    error: {
      code: status,
      status: name,
      message: 'Text that may repeat a token',
      details: errorCode && [
        { '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode },
      ],
      ...more,
    },
  })

export class Outside {
  readonly calls: Call[] = []
  /** What the database hands out, one list for each time it is asked. */
  jobs: Job[][] = []
  /** By default Firebase takes everything. */
  firebase: (token: string, body: string) => Answer | Promise<Answer> = () =>
    json(200, { name: 'x' })
  google: () => Answer = () => json(200, { access_token: 'access', expires_in: 3599 })
  database: (name: string, args: Record<string, unknown>) => Answer | Promise<Answer> = (name) =>
    name === 'take_pushes'
      ? json(200, this.jobs.shift() ?? [])
      : new Response(null, { status: 204 })

  readonly fetch = vi.fn(async (input: string, init: RequestInit) => {
    const call = { url: input, headers: new Headers(init.headers), body: String(init.body) }
    this.calls.push(call)
    const answer = await this.answer(call)
    if (answer instanceof Error) throw answer
    return answer
  })

  private answer({ url, body }: Call) {
    if (url === TOKEN_URL) return this.google()
    if (url === SEND_URL) return this.firebase(JSON.parse(body).message.token ?? '', body)
    if (url.startsWith('https://db.test/rest/v1/rpc/')) {
      return this.database(url.split('/').at(-1) ?? '', JSON.parse(body))
    }
    throw new Error(`Unexpected request to ${url}`)
  }

  private to = (part: string) => this.calls.filter(({ url }) => url.endsWith(part))
  get taken() {
    return this.to('take_pushes').map(({ body }) => JSON.parse(body))
  }
  get reported() {
    return this.to('report_pushes').flatMap(({ body }) => JSON.parse(body).results)
  }
  get sent() {
    return this.to('messages:send').map(({ body }) => JSON.parse(body).message)
  }
  get tokenCalls() {
    return this.to('/token')
  }
}

export const slot = (n: number): Slot => ({
  type: 'habit',
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  day: '2027-01-02',
  time: '06:00',
})

export const item = (id: number, changes: Partial<Item> = {}): Item => ({
  id,
  at: new Date().toISOString(),
  title: `Title ${id}`,
  body: `Body ${id}`,
  category: 'reminders',
  buttons: 'reminder',
  slots: [slot(id)],
  ...changes,
})

let leases = 0
export const job = (
  token: string,
  show: Item[],
  clear: Slot[] = [],
  platform = 'android',
): Job => ({
  lease: `lease-${++leases}`,
  user: `user of ${token}`,
  platform,
  token,
  show,
  clear,
})
