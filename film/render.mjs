/**
 * Films every frame: node render.mjs <film> <wide|tall> <out folder> [--fps 60] [--from s] [--to s] [--quick]
 * Each frame is made of several moments, one after the other, so that what moves is blurred as in a real camera.
 * --quick films in half the size and without the blur.
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const { chromium } = createRequire(import.meta.url)('playwright')
const args = process.argv.slice(2)
const option = (name, or) => {
  const at = args.indexOf(`--${name}`)
  return at < 0 ? or : args[at + 1]
}
const [name, shape, out] = args
const quick = args.includes('--quick')
const FPS = Number(option('fps', quick ? 30 : 60))
const MOMENTS = quick ? 1 : Number(option('moments', 2))
/** How much of the time between two frames the shutter is open. */
const SHUTTER = 0.55
const WORKERS = Number(option('workers', 4))
const [W, H] = shape === 'tall' ? [1080, 1920] : [1920, 1080]
const port = option('port', 5199)
mkdirSync(out, { recursive: true })

/** Each camera has a browser of its own, because a browser draws everything in one place. */
async function open() {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  const page = await browser.newPage({ viewport: { width: W, height: H } })
  page.on('pageerror', (error) => {
    console.error(error)
    process.exit(1)
  })
  await page.goto(`http://localhost:${port}/?film=${name}&shape=${shape}`)
  await page.waitForFunction(() => window.film, null, { timeout: 90_000 })
  const camera = await page.context().newCDPSession(page)
  return { browser, page, camera }
}
const first = await open()
const { duration, cues } = await first.page.evaluate(() => ({
  duration: window.film.duration,
  cues: window.film.cues,
}))
writeFileSync(join(out, `${name}-${shape}.cues.json`), JSON.stringify(cues))
const from = Number(option('from', 0))
const to = Math.min(duration, Number(option('to', duration)))
const frames = Math.round((to - from) * FPS)
const base = join(out, `${name}-${shape}${args.includes('--from') ? `-${from}` : ''}`)

let made = 0
const began = Date.now()
const report = setInterval(() => console.log(`${made} of ${frames}`), 20_000)
/** Pieces of two seconds, for whichever camera is free. They are joined without losing anything. */
const PIECE = FPS * 2
const pieces = Array.from({ length: Math.ceil(frames / PIECE) }, (_, i) => ({
  ...{ a: i * PIECE, b: Math.min(frames, (i + 1) * PIECE) },
  file: `${base}.part${String(i).padStart(3, '0')}.mp4`,
}))
const waiting = [...pieces]
/** How far each camera has come. */
const seen = new Map()
async function film({ page, camera }, { a, b, file }) {
  // The moments are blended in full colour. Blended after the conversion, white would turn a little green.
  const exact = 'flags=accurate_rnd+full_chroma_int'
  const filters = [
    `scale=${quick ? `${W / 2}:-2:` : ''}in_range=full:in_color_matrix=bt601:${exact}`,
    'format=gbrp',
    ...(MOMENTS > 1
      ? [`tmix=frames=${MOMENTS}`, `select='not(mod(n+1\\,${MOMENTS}))'`, `setpts=N/${FPS}/TB`]
      : []),
    `scale=out_range=tv:out_color_matrix=bt709:${exact}`,
    'format=yuv420p',
  ].join(',')
  const encoder = spawn(
    'ffmpeg',
    [
      ...[
        '-v',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-c:v',
        'mjpeg',
        '-framerate',
        String(FPS * MOMENTS),
        '-i',
        '-',
      ],
      ...['-vf', filters, '-r', String(FPS)],
      ...['-c:v', 'libx264', '-preset', quick ? 'veryfast' : 'fast', '-crf', quick ? '24' : '15'],
      ...[
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_range',
        'tv',
        file,
      ],
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  // Another camera filmed what lies between. Run through it quickly: what was drawn there has to end there, too.
  await page.evaluate(
    ([start, stop]) => {
      for (let time = start; time < stop; time += 0.1) window.film.seek(time)
    },
    [seen.get(page) ?? 0, from + a / FPS],
  )
  seen.set(page, from + b / FPS)
  for (let frame = a; frame < b; frame++) {
    for (let moment = 0; moment < MOMENTS; moment++) {
      const time = from + (frame + (moment / MOMENTS) * SHUTTER) / FPS
      await page.evaluate((t) => window.film.seek(t), time)
      const { data } = await camera.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: quick ? 85 : 96,
        optimizeForSpeed: true,
      })
      if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain')
    }
    made++
  }
  encoder.stdin.end()
  const [code] = await once(encoder, 'close')
  if (code) throw new Error(`ffmpeg ended with ${code}`)
}
await Promise.all(
  Array.from({ length: WORKERS }, async (_, worker) => {
    const camera = worker === 0 ? first : await open()
    for (let piece = waiting.shift(); piece; piece = waiting.shift()) await film(camera, piece)
    await camera.browser.close()
  }),
)
clearInterval(report)
const list = `${base}.txt`
writeFileSync(list, pieces.map(({ file }) => `file '${file}'`).join('\n'))
const join_ = spawn(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    list,
    '-c',
    'copy',
    `${base}.silent.mp4`,
  ],
  { stdio: 'inherit' },
)
await once(join_, 'close')
console.log(`${frames} frames in ${Math.round((Date.now() - began) / 1000)} s: ${base}.silent.mp4`)
for (const { file } of pieces) rmSync(file, { force: true })
