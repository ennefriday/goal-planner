import AxeBuilder from '@axe-core/playwright'
import { expect, goTo, open, settled, test } from './site'

const PAGES = ['/', '/privacy', '/404']

test('the switch wins over the device, is remembered, and never flashes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  // The colour behind the words, each time that the browser draws.
  await page.addInitScript(() => {
    const seen = new Set<string>()
    Object.assign(window, { seen })
    const look = () => {
      if (document.body) seen.add(getComputedStyle(document.body).backgroundColor)
      requestAnimationFrame(look)
    }
    look()
  })
  await open(page)
  const theme = page.getByRole('group', { name: 'Theme' })
  await expect(theme.getByRole('button', { name: 'Like your device' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await theme.getByRole('button', { name: 'Dark' }).click()
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(18, 17, 24)')
  await page.reload()
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toEqual(
    ['rgb(18, 17, 24)'],
  )
  await page.goto('/privacy')
  await expect(theme.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true')
  await theme.getByRole('button', { name: 'Like your device' }).click()
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(18, 17, 24)')
})

test('only the pictures of the chosen theme are fetched', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
  const pictures: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('.webp')) pictures.push(request.url())
  })
  await open(page)
  expect(pictures.length, 'fetched before anyone scrolled').toBeLessThanOrEqual(10)
  for (const id of ['day', 'look', 'desk', 'get']) {
    await goTo(page, id)
    await page.waitForTimeout(300)
  }
  expect(pictures.length).toBeGreaterThan(8)
  expect(pictures.filter((url) => url.includes('-light-'))).toEqual([])
})

for (const width of [320, 360, 390, 768, 900, 1280, 1920])
  test(`no sideways scroll at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const url of PAGES) {
      await page.goto(url)
      await page.waitForTimeout(300)
      const wide = await page.evaluate(() => {
        scrollTo(400, 0)
        return [scrollX, document.documentElement.scrollWidth - innerWidth]
      })
      expect(wide, url).toEqual([0, 0])
    }
  })

test('with letters twice as large nothing is cut off or covered', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      document.documentElement.style.fontSize = '32px'
    }),
  )
  for (const url of PAGES) {
    await page.goto(url)
    await page.waitForTimeout(500)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      url,
    ).toBeLessThanOrEqual(0)
    // Every word stands inside the screen, and not right at its edge, except in the row that slides.
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2, h3, p, a, button, dt, dd, summary')]
        .filter((element) => !element.closest('#rail, .words:not(.on), #entry, #clock'))
        .filter((element) => element.textContent?.trim() && element.checkVisibility())
        .filter((element) => {
          const { left, right, width } = element.getBoundingClientRect()
          const { paddingLeft, paddingRight } = getComputedStyle(element)
          const isWide = right - Number.parseFloat(paddingRight) > innerWidth - 8
          return width > 1 && (left + Number.parseFloat(paddingLeft) < 8 || isWide)
        })
        .map((element) => element.textContent?.trim().slice(0, 40)),
    )
    expect(outside, url).toEqual([])
  }
})

test('on a low screen, or with large letters, nothing lies over anything else', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await open(page)
  await expect(page.locator('html')).toHaveClass(/large/)
  await expect(page.locator('#say li')).toHaveCount(6)
  for (const words of await page.locator('#say li').all())
    await expect(words).toHaveCSS('opacity', '1')
  await expect(page.locator('.still-one')).toBeVisible()
  // Turned upright, the scenes hold still again and the blocks come.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('html')).not.toHaveClass(/large/)
  await settled(page)
  const isFlat = await page.evaluate(() => document.documentElement.classList.contains('flat'))
  if (!isFlat) await expect(page.locator('.still-one')).toBeHidden()
})

test('a small phone shows the promise and both buttons at once', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await page.setViewportSize({ width: 320, height: 640 })
  await open(page)
  const get = page.locator('.acts').getByRole('link', { name: 'Get the app' })
  await expect(get).toBeInViewport({ ratio: 1 })
})

test('nothing jumps, from loading to the last line', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari doesn’t measure it')
  await page.addInitScript(() => {
    const total = Object.assign(window, { jumped: 0 })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        total.jumped += (entry as never as { value: number }).value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await open(page)
  await settled(page)
  const height = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y < height; y += 700) {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y)
    await page.waitForTimeout(50)
  }
  expect(await page.evaluate(() => (window as unknown as { jumped: number }).jumped)).toBeLessThan(
    0.01,
  )
})

test('the scripts are small', async ({ page }) => {
  let bytes = 0
  page.on('requestfinished', async (request) => {
    if (request.url().endsWith('.js')) bytes += (await request.sizes()).responseBodySize
  })
  await open(page)
  await settled(page)
  await page.waitForTimeout(300)
  expect(bytes).toBeGreaterThan(5_000)
  expect(bytes).toBeLessThan(40_000)
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`axe finds nothing, ${colorScheme}`, async ({ page, launched }) => {
    test.slow()
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    for (const url of [...PAGES, `${launched}/`]) {
      await page.goto(url)
      await page.waitForTimeout(600)
      const check = async () => {
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([])
      }
      await check()
      if (!url.endsWith('/')) continue
      // The words that take turns, each while it is shown.
      for (const [id, share] of [
        ['one', 0.95],
        ['day', 0.4],
        ['year', 0.95],
        ['get', 0],
      ] as const) {
        await goTo(page, id, share)
        await page.waitForTimeout(300)
        await check()
      }
    }
  })
