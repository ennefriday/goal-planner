import type { Page } from '@playwright/test'
import { addHabit, PRAY } from '../phone'
import { screenIsHere } from '../settings/open'
import { signIn, welcomed } from '../signed-in'
import { fromHomeScreen } from './phones'
import { expect, test } from './site'

/** The room that an iPhone keeps for its camera and the line at the bottom. */
type Edges = { top: number; bottom: number; left: number; right: number }
const UPRIGHT: Edges = { top: 59, bottom: 34, left: 0, right: 0 }
const TURNED: Edges = { top: 0, bottom: 21, left: 59, right: 59 }
const KEYBOARD = 336

test.beforeEach(async ({ page, server }) => {
  const me = server.auth.addUser('me@example.com', 'secret words')
  welcomed(server, me)
  await fromHomeScreen(page)
  await signIn(page, server, me)
  await page.goto('/')
  await screenIsHere(page)
  await addHabit(page, server, me, { id: PRAY, name: 'Pray' })
})

async function withEdges(page: Page, insets: Edges) {
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets })
}

/** What can be tapped or read, and lies where the iPhone has something of its own. Lists may scroll under the tabs. */
const hidden = (page: Page, edges: Edges, inside: string) =>
  page.evaluate(
    ([edges, inside]) => {
      const { innerWidth, innerHeight } = window
      return [...document.querySelectorAll<HTMLElement>(inside)]
        .flatMap((root) => [...root.querySelectorAll<HTMLElement>('a, button, input, h1, h2')])
        .filter((each) => each.checkVisibility() && !each.closest('.sr-only'))
        .flatMap((each) => {
          const { left, right, top, bottom, width, height } = each.getBoundingClientRect()
          const isShown = width > 1 && height > 1 && bottom > 0 && top < innerHeight
          const isUnder =
            left < edges.left ||
            right > innerWidth - edges.right ||
            top < edges.top ||
            bottom > innerHeight - edges.bottom
          return isShown && isUnder ? [each.outerHTML.slice(0, 120)] : []
        })
    },
    [edges, inside] as const,
  )

/** The keyboard of an iPhone lies over the page, and only this tells. */
const openKeyboard = (page: Page) =>
  page.evaluate((keyboard) => {
    const view = window.visualViewport
    Object.defineProperty(view, 'height', { get: () => innerHeight - keyboard })
    view?.dispatchEvent(new Event('resize'))
  }, KEYBOARD)

for (const [name, edges] of [
  ['upright', UPRIGHT],
  ['turned', TURNED],
] as const) {
  test(`nothing is under the camera or the bottom line, ${name}`, async ({ page }) => {
    if (name === 'turned') await page.setViewportSize({ width: 852, height: 393 })
    await withEdges(page, edges)
    await expect(page.getByRole('button', { name: /^Pray/ }).first()).toBeVisible()
    expect(await hidden(page, edges, 'nav')).toEqual([])
    // The list itself goes on under the tabs, and scrolls.
    expect(await hidden(page, { ...edges, bottom: -9999 }, 'main')).toEqual([])
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.waitForTimeout(400)
    expect(await hidden(page, { ...edges, top: 0 }, '[role="dialog"]')).toEqual([])
  })
}

test('the keyboard covers neither the search nor the journal’s bar', async ({ page }) => {
  await withEdges(page, UPRIGHT)
  await page.goto('/goals/tasks')
  await page.getByRole('main').getByRole('button', { name: 'Search' }).click()
  const search = page.getByRole('dialog', { name: 'Search' })
  await expect(search.getByRole('combobox')).toBeVisible()
  await page.waitForTimeout(400)
  expect(await hidden(page, UPRIGHT, '[role="dialog"] search')).toEqual([])
  await openKeyboard(page)
  const height = page.viewportSize()?.height ?? 0
  const endOf = async (part: ReturnType<Page['locator']>) => {
    const box = await part.boundingBox()
    return (box?.y ?? 0) + (box?.height ?? 0)
  }
  await expect.poll(() => endOf(search)).toBe(height - KEYBOARD)

  await page.goto('/journal/new')
  await page.getByRole('textbox', { name: 'Text', exact: true }).click()
  await openKeyboard(page)
  const bar = page.getByRole('toolbar', { name: 'Text style' })
  await expect.poll(() => endOf(bar)).toBe(height - KEYBOARD)
  // No empty strip under its buttons, where the bottom line would be.
  const buttons = await endOf(bar.getByRole('button').first())
  expect(height - KEYBOARD - buttons).toBeLessThan(10)
})
