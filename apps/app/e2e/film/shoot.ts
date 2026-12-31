// biome-ignore-all lint: a tool, not a test. Opens the app on the made-up life and takes one picture with its places.
import { mkdirSync, writeFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { test as app, expect, settled, TODAY } from '../habits/open'
import { type Life, life } from './life'

export { expect, settled, TODAY }
export const OUT = process.env.FILM ?? ''
export const PHONE = { width: 390, height: 844 }
export const DESK = { width: 1240, height: 780 }

type Open = {
  life?: Life | false
  path?: string
  /** The user's clock, in Lagos. */
  time?: string
  day?: string
  /** Kept on the device before the app starts. */
  kept?: Record<string, string>
  dark?: boolean
  /** More of the life, saved after it. */
  also?: () => void
}

export const test = app.extend<{ film: (options?: Open) => Promise<void> }>({
  film: ({ page, server, me }, use) =>
    use(async (options = {}) => {
      const { path = '/', time = '12:20', day = TODAY, dark } = options
      if (options.life !== false) life(server, me, options.life)
      options.also?.()
      const kept = {
        'goalwren.today.held': 'yes',
        'goalwren.journal-lock.offered': 'yes',
        ...options.kept,
      }
      await page.addInitScript((kept) => {
        // Only the first time: the app's own later choices stay.
        if (sessionStorage.getItem('film')) return
        sessionStorage.setItem('film', 'yes')
        for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, value)
      }, kept)
      await page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' })
      await page.clock.setFixedTime(`${day}T${time}:00+01:00`)
      await page.goto(path)
      await ready(page)
      await page.waitForTimeout(1500)
      await ready(page)
    }),
})

/** The phone's pictures and the computer's each run in their own project. */
export function onPhone() {
  test.skip(!OUT)
  test.skip(({ isMobile }) => !isMobile)
  test.use({ viewport: PHONE, deviceScaleFactor: 3 })
}
export function onDesk() {
  test.skip(!OUT)
  test.skip(({ isMobile }) => isMobile)
  test.use({ viewport: DESK, deviceScaleFactor: 2 })
}

export async function ready(page: Page) {
  await expect(page.locator('h1').filter({ visible: true }).first()).toBeVisible({
    timeout: 15_000,
  })
  await expect(page.locator('[data-waiting]')).toHaveCount(0)
  // Blocks far down only load once they come near.
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            [...document.querySelectorAll('main .animate-wait')].filter((block) => {
              const { top, bottom } = block.getBoundingClientRect()
              return bottom > 0 && top < innerHeight
            }).length,
        ),
      { timeout: 15_000 },
    )
    .toBe(0)
  await page.evaluate(() => document.fonts.ready)
  await settled(page)
}

/** Waits for the messages at the bottom to be gone, by closing them. */
export async function noToast(page: Page) {
  for (let n = 0; n < 4; n++) {
    const close = page
      .locator('[data-toast] [data-toast]')
      .getByRole('button', { name: /close|dismiss/i })
    if (
      !(await close
        .first()
        .isVisible()
        .catch(() => false))
    )
      break
    await close.first().click()
    await page.waitForTimeout(400)
  }
}

/** Every thing on the screen that a film may want to cut out, by kind and name. */
function places(): Record<string, number[]> {
  const found: Record<string, number[]> = {}
  const text = (element: Element | null | undefined) =>
    (element?.textContent ?? '').trim().replace(/\s+/g, ' ')
  const put = (key: string, element: Element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    if (
      width < 2 ||
      height < 2 ||
      x >= innerWidth ||
      y >= innerHeight ||
      x + width <= 0 ||
      y + height <= 0
    )
      return
    if (getComputedStyle(element).visibility === 'hidden') return
    let name = key
    for (let n = 2; found[name]; n++) name = `${key} ${n}`
    found[name] = [x, y, width, height].map((v) => Math.round(v * 100) / 100)
  }
  const each = (selector: string, say: (element: Element) => [string, Element] | undefined) => {
    for (const element of document.querySelectorAll(selector)) {
      const answer = say(element)
      if (answer && !answer[0].endsWith(':')) put(...answer)
    }
  }
  each('ul.tile-grid > li', (li) => [`tile:${text(li.querySelector('.text-title'))}`, li])
  each('li[class*="@container"]', (li) => [
    `row:${text(li.querySelector('.line-clamp-2.font-bold'))}`,
    li,
  ])
  each('[role="checkbox"][aria-label], input[type="checkbox"][aria-label]', (box) => {
    const row = box.closest('div[data-area]')
    return row ? [`row:${box.getAttribute('aria-label')}`, row] : undefined
  })
  each('[role="checkbox"][aria-label], input[type="checkbox"][aria-label]', (box) => [
    `tick:${box.getAttribute('aria-label')}`,
    box.closest('label') ?? box,
  ])
  each('a[href^="/goals/"][data-area]', (a) => {
    const big = a.querySelector('.text-title')
    return big
      ? [`card:${text(big)}`, a]
      : [`row:${text(a.querySelector('.line-clamp-2.font-bold'))}`, a]
  })
  each('a[href^="/habits/"][data-area]', (a) => [
    `row:${text(a.querySelector('.line-clamp-2.font-bold'))}`,
    a,
  ])
  each('a[href^="/routines/"]', (a) => [`routine:${text(a.querySelector('.text-title'))}`, a])
  each('main a[href^="/journal/"]', (a) => [
    `entry:${text(a.querySelector('.font-bold, h3, .text-title'))}`,
    a,
  ])
  each('nav[aria-label="Main"] > a, nav[aria-label="Main"] > button', (a) => [`tab:${text(a)}`, a])
  each(
    'button.bg-primary, a.bg-primary, button.min-h-13, a.min-h-13, [data-floating]',
    (button) => [`button:${button.getAttribute('aria-label') ?? text(button)}`, button],
  )
  each('[role="dialog"], [role="alertdialog"]', (sheet) => ['sheet', sheet])
  each('h1', (h1) => ['title', h1])
  return found
}

/** How much taller the window has to be so that nothing is left to scroll. */
function hidden(): number {
  let more = document.documentElement.scrollHeight - innerHeight
  for (const element of document.querySelectorAll('[role="dialog"], [role="dialog"] *')) {
    if (!/auto|scroll/.test(getComputedStyle(element).overflowY)) continue
    more = Math.max(more, element.scrollHeight - element.clientHeight)
  }
  return more
}

export async function tall(page: Page, most = Number.POSITIVE_INFINITY) {
  const { width } = page.viewportSize()!
  for (let n = 0; n < 8; n++) {
    await page.waitForTimeout(900)
    await ready(page)
    const more = await page.evaluate(hidden)
    const height = page.viewportSize()!.height
    if (more <= 1 || height >= most) break
    await page.setViewportSize({ width, height: Math.min(most, height + Math.ceil(more)) })
  }
  await page.evaluate(() => scrollTo(0, 0))
}

type Shot = {
  /** More places, by the key they get. */
  at?: Record<string, Locator>
  /** The window as tall as the page, or at most this tall. */
  long?: boolean | number
  /** Keeps the focus ring where it is. */
  focus?: boolean
  /** Keeps the message at the bottom. */
  toast?: boolean
  /** Only this part of the screen. The places are then counted from its corner. */
  only?: Locator
}

export async function shoot(page: Page, name: string, shot: Shot = {}) {
  if (shot.long) await tall(page, shot.long === true ? undefined : shot.long)
  if (!shot.toast) await noToast(page)
  await expect(page.getByText('Syncing', { exact: true })).toHaveCount(0, { timeout: 20_000 })
  if (!shot.focus) await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  // Away from everything, so that nothing looks hovered.
  const size = page.viewportSize()!
  await page.mouse.move(size.width - 1, 1)
  await page.waitForTimeout(700)
  await settled(page)
  const at = await page.evaluate(places)
  for (const [key, locator] of Object.entries(shot.at ?? {})) {
    const box = await locator.first().boundingBox()
    if (!box) throw new Error(`${name}: nothing at ${key}`)
    at[key] = [box.x, box.y, box.width, box.height].map((v) => Math.round(v * 100) / 100)
  }
  mkdirSync(`${OUT}/json`, { recursive: true })
  let { width: w, height: h } = size
  let clip: { x: number; y: number; width: number; height: number } | undefined
  if (shot.only) {
    const box = (await shot.only.boundingBox())!
    // A margin around the part, and nothing outside the window.
    const x = Math.max(0, box.x - 16)
    const y = Math.max(0, box.y - 16)
    clip = {
      x,
      y,
      width: Math.min(w - x, box.width + 32),
      height: Math.min(h - y, box.height + 32),
    }
    ;({ width: w, height: h } = clip)
    for (const [key, [left = 0, top = 0, wide = 0, high = 0]] of Object.entries(at)) {
      if (left + wide <= x || top + high <= y || left >= x + w || top >= y + h) delete at[key]
      else at[key] = [left - x, top - y, wide, high].map((v) => Math.round(v * 100) / 100)
    }
  }
  await page.screenshot({ path: `${OUT}/${name}.png`, ...(clip && { clip }) })
  const scale = await page.evaluate(() => devicePixelRatio)
  writeFileSync(`${OUT}/json/${name}.json`, JSON.stringify({ w, h, scale, at }))
}

/** Presses and holds, as a finger does. */
export async function hold(page: Page, target: Locator) {
  const box = (await target.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(800)
  await page.mouse.up()
}
