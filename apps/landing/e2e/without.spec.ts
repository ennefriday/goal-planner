import type { Page } from '@playwright/test'
import sharp from 'sharp'
import { expect, goTo, open, picture, settled, test } from './site'

/** The share of what is on the screen that has a strong colour. */
async function colourful(page: Page): Promise<number> {
  const { data, info } = await sharp(await picture(page))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let count = 0
  for (let i = 0; i < data.length; i += info.channels) {
    const colour = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0]
    if (Math.max(...colour) - Math.min(...colour) > 90) count++
  }
  return count / (info.width * info.height)
}

/** Counts the frames that WebGL draws. */
const countFrames = (page: Page) =>
  page.addInitScript(() => {
    const counter = window as unknown as { frames: number }
    counter.frames = 0
    const draw = WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays = function (...how) {
      counter.frames++
      return draw.apply(this, how)
    }
  })
const frames = (page: Page) => page.evaluate(() => (window as unknown as { frames: number }).frames)

test('the blocks are drawn at the top and in the year, and only while something changes', async ({
  page,
}) => {
  test.slow()
  await countFrames(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await settled(page)
  test.skip(await page.evaluate(() => document.documentElement.classList.contains('flat')))
  await expect.poll(() => colourful(page)).toBeGreaterThan(0.08)
  // Nothing moves, so nothing is drawn.
  await expect
    .poll(async () => {
      const before = await frames(page)
      await page.waitForTimeout(400)
      return (await frames(page)) - before
    })
    .toBe(0)
  await goTo(page, 'miss')
  await page.waitForTimeout(300)
  const away = await frames(page)
  await page.evaluate(() => scrollBy({ top: 300, behavior: 'instant' }))
  await page.waitForTimeout(300)
  expect(await frames(page)).toBe(away)
  await goTo(page, 'year', 1)
  await expect.poll(() => colourful(page), { timeout: 15_000 }).toBeGreaterThan(0.2)
  await expect(page.getByRole('heading', { name: 'Step back. It’s a year.' })).toBeVisible()
})

test('without WebGL there are still pictures of the blocks, and all the words', async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await open(page)
  await expect(page.locator('html')).toHaveClass(/flat/)
  await expect(page.getByRole('button', { name: 'Fill the year' })).toBeHidden()
  await expect.poll(() => colourful(page)).toBeGreaterThan(0.08)
  await expect(page.getByRole('heading', { name: /There’s no One Day/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Up close, one day' })).toBeVisible()
  // LOOK: only to see what Safari's engine draws. Goes again.
  for (const id of ['far']) {
    await goTo(page, id)
    await page.waitForTimeout(1500)
    const small = await sharp(await picture(page))
      .resize(360)
      .jpeg({ quality: 45 })
      .toBuffer()
    console.log(`LOOK ${small.toString('base64')} KOOL`)
    console.log(
      `FACTS ${await page.evaluate(() => {
        const of = (e: Element | null) => {
          const { top, height, width } = e?.getBoundingClientRect() ?? new DOMRect()
          return [Math.round(top), Math.round(width), Math.round(height)]
        }
        const img = document.querySelector<HTMLImageElement>('.still-year img')
        return JSON.stringify({
          scrollY,
          all: document.documentElement.scrollHeight,
          year: of(document.getElementById('year')),
          far: of(document.getElementById('far')),
          img: of(img),
          src: img?.currentSrc,
          done: img?.complete,
          natural: img?.naturalWidth,
          classes: document.documentElement.className,
        })
      })}`,
    )
  }
  // Safari doesn't hold its place while something above is still laid out, so it goes there each time.
  await expect
    .poll(async () => {
      await goTo(page, 'far')
      return colourful(page)
    })
    .toBeGreaterThan(0.2)
})

test('when the connection goes before the blocks came, the page goes on without them', async ({
  page,
}) => {
  await page.route('**/blocks.*.js', (route) => route.abort())
  await open(page)
  await expect(page.locator('html')).toHaveClass(/flat/)
  await expect(page.locator('.still-one')).toHaveCount(1)
})

test('with less movement each scene is there at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  await goTo(page, 'day', 0.25)
  await expect(page.locator('#say li.on')).toHaveCSS('opacity', '1')
  await goTo(page, 'get')
  const moving = () => document.getAnimations().filter((one) => one.playState === 'running').length
  await expect.poll(() => page.evaluate(moving)).toBe(0)
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto')
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('all the words are there, and no button that does nothing', async ({ page }) => {
    await page.goto('/')
    for (const words of [
      'There’s today.',
      'It starts pale.',
      'By evening it’s full of colour.',
      'What happens if I delete a goal?',
      'Nearly',
      'Step back. It’s a year.',
      'Download the installer from this page',
      'Tap Share, then Add to Home Screen',
    ])
      await expect(page.getByText(words).first()).toBeVisible()
    const named = await page.getByRole('button').filter({ visible: true }).all()
    // The thirty days stay, as a picture of a streak.
    expect(named).toHaveLength(30)
    expect(await colourful(page)).toBeGreaterThan(0.08)
  })

  test('the theme of the device is followed', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/privacy')
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(18, 17, 24)')
  })
})
