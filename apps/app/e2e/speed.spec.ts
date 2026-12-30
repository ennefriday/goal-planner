/**
 * How fast the app is with three years in it, on a processor as slow as a low-cost phone's. It measures and doesn't judge,
 * because every machine is different: SPEED=7 runs it with a processor seven times slower. The limits are in docs/RELEASE.md.
 */
import type { Page } from '@playwright/test'
import { daysAgo } from './habits/open'
import { saveLife } from './progress/open'
import { expect, test } from './signed-in'

const RATE = Number(process.env.SPEED ?? 0)
const RUNS = Number(process.env.RUNS ?? 5)

const middle = (times: number[]) => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]

/** From the first moment of the page until `selector` is there and two frames have been drawn. */
const opened = (page: Page, selector: string) =>
  page.evaluate(
    (wanted) =>
      new Promise<number>((done) => {
        const look = () => {
          if (!document.querySelector(wanted)) return requestAnimationFrame(look)
          requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now())))
        }
        look()
      }),
    selector,
  )

/** From a tap until `selector` is there and drawn. */
const after = (page: Page, tap: string, selector: string) =>
  page.evaluate(
    ([button, wanted]) =>
      new Promise<number>((done) => {
        const from = performance.now()
        document.querySelector<HTMLElement>(button)?.click()
        const look = () => {
          if (!document.querySelector(wanted)) return requestAnimationFrame(look)
          requestAnimationFrame(() => done(performance.now() - from))
        }
        look()
      }),
    [tap, selector] as const,
  )

test('three years on a slow phone', async ({ page, server, me }, info) => {
  test.skip(RATE === 0 || info.project.name !== 'phone', 'Only when asked, on a quiet machine')
  test.setTimeout(400_000)
  saveLife(server, me, { days: 1095 })
  for (let n = 0; n < 12; n++)
    server.save(me, 'goals', { title: `Goal ${n}`, status: 'in_progress' })
  const words = 'What went well today, and what I want to do better tomorrow. '.repeat(8)
  for (let ago = 0; ago < 400; ago++) {
    const text = { type: 'text', text: words }
    const body = { type: 'doc', content: [{ type: 'paragraph', content: [text] }] }
    const day = daysAgo(ago)
    server.save(me, 'journal_entries', { day, title: `Day ${ago}`, body, plain_text: words })
  }
  // By the real clock: a made-up one would also move the stopwatch.
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.getByText('Your history is still on its way')).toHaveCount(0)
  await page.waitForTimeout(4000)
  const cdp = await page.context().newCDPSession(page)
  const measure = async (name: string, run: () => Promise<number>) => {
    const times: number[] = []
    for (let i = 0; i < RUNS; i++) {
      times.push(await run())
      await page.waitForTimeout(700)
    }
    console.log(
      `${name.padEnd(18)} ${Math.round(middle(times) ?? 0)} ms   (${times.map(Math.round).join(', ')})`,
    )
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE })
  console.log(`Slowed down ${RATE} times`)

  const HABIT = 'main button[aria-pressed]'
  const open = (path: string, selector: string) => async () => {
    await page.goto(path, { waitUntil: 'commit' })
    return opened(page, selector)
  }
  await measure('open on Today', open('/', HABIT))
  await measure('open on Progress', open('/progress?unit=year', 'main input[aria-label$=" done"]'))
  await open('/', HABIT)()
  await page.waitForTimeout(3000)
  await measure('a tick', () =>
    page.evaluate(
      (selector) =>
        new Promise<number>((done) => {
          const tile = document.querySelector<HTMLElement>(selector)
          const before = tile?.getAttribute('aria-pressed')
          const from = performance.now()
          tile?.click()
          const look = () => {
            if (document.querySelector(selector)?.getAttribute('aria-pressed') === before)
              return requestAnimationFrame(look)
            requestAnimationFrame(() => done(performance.now() - from))
          }
          look()
        }),
      HABIT,
    ),
  )
  for (const [name, link, there] of [
    ['to Goals', 'nav a[href="/goals"]', 'main a[href^="/goals/"]'],
    ['to Habits', 'nav a[href="/habits"]', 'main a[href^="/habits/"]'],
    ['to Journal', 'nav a[href="/journal"]', 'main a[href^="/journal/"]'],
    ['to Today', 'nav a[href="/"]', HABIT],
  ] as const)
    await measure(name, async () => {
      const time = await after(page, link, there)
      if (name !== 'to Today') await after(page, 'nav a[href="/"]', HABIT)
      else await after(page, 'nav a[href="/habits"]', 'main a[href^="/habits/"]')
      return time
    })
})
