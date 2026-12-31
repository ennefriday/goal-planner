import { type Area, el, type Film, icon, NOTE, rise, tap, words } from '../kit'
import { cut, place } from '../photo'
import {
  badge,
  caption,
  chapter,
  count,
  float,
  fly,
  ground,
  head,
  INTRO,
  note,
  phoneOn,
  pop,
  say,
} from './kit'

export const duration = 57.8

/** What it is for, how it is measured, and the page of one goal from top to bottom. */
export function build(film: Film) {
  const { tl, cue, W, H } = film
  const box = chapter(film, 7, duration, [780, 772])
  float(film, box)

  // The question, and the only thing that has to be answered.
  let t = INTRO + 0.1
  head(film, 0, INTRO)
  badge(film, 0, INTRO + 0.8)
  ground(film, box, 'career', INTRO - 0.4, 'up', 0.1)
  say(film, box, 'What do you|want to|achieve?', t, {
    x: 116,
    y: 176,
    size: 262,
    color: '#fff',
    until: t + 2.6,
  })
  t += 2.15
  ground(film, box, '#dbe3f7', t + 0.1, 'up')
  const phone = phoneOn(film, box, { x: 640, y: 150, w: 640, at: t })
  phone.show('goal-new-empty', 0)
  phone.near([24, 372, 342, 80], t + 0.75, { zoom: 2.3, to: [960, 430], long: 0.8 })
  t += 1.35
  // The line is empty, and a name is typed.
  const { scale } = phone
  el(phone.glass, '', {
    ...{ x: 86 * scale, y: 402 * scale, w: 160 * scale, h: 38 * scale, background: 'var(--bg)' },
  })
  const typed = cut(phone.glass, 'goal-new-open-b', [77, 266, 288, 50], {
    ...{ x: 77 * scale, y: 396 * scale, scale, r: 12 },
  })
  typed.style.clipPath = 'inset(0px 100% 0px 0px)'
  const letters = 13
  for (let i = 0; i <= letters; i++) {
    const right = 288 - 14 - (i * 103) / letters
    tl.set(typed, { clipPath: `inset(0px ${right * scale}px 0px 0px)` }, t + i * 0.085)
    if (i % 2) cue(t + i * 0.085, 'type', { gain: 0.5 })
  }
  t = caption(film, box, 'Only a name is needed.', t + 0.3, { size: 112, until: t + 2.6 })

  // What else it can have.
  const left = { x: 120, y: 400, size: 140 }
  phone.show('goal-new-open-a', t - 0.15)
  phone.near([24, 195, 342, 200], t - 0.15, { zoom: 1.75, to: [1400, 540] })
  let s = say(film, box, 'Say why|it matters.', t + 0.2, { ...left, until: t + 2.4 })
  phone.near([24, 400, 342, 420], s - 0.35, { zoom: 1.5, to: [1424, 560] })
  t = say(film, box, 'The part|of life it’s in.', s, { ...left, until: s + 2.5 })
  phone.show('goal-new-open-b', t - 0.3)
  phone.near([24, 500, 342, 150], t - 0.35, { zoom: 1.75, to: [1400, 540] })
  s = say(film, box, 'A start and|a deadline.', t, { ...left, until: t + 2.1 })

  // Three ways to measure it: each takes a third of the picture.
  phone.near([24, 670, 342, 130], s - 0.4, { zoom: 1.75, to: [1400, 540], long: 0.8 })
  t = say(film, box, 'Measure it|in one of|three ways.', s, { ...left, y: 320, until: s + 2.2 })
  const ways = [
    ['health', 'Its steps', 53, '2 of 5 parts done', 62],
    ['financial', 'A number', 35, '175,000 of 500,000', 67],
    ['education', 'By hand', 100, 'Set by hand', 74],
  ] as const
  const thirds: HTMLElement[] = []
  for (const [i, [area, name, part, text, tone]] of ways.entries()) {
    const at = t - 0.1 + i * 0.75
    const third = el(box, 'tile', { x: i * 640 - 20, y: -40, w: 680, h: H + 80 })
    third.dataset.area = area
    tl.fromTo(third, { yPercent: i % 2 ? -101 : 101 }, { yPercent: 0, duration: 0.55 }, at)
    cue(at, 'whoosh', { long: 0.45, gain: 0.4, pan: i * 0.5 - 0.5 })
    const said = words(third, name, 124, { x: 80, y: 170, ...BOLD })
    rise(film, said.all, at + 0.3)
    const number = words(third, `${part}%`, 244, { x: 70, y: 440, ...BOLD })
    rise(film, number.all, at + 0.35)
    const [shown] = number.all
    if (shown) count(film, shown, 0, part, at + 0.5, 0.8, (n) => `${Math.round(n)}%`)
    const bar = { x: 80, y: 770, w: 510, h: 56, r: 28, overflow: 'hidden' }
    const rail = el(third, '', { ...bar, background: '#fff' })
    const full = el(rail, '', { inset: '0', borderRadius: '28px', background: 'var(--area)' })
    tl.fromTo(full, { xPercent: -100 }, { xPercent: part - 100, duration: 0.8 }, at + 0.5)
    const line = words(third, text, 54, { x: 82, y: 866, letterSpacing: '-0.035em' })
    rise(film, line.all, at + 0.6)
    cue(at + 0.5, 'pop', { note: tone, pan: i * 0.5 - 0.5 })
    thirds.push(third)
  }

  // All goals on the blue of the chapter, large, and then in their place on the phone.
  t += 3.9
  const blue = ground(film, box, 'career', t, 'up')
  box.insertBefore(blue, phone.box)
  tl.to(thirds, { y: -1300, duration: 0.6, ease: 'swoop' }, t)
  const all = ['Run 10 km', 'Pass my exam', 'Save for a house', 'Call home more often']
  all.push('Grow my own vegetables')
  const HOME = t + 2
  phone.show('goals-cards-long', t - 0.3)
  const screen: [number, number, number, number] = [0, 0, 390, 844]
  phone.near(screen, t - 0.1, { zoom: 1, to: [960, 2600], long: 0.1 })
  phone.near(screen, HOME - 0.85, { zoom: 1, to: [960, 822], long: 0.85 })
  for (const [i, goal] of all.entries()) {
    const key = `card:${goal}`
    const [c, r] = [i % 3, Math.floor(i / 3)]
    const w = 516
    const x = (W - 3 * w - 60) / 2 + c * (w + 30) + (r ? 273 : 0)
    const y = 22 + r * 530
    const at = t + 0.2 + i * 0.08
    const move = { from: [x, y + 1100, w], to: [x, y, w], at, long: 0.6 }
    // A hair smaller than the card, or the white of the page would show at its edge.
    const [kx, ky, kw, kh] = place('goals-cards-long', key)
    const inner: [number, number, number, number] = [kx + 0.7, ky + 0.7, kw - 1.4, kh - 1.4]
    const piece = fly(film, box, 'goals-cards-long', inner, move, {
      ...{ ease: 'out', turn: 8, quiet: true },
    })
    piece.style.zIndex = '2'
    cue(at + 0.15, 'pop', { note: [69, 74, 67, 72, 79][i] ?? 69, gain: 0.8 })
    const [px, py, pw] = phone.seen(key, HOME)
    const back = { x: px - x, y: py - y, scale: pw / w }
    tl.to(piece, { ...back, duration: 0.7, ease: 'glide' }, HOME - 0.75 + i * 0.03)
    tl.to(piece, { opacity: 0, duration: 0.05, ease: 'none' }, HOME + 0.15)
  }
  t = HOME + 0.2
  phone.near([0, 0, 390, 700], t, { zoom: 1.05, to: [520, 560] })
  const right = { x: 1010, y: 330, size: 190, color: '#fff' }
  s = say(film, box, 'Cards,|or a list.', t + 0.2, { ...right, until: t + 2.7 })
  phone.tap([345, 178, 32, 32], t + 1.1)
  phone.show('goals-list', t + 1.25)
  t = say(film, box, 'Search,|filter,|sort.', s, { ...right, y: 230, until: s + 2.5 })
  phone.tap([302, 178, 32, 32], s + 0.4)
  phone.show('goals-filter', s + 0.55, 'up')
  phone.near([24, 380, 342, 340], s + 1, { zoom: 1.35, to: [520, 560] })

  // One card becomes its page, and the camera goes down it.
  phone.show('goals-cards-long', t - 0.2)
  phone.near('card:Run 10 km', t - 0.2, { zoom: 2.1, to: [960, 540], long: 0.7 })
  phone.tap('card:Run 10 km', t + 0.55)
  phone.show('goal-page-long', t + 0.75, 'push')
  const [cardX, cardY, cardW, cardH] = phone.seen('card:Run 10 km', t + 0.7)
  const coral = ground(film, box, '#fde6e3', t + 0.72, [cardX, cardY, cardW, cardH])
  box.insertBefore(coral, phone.box)
  s = t + 0.95
  phone.near([0, 0, 390, 720], s, { zoom: 1.12, to: [900, 580] })
  const stops = [
    ['How far you are', 0, [16, 230, 358, 160], 'right'],
    ['What’s next', 380, [16, 430, 358, 230], 'left'],
    ['Its steps', 690, 'row:Run 8 km', 'right'],
    ['Its habits', 1260, [16, 1540, 358, 40], 'left'],
  ] as const
  s += 0.7
  for (const [i, [text, y, spot, side]] of stops.entries()) {
    if (i) phone.scroll(y, s - 0.4, 0.75)
    const at = s + (i ? 0.2 : 0)
    const [, py, , h] = phone.seen(typeof spot === 'string' ? spot : [...spot], at + 0.3)
    const x = side === 'left' ? 536 : 1264
    const row = text === 'Its steps' ? 300 : py + h / 2
    note(film, box, text, [x, row], at, at + 1.75, { side, long: 60, size: 68 })
    s = at + 1.45
  }

  // The line of days leaves the page and fills the picture. The page goes on below it.
  t = s
  phone.scroll(1530, t, 0.6)
  t += 0.6
  const [, top] = place('goal-timeline', 'section:Over time')
  const w = 1500
  const paper = ground(film, box, '#fff', t + 0.05, 'up', 0.7)
  box.insertBefore(paper, phone.box)
  const page = fly(
    film,
    box,
    'goal-timeline',
    [16, top, 372, 620],
    { from: [...phone.seen([16, 1614, 372, 218], t)], to: [220, 124, w], at: t, long: 0.75 },
    { r: 0 },
  )
  phone.near([0, 0, 390, 700], t, { zoom: 1.1, to: [900, 3400], long: 0.7 })
  const u = w / 372
  const lid = el(page, '', {
    ...{ x: 0, y: (168 - top) * u, w: w + 4, h: (277 - 168) * u, background: 'var(--bg)' },
    transformOrigin: '100% 50%',
  })
  tl.fromTo(lid, { scaleX: 0 }, { scaleX: 1, duration: 0.01 }, t + 0.1)
  tl.to(lid, { scaleX: 0, duration: 1.6, ease: 'power1.inOut' }, t + 0.4)
  cue(t + 0.4, 'rise', { long: 1.5, gain: 0.6 })
  t += 2.2
  tl.to(page, { y: -(336 - top) * u, duration: 0.9, ease: 'glide' }, t)
  tl.to(page, { y: -(410 - top) * u, duration: 1.7, ease: 'sine.inOut' }, t + 0.9)
  cue(t, 'sweep', { long: 0.8, gain: 0.4 })

  // Ten colours, and one of them takes the picture.
  t += 2.6
  const COLOURS: Area[] = ['health', 'education', 'career', 'business', 'financial']
  COLOURS.push('relationships', 'spiritual', 'mental', 'personal', 'others')
  ground(film, box, '#fff', t - 0.1, 'up', 0.4)
  const [tw, th] = [360, 506]
  for (const [i, area] of COLOURS.entries()) {
    const [c, r] = [i % 5, Math.floor(i / 5)]
    const [x, y] = [24 + c * (tw + 18), 24 + r * (th + 20)]
    const one = el(box, '', { x, y, w: tw, h: th, r: 60, background: 'var(--area)' })
    one.dataset.area = area
    pop(film, one, t + (c + r) * 0.07)
    if (i % 2 === 0) cue(t + 0.05 + (c + r) * 0.07, 'pop', { note: NOTE[area], gain: 0.7 })
  }
  s = caption(film, box, 'A colour of its own, if you like.', t + 0.55, {
    ...{ size: 104, y: 440, until: t + 2.7 },
  })
  const [vx, vy] = [24 + tw + 18, 24 + th + 20]
  tap(film, box, vx + tw / 2, vy + th * 0.7, s - 0.25, 130)
  ground(film, box, 'spiritual', s - 0.1, [vx, vy, tw, th])
  cue(s - 0.1, 'pop', { note: 57 })
  const mine = cut(box, 'goal-recoloured', [16, 230, 358, 161], {
    x: 170,
    y: 185,
    scale: 1580 / 358,
  })
  tl.fromTo(mine, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5 }, s + 0.25)

  // Everything else it can do, one line each, as wide as the picture.
  t = s + 1.45
  ground(film, box, 'career', t, 'right')
  const says = [
    ['pause', 'Put on hold', 'Its habits can pause too.'],
    ['copy', 'Duplicate', 'A fresh copy of it all.'],
    ['archive', 'Archive', 'Out of the way, not gone.'],
    ['trash-2', 'Delete', '30 days in the trash first.'],
  ] as const
  for (const [i, [glyph, name, text]] of says.entries()) {
    const at = t + 0.35 + i * 1.05
    const row = el(box, '', { x: 0, y: i * 270, w: W, h: 270, color: '#fff' })
    if (i) {
      const rule = el(row, '', { x: 90, w: W - 180, h: 4, background: 'rgb(255 255 255 / 0.35)' })
      tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.5, transformOrigin: '0 50%' }, at)
    }
    const sign = icon(row, glyph, 116, { x: 96, y: 78 })
    tl.fromTo(sign, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, at)
    rise(film, words(row, name, 118, { x: 256, y: 74, ...BOLD }).all, at + 0.05)
    const what = words(row, text, 68, { x: 1010, y: 102, letterSpacing: '-0.035em' })
    rise(film, what.all, at + 0.2)
    cue(at, 'pop', { note: 60 + i * 3, gain: 0.8 })
  }

  // At 100% the whole picture is full, and it asks.
  t += 5.6
  ground(film, box, '#fff6df', t, 'up')
  const full = el(box, '', { x: -40, y: -40, w: W + 80, h: H + 80, background: '#ffc93a' })
  tl.fromTo(
    full,
    { xPercent: -100 },
    { xPercent: 0, duration: 1.5, ease: 'power2.inOut' },
    t + 0.35,
  )
  cue(t + 0.35, 'rise', { long: 1.4, gain: 0.7 })
  const hundred = words(box, '100%', 620, {
    ...BOLD,
    y: 190,
    w: W,
    align: 'center',
    color: '#292009',
  })
  rise(film, hundred.all, t + 0.3)
  const [shown] = hundred.all
  if (shown) count(film, shown, 40, 100, t + 0.4, 1.4, (n) => `${Math.round(n)}%`)
  cue(t + 1.85, 'shine')
  tl.to(hundred.box, { y: -300, scale: 0.5, duration: 0.7, ease: 'glide' }, t + 2.3)
  const ask = cut(box, 'goal-complete', [16, 344, 358, 114], {
    x: 430,
    y: 560,
    scale: 1060 / 358,
    r: 22,
  })
  tl.fromTo(ask, { y: 620 }, { y: 0, duration: 0.6 }, t + 2.4)
  cue(t + 2.5, 'pop', { note: 67 })
  s = say(film, box, 'It asks. You decide.', t + 2.7, {
    ...{ y: 392, w: W, x: 0, align: 'center', size: 124, color: '#292009', until: null },
  })
  tap(film, box, 780, 772, duration - 0.8, 130)
}
const BOLD = { fontWeight: '800', letterSpacing: '-0.055em' }
