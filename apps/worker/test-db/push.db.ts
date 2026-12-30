/** A plan from the phone, through the real SQL and the Worker, to Firebase, which is the only thing made up here. */
import { Pool } from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Item } from '../src/database'
import { forgetAccessToken } from '../src/google'
import { run } from '../src/run'
import { type Answer, envWith, firebaseError, json, Outside, slot } from '../src/testing/outside'

/** Connects with the settings from packages/data/test-db/run.sh. */
const admin = new Pool({ max: 2 })
const api = new Pool({ user: 'authenticator', max: 8 })
afterAll(() => Promise.all([admin.end(), api.end()]))

/** Calls a function the way Supabase's API does. */
async function rpc(claims: { role: string; sub?: string }, name: string, args: object) {
  const client = await api.connect()
  try {
    await client.query('begin')
    const text = JSON.stringify(claims)
    await client.query("select set_config('request.jwt.claims', $1, true)", [text])
    await client.query(`set local role ${claims.role}`)
    // A list of words is an array in SQL. Everything else that isn't plain stays JSON.
    const isWords = (value: unknown) => Array.isArray(value) && typeof value[0] === 'string'
    const values = Object.values(args).map((value) =>
      typeof value === 'object' && !isWords(value) ? JSON.stringify(value) : value,
    )
    const list = Object.keys(args).map((arg, n) => `${arg} => $${n + 1}`)
    const { rows } = await client.query(`select public.${name}(${list}) as answer`, values)
    await client.query('commit')
    return json(200, rows[0].answer)
  } catch (error) {
    await client.query('rollback')
    const { code, message } = error as { code: string; message: string }
    return json(code === '28000' ? 403 : 400, { code, message })
  } finally {
    client.release()
  }
}

let secret: string
beforeAll(async () => {
  secret = (await admin.query('select private.new_push_secret() as secret')).rows[0].secret
})

let outside: Outside
let user: string
let phone: string
const logs = vi.fn()
beforeEach(async () => {
  outside = new Outside()
  outside.database = (name, args) => rpc({ role: 'anon' }, name, args)
  forgetAccessToken()
  vi.stubGlobal('fetch', outside.fetch)
  vi.spyOn(console, 'log').mockImplementation(logs)
  vi.spyOn(console, 'error').mockImplementation(logs)
  // What an earlier test left is no longer due.
  await admin.query('update private.push_devices set next_at = null')
  user = crypto.randomUUID()
  phone = crypto.randomUUID()
  await admin.query('insert into auth.users (id) values ($1)', [user])
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const wake = () => run(envWith({ PUSH_SECRET: secret }))
const asUser = (name: string, args: object) => rpc({ role: 'authenticated', sub: user }, name, args)
const save = async (items: Item[], device = phone, platform = 'android') => {
  const token = `token of ${device}`
  const answer = await asUser('save_push_plan', { device, platform, token, items })
  expect(answer.status).toBe(200)
}
const planned = (id: number, inSeconds: number): Item => ({
  id,
  at: new Date(Date.now() + inSeconds * 1000).toISOString(),
  title: `Title ${id}`,
  body: '',
  category: 'reminders',
  slots: [slot(id)],
})
/** Time passes by moving what is stored for this user. */
const pass = (time: string) =>
  admin.query(
    `update private.push_devices set
      next_at = next_at - $1::interval, leased_until = leased_until - $1::interval,
      items = (select coalesce(jsonb_agg(i || jsonb_build_object('at',
        private.iso((i ->> 'at')::timestamptz - $1::interval))), '[]')
        from jsonb_array_elements(items) i)
    where user_id = $2`,
    [time, user],
  )
const sent = () => outside.sent.map(({ token, data }) => [token, data.kind, data.id])

it('a plan is sent at its time, once, with whose it is', async () => {
  await save([planned(1, 60), planned(2, 3600)])
  await wake()
  expect(sent()).toEqual([])
  await pass('1 minute')
  await wake()
  await wake()
  expect(sent()).toEqual([[`token of ${phone}`, 'show', '1']])
  expect(outside.sent[0].data).toMatchObject({ v: '1', user })
  expect(JSON.parse(outside.sent[0].data.slots)).toEqual([slot(1)])
  await pass('1 hour')
  await wake()
  expect(sent().at(-1)).toEqual([`token of ${phone}`, 'show', '2'])
})

it('an iPhone gets its plan too, and nothing for what was ticked elsewhere', async () => {
  const iPhone = crypto.randomUUID()
  await save([planned(1, 60), planned(2, 60)], iPhone, 'web')
  await asUser('tell_devices', { device: phone, done: [slot(1)] })
  await wake()
  expect(sent()).toEqual([])
  await pass('1 minute')
  await wake()
  expect(sent()).toEqual([[`token of ${iPhone}`, 'show', '2']])
  expect(outside.sent[0]).toMatchObject({ webpush: { headers: { Urgency: 'high' } } })
  expect(outside.sent[0]).not.toHaveProperty('android')
})

it('what Firebase could not take comes again, and what it took does not', async () => {
  await save([planned(1, 60), planned(2, 60)])
  await pass('1 minute')
  outside.firebase = (_, body) =>
    body.includes('Title 1') ? json(200, {}) : firebaseError(503, 'UNAVAILABLE', 'UNAVAILABLE')
  await wake()
  await wake()
  expect(sent()).toHaveLength(2)
  outside.firebase = () => json(200, {})
  await pass('2 minutes')
  await wake()
  expect(sent().slice(2)).toEqual([[`token of ${phone}`, 'show', '2']])
})

it('an app that was removed is forgotten', async () => {
  await save([planned(1, 60)])
  await pass('1 minute')
  outside.firebase = () => firebaseError(404, 'NOT_FOUND', 'UNREGISTERED')
  await wake()
  const left = await admin.query('select from private.push_devices where user_id = $1', [user])
  expect(left.rowCount).toBe(0)
})

it('done on the laptop: the phone hears it, and nobody is reminded later', async () => {
  await save([planned(1, 60)])
  await asUser('tell_devices', { device: crypto.randomUUID(), done: [slot(1)] })
  await wake()
  await wake()
  expect(outside.sent).toHaveLength(1)
  expect(outside.sent[0].data).toMatchObject({ kind: 'clear', user })
  expect(JSON.parse(outside.sent[0].data.slots)).toEqual([slot(1)])
  await pass('1 minute')
  await wake()
  expect(outside.sent).toHaveLength(1)
})

it('two Workers at once send everything once', async () => {
  for (let n = 0; n < 7; n++) {
    const items = Array.from({ length: 10 }, (_, id) => planned(id + 1, 60))
    await save(items, crypto.randomUUID())
  }
  await pass('1 minute')
  await Promise.all([wake(), wake()])
  await wake()
  expect(sent()).toHaveLength(70)
  expect(new Set(sent().map(String)).size).toBe(70)
})

it.each<[string, () => Answer]>([
  ['phones that take everything', () => json(200, {})],
  ['devices that Firebase does not know', () => firebaseError(404, 'NOT_FOUND', 'UNREGISTERED')],
])('one account with 2,000 reminders for one minute holds up nobody: %s', async (_, answer) => {
  const quiet = user
  user = crypto.randomUUID()
  await admin.query('insert into auth.users (id) values ($1)', [user])
  const list = Array.from({ length: 200 }, (_, n) => planned(n + 1, 60))
  for (let n = 0; n < 10; n++) await save(list, crypto.randomUUID())
  await pass('61 seconds')
  user = quiet
  await save([planned(1, 60), planned(2, 60)])
  await pass('1 minute')
  const own = `token of ${phone}`
  outside.firebase = (token) => (token === own ? json(200, {}) : answer())
  await wake()
  expect(outside.sent.filter(({ token }) => token === own)).toHaveLength(2)
  expect(outside.sent.length).toBeGreaterThan(10)
})

it('200 ordinary reminders fit in one plan', async () => {
  const name = 'Read ten pages before bed'
  const items = Array.from({ length: 200 }, (_, n) => ({
    ...planned(n + 1, 86_400 * 8 + n * 3600),
    title: name,
    body: `${name}, ${name} and 3 more`,
    buttons: 'reminder-several',
    slots: [slot(1), slot(2), slot(3)],
  }))
  await save(items)
})

it('the wrong secret sends nothing', async () => {
  await save([planned(1, 60)])
  await pass('1 minute')
  await run(envWith())
  expect(outside.sent).toEqual([])
  expect(logs).toHaveBeenLastCalledWith(
    '{"message":"Supabase does not accept PUSH_SECRET.","code":"28000"}',
  )
})
