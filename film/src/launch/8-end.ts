import { type Look, makeBlocks, mixLook } from '../blocks'
import { between, clamp, el, type Film, icon, leave, rise, scene, words } from '../kit'
import { on } from './voice'

const LOGO = ['#f4614e', '#ff9d8f', '#6a57a3', '#3d2587']

/** From up close to above the year, and then only the name and the way to it. */
export async function end(film: Film, duration: number) {
  const { W, H, pick, cue } = film
  const START = on('One', 3) - 0.12
  const box = scene(film, START, duration + 1)
  const canvas = el(box, '', { inset: '0' }, 'canvas') as HTMLCanvasElement
  Object.assign(canvas, { width: W, height: H })
  const blocks = await makeBlocks(canvas, film.tall)
  const low: Look = {
    ...{ target: [pick(-3, 1), 1, 2], yaw: -0.75, pitch: 0.22, dist: pick(21, 30) },
    shift: [0, pick(-0.5, -0.4)],
  }
  const above: Look = {
    ...{ target: [0, 0, 0], yaw: 0, pitch: Math.PI / 2, dist: pick(61, 104) },
    shift: [0, pick(-0.27, -0.24)],
  }
  const OUT = on('today', 1) + 1.15
  film.onFrame.push((time) => {
    if (time < START || time > OUT + 1.6) return
    const t = between(time, START - 0.2, on('today', 1) + 0.35)
    blocks.draw({
      ...{ look: mixLook(low, above, t), land: 1, week: 0, lit: 0, today: 0, area: 'health' },
      flat: between(t, 0.4, 0.95),
      // The last ones fill in on the way up.
      done: (_, roll) => clamp((time - START + 0.5 - roll * 1.6) / 0.35),
      // They grow at the start and shrink at the end.
      gone: Math.max(1 - between(time, START, START + 0.7), between(time, OUT - 0.1, OUT + 0.75)),
    })
  })
  cue(START, 'sweep', { long: 2.4, gain: 0.7 })
  cue(OUT, 'whoosh', { long: 1, gain: 0.7 })

  const size = pick(194, 196)
  const line = words(box, pick('One day starts today.', 'One day|starts today.'), size, {
    ...{ y: pick(92, 210), w: W, align: 'center', fontWeight: '800' },
    ...{ letterSpacing: '-0.055em', lineHeight: '0.98' },
  })
  if (film.tall) line.box.style.fontSize = `${176}px`
  rise(film, line.all, [on('One', 3), on('day', 5), on('starts', 1), on('today', 1)])
  leave(film, line.all, OUT + 0.05)

  // The end stays long enough to be read twice.
  outro(film, box, OUT + 0.42)
}

/** The logo, the name and the way to it. Both films end with it. */
export function outro(film: Film, box: HTMLElement, LAND: number) {
  const { tl, W, H, pick, cue } = film
  const side = pick(118, 150)
  const gap = side * 0.2
  const markSize = side * 2 + gap
  const nameSize = pick(200, 196)
  const title = words(box, 'Goalwren', nameSize, { fontWeight: '800', letterSpacing: '-0.055em' })
  const full = title.box.offsetWidth
  const markX = pick((W - markSize - 52 - full) / 2, (W - markSize) / 2)
  const markY = pick(290, 520)
  title.box.style.left = `${pick(markX + markSize + 52, (W - full) / 2)}px`
  title.box.style.top = `${pick(markY + markSize / 2 - nameSize * 0.53, markY + markSize + 54)}px`
  for (const [i, colour] of LOGO.entries()) {
    const [x, y] = [markX + (i % 2) * (side + gap), markY + Math.floor(i / 2) * (side + gap)]
    const part = el(box, '', { x, y, w: side, h: side, r: side * 0.276, background: colour })
    tl.fromTo(
      part,
      { y: -H * 0.7, rotate: i % 2 ? 40 : -40 },
      { y: 0, rotate: 0, duration: 0.62, ease: 'pop' },
      LAND + i * 0.07,
    )
    cue(LAND + 0.24 + i * 0.07, 'pop', { note: [60, 64, 67, 72][i] ?? 60 })
  }
  rise(film, title.all, LAND + 0.42, { duration: 0.8 })
  cue(LAND + 0.55, 'shine')

  const button = el(box, '', {
    ...{ h: pick(132, 150), y: pick(700, 1180), r: pick(40, 46) },
    ...{ background: '#17161f', color: '#fff' },
  })
  const label = words(button, 'Link below', pick(66, 76), { x: pick(62, 70), y: pick(30, 34) })
  const inner = label.box.offsetWidth
  const bw = inner + pick(62, 70) * 2 + pick(90, 100)
  Object.assign(button.style, { width: `${bw}px`, left: `${(W - bw) / 2}px` })
  const arrow = icon(button, 'arrow-down', pick(68, 78), {
    x: inner + pick(84, 94),
    y: pick(32, 36),
  })
  tl.fromTo(button, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, LAND + 0.85)
  tl.fromTo(
    arrow,
    { y: -8 },
    { y: 12, duration: 0.36, yoyo: true, repeat: 9, ease: 'sine.inOut' },
    LAND + 1.1,
  )
  cue(LAND + 0.88, 'pop', { note: 76, gain: 0.8 })
  const where = words(
    box,
    pick('Android · Windows · iPhone, on the web', 'Android · Windows|iPhone, on the web'),
    pick(50, 58),
    {
      ...{ y: pick(884, 1400), w: W, align: 'center', color: 'var(--muted)' },
      ...{ letterSpacing: '-0.02em', lineHeight: '1.25' },
    },
  )
  rise(film, where.all, LAND + 1.05, { each: 0.03 })
}
