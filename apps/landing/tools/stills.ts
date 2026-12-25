/**
 * Photographs the blocks of the page as it was built, for a browser without WebGL 2 and for the picture that is shown when
 * someone shares the address. Takes about a minute:
 *   pnpm --filter @goalwren/landing stills
 */
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { chromium, type Page } from '@playwright/test'
import sharp from 'sharp'

const root = join(import.meta.dirname, '..')
const images = join(root, 'src/images')
const PORT = process.env.STILLS_PORT ?? '4813'
const SHAPES = { wide: { width: 1440, height: 900 }, tall: { width: 390, height: 844 } }

const server = spawn('node', ['e2e/server.ts', 'dist', PORT], { cwd: root, stdio: 'inherit' })
const browser = await chromium.launch()

/** The page at the top or at the end of the year, once nothing moves any more. */
async function open(scene: 'one' | 'year', size: { width: number; height: number }, dark: boolean) {
  const page = await browser.newPage({
    viewport: size,
    deviceScaleFactor: 2,
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: 'reduce',
    bypassCSP: true,
  })
  await page.goto(`http://localhost:${PORT}/`)
  await page.waitForFunction(() => document.querySelector('canvas')?.width !== 300)
  await page.evaluate((id) => {
    const { top, height } = document.getElementById(id)?.getBoundingClientRect() ?? new DOMRect()
    if (id === 'year') scrollTo(0, scrollY + top + height - innerHeight)
  }, scene)
  await page.waitForTimeout(3000)
  return page
}

/** Only the blocks and their shadows, on nothing. */
async function blocks(page: Page): Promise<Buffer> {
  await page.addStyleTag({
    content:
      'body{background:none!important}body>:not(#sky){visibility:hidden!important}.words *{visibility:hidden!important}',
  })
  return page.screenshot({ omitBackground: true })
}

/** The filled year under the headline, with the logo from its one source. */
async function share(year: Buffer) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true })
  await page.goto(`http://localhost:${PORT}/404`)
  await page.evaluate((picture) => {
    const logo = document.querySelector('.logo')?.outerHTML
    document.body.innerHTML = `<div style="position:fixed;inset:0;overflow:hidden;padding:44px 56px;background:var(--bg)">
      <div style="display:flex;justify-content:space-between;align-items:center;zoom:1.35">${logo}
        <style>.logo{order:2;margin:0!important;padding:0!important}</style>
        <b style="font-size:84px;letter-spacing:-.055em;line-height:1">One day I’ll…</b></div>
      <img src="data:image/png;base64,${picture}" style="width:100%;margin-top:34px"></div>`
  }, year.toString('base64'))
  await page.waitForTimeout(500)
  await sharp(await page.screenshot())
    .jpeg({ quality: 86 })
    .toFile(join(images, 'share.jpg'))
  await page.close()
}

try {
  for (const dark of [false, true])
    for (const [shape, size] of Object.entries(SHAPES))
      for (const scene of ['one', 'year'] as const) {
        const page = await open(scene, size, dark)
        const picture = sharp(await blocks(page))
        // Cut out, except where it keeps its place beside the words.
        const beside = scene === 'one' && shape === 'wide'
        const still = beside ? picture : sharp(await picture.trim({ threshold: 1 }).toBuffer())
        const width = shape === 'tall' ? 640 : beside ? 1600 : 1240
        await still
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 74, alphaQuality: 80, effort: 6 })
          .toFile(join(images, `still-${scene}-${shape}-${dark ? 'dark' : 'light'}.webp`))
        if (scene === 'year' && shape === 'wide' && !dark) await share(await still.png().toBuffer())
        await page.close()
      }
} finally {
  await browser.close()
  server.kill()
}
