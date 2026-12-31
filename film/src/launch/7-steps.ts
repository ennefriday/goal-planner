import { el, type Film, fill, icon, leave, rise, scene, tile, words } from '../kit'
import { on } from './voice'

/** What to do now: the link, and three steps that are done as they are said. */
export function steps(film: Film) {
  const { tl, W, H, pick, cue } = film
  const START = on('Ready') - 0.2
  const END = on('One', 3) - 0.1
  const box = scene(film, START, END + 0.5)

  const huge = pick(430, 330)
  const ready = words(box, 'Ready?', huge, {
    ...{ y: (H - huge) / 2 - huge * 0.06, w: W, align: 'center', fontWeight: '800' },
    letterSpacing: '-0.06em',
  })
  rise(film, ready.all, on('Ready'), { duration: 0.6 })
  cue(on('Ready'), 'thud', { gain: 0.7 })
  leave(film, ready.all, on('Tap', 0) - 0.34)

  const head = pick(170, 150)
  const link = words(box, pick('Tap the link below.', 'Tap the|link below.'), head, {
    ...{ y: pick(96, 200), w: W, align: 'center', fontWeight: '800' },
    ...{ letterSpacing: '-0.055em', lineHeight: '1' },
  })
  rise(film, link.all, [on('Tap'), on('the', 2), on('link'), on('below')])
  const round = pick(230, 250)
  const arrow = el(box, '', {
    x: (W - round) / 2,
    y: pick(H - 560, H - 1010),
    w: round,
    h: round,
    r: round * 0.26,
    background: '#17161f',
    color: '#fff',
  })
  icon(arrow, 'arrow-down', round * 0.56, { x: round * 0.22, y: round * 0.22 })
  const LINK = on('link')
  tl.fromTo(
    arrow,
    { scale: 0, y: -160 },
    { scale: 1, y: 0, duration: 0.5, ease: 'pop' },
    LINK - 0.12,
  )
  tl.to(
    arrow,
    { y: 90, duration: 0.24, yoyo: true, repeat: 3, ease: 'sine.inOut' },
    on('below') - 0.02,
  )
  cue(LINK - 0.05, 'pop', { note: 64 })
  cue(on('below') + 0.2, 'tap', { gain: 0.8 })

  // The arrow becomes the first of three tiles.
  const GO = on('Install') - 0.32
  leave(film, link.all, GO)
  tl.to(arrow, { scale: 0, duration: 0.22, ease: 'power2.in' }, GO + 0.02)
  const w = pick(540, 860)
  const h = pick(600, 440)
  const g = pick(36, 32)
  const three = [
    ['health', 'download', 'Install Goalwren', on('Install'), on('Goalwren', 1) + 0.3],
    ['mental', 'user', 'Make an account', on('make'), on('account') + 0.15],
    ['financial', 'plus', 'Add one small habit', on('add', 1), on('habit', 1) + 0.12],
  ] as const
  const [ox, oy] = [
    pick((W - 3 * w - 2 * g) / 2, (W - w) / 2),
    pick((H - h) / 2, (H - 3 * h - 2 * g) / 2 - 40),
  ]
  for (const [i, [area, glyph, name, at, done]] of three.entries()) {
    const place = { x: ox + pick(i * (w + g), 0), y: oy + pick(0, i * (h + g)), w, h }
    const one = tile(box, area, place)
    for (const layer of one.box.children) {
      if (layer === one.solid) continue
      const pad = pick(48, 44)
      icon(layer, glyph, pick(130, 118), { x: pad, y: pad })
      words(layer, name, pick(82, 88), {
        ...{ x: pad, w: pick(w - pad * 2, 560), top: 'auto', bottom: `${pad}px` },
        ...{ lineHeight: '1.02', letterSpacing: '-0.045em', fontWeight: '800' },
      })
    }
    tl.fromTo(
      one.box,
      { y: pick(1000, 0), x: pick(0, i % 2 ? 1000 : -1000), rotate: pick(6, 0) },
      { y: 0, x: 0, rotate: 0, duration: 0.6 },
      GO + 0.1 + i * 0.09,
    )
    // It nods when it is named, and is full when it is done.
    tl.to(one.box, { y: pick(-26, 0), x: pick(0, 26), duration: 0.2, ease: 'power2.out' }, at)
    tl.to(one.box, { y: 0, x: 0, duration: 0.3 }, done)
    fill(film, one, done)
    // They fall into the year that grows below.
    tl.to(
      one.box,
      { y: H, rotate: [-8, 4, 9][i] ?? 0, duration: 0.46, ease: 'power2.in' },
      END - 0.26 + i * 0.05,
    )
  }
  cue(GO + 0.1, 'whoosh', { long: 0.7, gain: 0.6 })
}
