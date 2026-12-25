import { test as base, expect, type Page } from '@playwright/test'

export { expect }

/** Pages of which a picture is being taken. Playwright adds a style of its own for that, which Safari's engine refuses. */
const posing = new WeakSet<Page>()
export async function picture(page: Page): Promise<Buffer> {
  posing.add(page)
  try {
    return await page.screenshot()
  } finally {
    posing.delete(page)
  }
}

/**
 * On every page, in every test: no errors, nothing that the security policy stops, and not one request to another server.
 */
export const test = base.extend<{ launched: string; wrong: string[] }>({
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page)
    // On GitHub, WebKit itself now and then fails to open a page. Only for its own message it gets a second try.
    page.goto = (...where) =>
      goto(...where).catch((error) => {
        if (!String(error).includes('WebKit encountered an internal error')) throw error
        return goto(...where)
      })
    await use(page)
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright reads the names from here
  launched: async ({}, use, info) => use(info.config.metadata.launched),
  wrong: [
    async ({ context }, use) => {
      const wrong: string[] = []
      context.on('weberror', (error) => wrong.push(String(error.error())))
      context.on('console', (message) => {
        const text = message.text()
        // The page for an address that isn't there, a connection that a test cuts, and WebGL on a computer without a chip.
        const isExpected =
          /status of 404|Failed to load|GL Driver|GPU stall/.test(text) ||
          (/^Refused to apply a stylesheet/.test(text) && posing.has(message.page() as Page))
        if (message.type() === 'error' && !isExpected) wrong.push(text)
      })
      await context.route(/^https?:\/\/(?!localhost)/, async (route) => {
        wrong.push(`Asked for ${route.request().url()}`)
        await route.abort()
      })
      await use(wrong)
      expect(wrong).toEqual([])
    },
    { auto: true },
  ],
})

/** Goes to a part of the page at once. `share` is how far into a tall one, from 0 to 1. */
export async function goTo(page: Page, id: string, share = 0) {
  await page.evaluate(
    ([id, share]) => {
      const box = document.getElementById(id)?.getBoundingClientRect() ?? new DOMRect()
      const way = Math.max(0, box.height - innerHeight)
      scrollTo({ top: scrollY + box.top + way * share, behavior: 'instant' })
    },
    [id, share] as const,
  )
}

/** All parts have started: the last one is the contact form's, just before the blocks. */
export async function open(page: Page, url = '/') {
  await page.goto(url)
  await expect(page.locator('#there')).not.toHaveText('There’s today.')
  await expect(page.locator('footer')).toHaveCSS('content-visibility', 'visible')
  await page.waitForFunction(() => document.querySelector('[data-device].on'))
}

/** The blocks are there, or this browser can't draw them. */
export const settled = (page: Page) =>
  page.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#sky')
    return document.documentElement.classList.contains('flat') || canvas?.width !== 300
  })
