/** Pictures of single moments, side by side: node still.mjs <film> <wide|tall> <out.png> <time> <time> … */
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const [film, shape, out, ...times] = process.argv.slice(2)
const [W, H] = shape === 'tall' ? [1080, 1920] : [1920, 1080]
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: W, height: H } })
page.on('console', (m) => ['error', 'log'].includes(m.type()) && console.log('!', m.text()))
page.on('pageerror', (e) => {
  console.log('!!', e.message)
  process.exit(1)
})
await page.goto(`http://localhost:${process.env.PORT ?? 5199}/?film=${film}&shape=${shape}`)
await page.waitForFunction(() => window.film, null, { timeout: 60000 })
const shots = []
for (const time of times) {
  await page.evaluate((t) => window.film.seek(t), Number(time))
  shots.push((await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64'))
}
const cols = shape === 'tall' ? 6 : 3
const w = shape === 'tall' ? 330 : 640
const sheet = await browser.newPage({ viewport: { width: cols * (w + 8) + 8, height: 600 } })
await sheet.setContent(
  `<body style="margin:8px;background:#888;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px;font:14px sans-serif">${shots.map((s, i) => `<div>${times[i]}<br><img width=${w} src="data:image/jpeg;base64,${s}"></div>`).join('')}`,
)
await sheet.waitForTimeout(200)
await sheet.screenshot({ path: out, fullPage: true })
await browser.close()
