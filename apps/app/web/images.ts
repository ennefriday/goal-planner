/**
 * Draws the icons and the opening screens of the web version. Run it after a change to public/icon.svg, or when Apple
 * makes an iPhone with a new screen: `node web/images.ts`. What it makes is in the repo, so a build needs no browser.
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { ICONS, START_SCREENS, THEMES } from './screens.ts'

const here = import.meta.dirname
const mark = readFileSync(join(here, '../public/icon.svg'), 'utf8')
const browser = await chromium.launch()

async function draw(file: string, size: { width: number; height: number }, look: string) {
  const page = await browser.newPage({ viewport: size })
  await page.setContent(
    `<style>body{margin:0;height:100vh;display:grid;place-items:center;${look}}</style>${mark}`,
  )
  await page.screenshot({ path: join(here, 'static', file) })
  await page.close()
}

for (const folder of ['icons', 'start']) {
  rmSync(join(here, 'static', folder), { recursive: true, force: true })
  mkdirSync(join(here, 'static', folder), { recursive: true })
}
// Filled to the edge, because phones cut the shape out themselves. The tiles stay inside what every shape keeps.
for (const size of ICONS) {
  const look = `background:#fff}svg{width:${size * 0.56}px;height:${size * 0.56}px`
  await draw(`icons/${size}.png`, { width: size, height: size }, look)
}
for (const { width, height, scale } of START_SCREENS) {
  for (const { theme, background } of THEMES) {
    // The two violets are lighter on a dark ground.
    const violets = theme === 'dark' ? '--mark-3:#8f7cc9;--mark-4:#6a57a3;' : ''
    const look = `${violets}background:${background}}svg{width:${88 * scale}px;height:${88 * scale}px`
    const size = { width: width * scale, height: height * scale }
    await draw(`start/${width}x${height}@${scale}-${theme}.png`, size, look)
  }
}
await browser.close()
