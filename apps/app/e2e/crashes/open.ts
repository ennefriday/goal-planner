import type { Page, Request } from '@playwright/test'
import type { FakeSupabase } from '../fake-supabase'
import { PRAY } from '../phone'
import { expect } from '../signed-in'
import { CRASH_REPORTS } from './address'

const SERVICE = new URL(CRASH_REPORTS).origin
/** What someone wrote. None of it may ever leave the device in a report. */
export const PRIVATE = [
  'Mama',
  'divorce',
  'Grüße',
  '日記',
  'me@example.com',
  '3f2b8c1e-0d4a-4f6b-9a7c-1b2c3d4e5f60',
]

export const WORDS = PRIVATE.join(' ')

/** From now on no day of the week can be written, so the screens that name one break while they are drawn. */
export const breaking = (words: string) => {
  const real = Intl.DateTimeFormat
  const write = (locale?: string, options?: Intl.DateTimeFormatOptions) => {
    if (options?.weekday) throw new RangeError(`Invalid time value: ${words}`)
    return new real(locale, options)
  }
  Object.defineProperty(Intl, 'DateTimeFormat', { get: () => ofDay, set: () => {} })
  // biome-ignore lint/complexity/useArrowFunction: it is called with `new`
  const ofDay = function (locale?: string, options?: Intl.DateTimeFormatOptions) {
    return write(locale, options)
  }
}

/** In place of Sentry. Gives everything that was asked of it, and answers with `status`. */
export async function service(page: Page, status = 200) {
  const got: Request[] = []
  await page.route(`${SERVICE}/**`, (route) => {
    got.push(route.request())
    const headers = { 'access-control-allow-origin': '*' }
    return route.fulfill({ status, headers, json: {} })
  })
  return got
}
/** The event in a letter. */
export const eventIn = (request: Request | undefined) =>
  JSON.parse(request?.postData()?.split('\n')[2] ?? 'null')

/** One habit, in the afternoon, when the check-in asks nothing. The clock runs and can be moved on. */
export async function open(
  page: Page,
  server: FakeSupabase,
  me: { id: string },
  { time = '14:00:00', path = '/' } = {},
) {
  server.save(me, 'habits', { name: 'Pray' }, PRAY)
  server.save(me, 'habit_schedules', { habit_id: PRAY, starts_on: '2026-01-01', type: 'daily' })
  await page.clock.install({ time: `2026-12-23T${time}` })
  await page.goto(path)
  if (path === '/') await isOpen(page)
}
export const isOpen = (page: Page) =>
  expect(page.getByRole('button', { name: 'Pray Others' })).toBeVisible()
export async function openAgain(page: Page) {
  await page.reload()
  await isOpen(page)
}
/** Past the moment at which the app looks at what the phone tells, and sends. */
export const later = (page: Page) => page.clock.fastForward(4000)

type Crash = { column?: number; name?: string; message?: string }

/** An error of the app that nobody catches, with private words in everything that an error can hold. */
export async function crash(page: Page, how: Crash = {}) {
  await page.evaluate(
    async ([words, { column = 4711, name, message }]) => {
      const file = document.querySelector<HTMLScriptElement>('script[type=module]')?.src
      const make = (error: Error, called: string, at: number) => {
        // As V8 writes it: the message first, then a function that is called like something the user wrote.
        const stack = `${called}: ${words}
    at Object.${words} [as ${words}] (${file}:1:${at})
    at ${words} (${location.origin}/goals/3f2b8c1e-0d4a-4f6b-9a7c-1b2c3d4e5f60:1:1)
    at ${words} (${location.origin}/assets/Mama.js:1:1)`
        return Object.assign(error, { stack, name: called, code: words, details: words })
      }
      const cause = make(new Error(words), words, 12)
      const error = make(new Error(message ?? words, { cause }), name ?? words, column)
      Promise.reject(error)
      await new Promise((done) => setTimeout(done))
    },
    [WORDS, how] as const,
  )
}

export const question = (page: Page) => page.getByRole('region', { name: 'Crash report' })
export const say = (page: Page, name: 'Send' | 'Always' | 'Don’t send') =>
  question(page).getByRole('button', { name, exact: true }).click()
