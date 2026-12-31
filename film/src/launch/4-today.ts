import {
  type Area,
  chance,
  clamp,
  el,
  type Film,
  leave,
  NOTE,
  phone,
  rise,
  scene,
  tap,
  words,
} from '../kit'
import { cut, photo, place, shot } from '../photo'
import { saying, standing } from './3-goal'
import { on } from './voice'

/** What is tapped, in the order of the photographs today-1 to today-7. */
const TICKS: [tile: string, area: Area][] = [
  ['tile:Wake up', 'personal'],
  ['tile:Drink water', 'health'],
  ['tile:Read 20 minutes', 'education'],
  ['tile:Pray', 'spiritual'],
  ['tile:Run', 'health'],
  ['tile:Call Mum', 'relationships'],
  ['tile:Write down what I spend', 'financial'],
]
const WALL: Area[] = [
  ...(['health', 'education', 'career', 'financial'] as const),
  ...(['relationships', 'mental', 'spiritual', 'personal'] as const),
]
/** A wall of colours where no two neighbours are alike. */
export function coloursFor(cols: number, rows: number): Area[][] {
  const wall: Area[][] = []
  for (let r = 0; r < rows; r++) {
    const row: Area[] = []
    for (let c = 0; c < cols; c++) {
      const near = [row[c - 1], wall[r - 1]?.[c], wall[r - 1]?.[c - 1], wall[r - 1]?.[c + 1]]
      const free = WALL.filter((area) => !near.includes(area))
      row.push(free[Math.floor(chance(r * 31 + c * 7 + 5) * free.length)] ?? 'health')
    }
    wall.push(row)
  }
  return wall
}

/** Open Today, tap, and the colour leaves the phone. */
export function today(film: Film) {
  const { tl, W, H, pick, cue } = film
  const START = on('Then')
  const END = on('It')
  const box = scene(film, START, END + 0.35)

  const big = pick(150, 124)
  const look = saying(film)
  const open = words(box, pick('Open|Today.', 'Open Today.'), big, look)
  rise(film, open.all, [on('open'), on('Today')])
  const tapWords = words(box, pick('Tap what|you’ve done.', 'Tap what|you’ve done.'), big, look)
  leave(film, open.all, on('tap') - 0.34)
  rise(film, tapWords.all, [on('tap'), on('what'), on("you've"), on('done')])

  const { box: body, glass, scale } = phone(box, standing(film))
  const page = el(glass, '', { inset: '0' })
  shot(page, 'today-0', { w: 390 * scale })
  // The phone was there already, on the habits. A tap on the tab brings Today.
  const before = shot(glass, 'habits-long', { w: 390 * scale })
  tl.to(before, { x: 60, opacity: 0, duration: 0.24 }, on('Today') - 0.06)
  cue(on('Today') - 0.08, 'tap')
  const step = pick(0.2, 0.2)
  const first = on('tap') + 0.12
  const times = TICKS.map((_, i) => first + i * step + (i > 3 ? 0.06 : 0))
  // Seen from closer, and further down with the last ones.
  tl.to(page, { y: pick(-96, 0) * scale, duration: 0.7, ease: 'glide' }, (times[3] ?? 0) + 0.02)
  for (const [i, [key, area]] of TICKS.entries()) {
    const after = `today-${i + 1}`
    const t = times[i] ?? 0
    const head = cut(page, after, [0, 0, 390, 112], { scale, r: 0 })
    tl.fromTo(head, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, t + 0.03)
    if (i < 2) {
      const routine = cut(page, after, 'tile:Morning', { scale })
      tl.fromTo(routine, { opacity: 0 }, { opacity: 1, duration: 0.18, ease: 'none' }, t + 0.03)
    }
    const done = cut(page, after, key, { scale })
    tl.fromTo(done, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, t)
    tl.fromTo(done, { scale: 0.93 }, { scale: 1, duration: 0.45, ease: 'pop' }, t)
    const [x, y, w, h] = place(after, key)
    tap(film, page, (x + w * 0.6) * scale, (y + h * 0.5) * scale, t, 84 * scale * 0.62)
    cue(t + 0.02, 'pop', { note: NOTE[area], pan: pick(0.35, 0) })
  }
  // The tab bar and the add button stay where they are.
  const { h } = photo('today-0')
  cut(glass, 'today-0', [0, 780, 390, h - 780], { scale, r: 0 })

  // The colour leaves the phone and becomes a wall. In its middle the words stay.
  const BURST = on('day', 4) - 0.06
  leave(film, tapWords.all, on('and', 1) - 0.26)
  const watch = words(box, pick('And watch|your day', 'And watch|your day'), big, look)
  rise(film, watch.all, [on('watch'), on('watch') + 0.12, on('your', 1), on('day', 4)])
  const u = pick(240, 270)
  const [cols, rows] = [Math.ceil(W / u) + 1, Math.ceil(H / u) + 1]
  const [ox, oy] = [(W - cols * u) / 2, (H - rows * u) / 2]
  const wall = el(box, '', { inset: '0' })
  const colours = coloursFor(cols, rows)
  const from = pick([1425, 560], [540, 1200]) as [number, number]
  const far = Math.hypot(W, H)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const area = colours[r]?.[c] ?? 'health'
      const [x, y] = [ox + c * u + 7, oy + r * u + 7]
      const one = el(wall, '', {
        x,
        y,
        w: u - 14,
        h: u - 14,
        r: u * 0.14,
        background: 'var(--area)',
      })
      one.dataset.area = area
      const [dx, dy] = [x + u / 2 - from[0], y + u / 2 - from[1]]
      const away = Math.hypot(dx, dy) / far
      const t = BURST + away * 1.05
      tl.fromTo(
        one,
        { x: -dx * 0.5, y: -dy * 0.5, scale: 0, rotate: (c + r) % 2 ? 24 : -24 },
        { x: 0, y: 0, scale: 1, rotate: 0, duration: 0.62, ease: 'pop' },
        t,
      )
      // Behind the words there is none.
      const [inX, inY] = [Math.abs(x + u / 2 - 7 - W / 2), Math.abs(y + u / 2 - 7 - H / 2)]
      if (inX < (u * pick(5, 3)) / 2 && inY < (u * pick(2, 3)) / 2)
        tl.to(one, { opacity: 0, duration: 0.1, ease: 'none' }, on('fill') + 0.5)
      if ((c + r) % 2 === 0 && r % 2 === 0)
        cue(t + 0.12, 'pop', {
          note: NOTE[area] + 12 * (c % 2),
          gain: 0.45,
          pan: clamp(x / W) * 1.4 - 0.7,
        })
    }
  cue(BURST - 0.05, 'whoosh', { long: 1.1, gain: 0.8 })
  tl.to(body, { scale: 1.05, duration: 1.2, ease: 'power1.in' }, BURST)
  tl.to([body, watch.box], { opacity: 0, duration: 0.3, ease: 'none' }, BURST + 0.32)

  // It takes the place of whole tiles.
  const [bw, bh] = [u * pick(5, 3) - 14, u * pick(2, 3) - 14]
  const card = el(box, '', {
    ...{ x: (W - bw) / 2, y: (H - bh) / 2, w: bw, h: bh, r: u * 0.16, background: 'var(--bg)' },
  })
  const WORDS = on('fill') + 0.12
  tl.fromTo(
    card,
    { scale: 0.2, opacity: 0 },
    { scale: 1, opacity: 1, duration: 0.5, ease: 'pop' },
    WORDS - 0.14,
  )
  const size = pick(200, 208)
  const full = words(card, pick('It fills|with colour.', 'It fills|with|colour.'), size, {
    ...{ y: (bh - size * pick(2, 3) * 0.98) / 2 - size * 0.04, w: bw, align: 'center' },
    ...{ fontWeight: '800', letterSpacing: '-0.055em', lineHeight: '0.98' },
  })
  rise(film, full.all, [WORDS, WORDS + 0.1, on('with', 1), on('colour')])
  cue(on('colour'), 'shine')
  // The whole wall breathes once and then turns into the next picture.
  tl.to(wall, { scale: 1.05, duration: END - WORDS, ease: 'none' }, WORDS + 0.4)
  tl.to(card, { scale: 1.05, duration: END - WORDS, ease: 'none' }, WORDS + 0.4)
}
