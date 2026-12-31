import { el, type Film, leave, rise, words } from '../kit'
import { cut, place } from '../photo'
import { caption, chapter, clear, float, fly, head, INTRO, note, phoneOn, say } from './kit'

export const duration = 56.8

/** What it is for, how it is measured, and the page of one goal from top to bottom. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 7, duration, [1300, 742])
  float(film, box)

  // The question, and the only thing that has to be answered.
  let t = INTRO + 0.15
  say(film, box, 'What do you|want to|achieve?', t, { x: 116, y: 176, size: 262, until: t + 2.8 })
  t += 2.35
  const phone = phoneOn(film, box, { x: 640, y: 150, w: 640, at: t })
  phone.show('goal-new-empty', 0)
  phone.near([24, 372, 342, 80], t + 0.75, { zoom: 2.3, to: [960, 430], long: 0.8 })
  t += 1.35
  // What the app proposes goes, and a name is typed.
  const { scale } = phone
  const blank = el(phone.glass, '', {
    ...{ x: 86 * scale, y: 402 * scale, w: 160 * scale, h: 38 * scale, background: 'var(--bg)' },
  })
  tl.fromTo(blank, { opacity: 0 }, { opacity: 1, duration: 0.01 }, t - 0.02)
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

  // Three ways to measure it, each on a real card.
  phone.near([24, 670, 342, 130], s - 0.4, { zoom: 1.75, to: [1400, 540], long: 0.8 })
  t = s + 0.7
  phone.move(t, { x: 1500, y: 1500, turn: 9, zoom: 1.4, long: 0.6 })
  const title = words(box, 'Three ways to measure it.', 128, {
    ...{ y: 226, w: W, align: 'center', fontWeight: '800', letterSpacing: '-0.05em' },
  })
  rise(film, title.all, t + 0.35)
  const wide = 552
  const ways = [
    ['goal-page', [16, 230, 358, 161], 294, 0.53, 'Its steps', 62],
    ['goal-number', [16, 176, 358, 140], 256, 0.35, 'A number', 67],
    ['goal-complete', [16, 200, 358, 132], 280, 1, 'By hand', 74],
  ] as const
  const cards: HTMLElement[] = []
  for (const [i, [name, spot, y, part, text, tone]] of ways.entries()) {
    const at = t + 0.7 + i * 0.95
    const x = 96 + i * (wide + 36)
    const big = wide / 358
    const card = cut(box, name, [...spot], { x, y: 580, scale: big })
    const label = words(box, text, 92, { x: x + 6, y: 452, letterSpacing: '-0.045em' })
    rise(film, label.all, at + 0.1)
    tl.fromTo(card, { y: 560, rotate: 7 }, { y: 0, rotate: 0, duration: 0.7 }, at)
    cue(at + 0.2, 'pop', { note: tone, pan: i * 0.5 - 0.5 })
    // The bar runs to its place.
    const bar = el(card, '', {
      ...{ x: 15 * big, y: (y - spot[1] - 2) * big, w: 328 * part * big, h: 12 * big },
      ...{ background: '#fff', transformOrigin: '100% 50%' },
    })
    tl.fromTo(bar, { scaleX: 1 }, { scaleX: 0, duration: 0.7, ease: 'power2.inOut' }, at + 0.4)
    cards.push(card)
    leave(film, label.all, t + 4.4 + i * 0.04)
  }
  leave(film, title.all, t + 4.4)

  // All goals, large, and then in their place on the phone.
  t += 4.5
  clear(film, cards, t - 0.1)
  const all = ['Run 10 km', 'Pass my exam', 'Save for a house', 'Call home more often']
  all.push('Grow my own vegetables')
  const HOME = t + 1.85
  phone.show('goals-cards-long', t)
  phone.move(HOME - 0.85, { x: 640, y: 150, zoom: 1, long: 0.85 })
  for (const [i, goal] of all.entries()) {
    const key = `card:${goal}`
    const [c, r] = [i % 3, Math.floor(i / 3)]
    const w = 430
    const x = (W - 3 * w - 60) / 2 + c * (w + 30) + (r ? 230 : 0)
    const y = 120 + r * 455
    const at = t + 0.15 + i * 0.09
    const move = { from: [x, y + 1000, w], to: [x, y, w], at, long: 0.6 }
    const piece = fly(film, box, 'goals-cards-long', key, move, {
      ease: 'out',
      turn: 8,
      quiet: true,
    })
    piece.style.zIndex = '2'
    cue(at + 0.15, 'pop', { note: [69, 74, 67, 72, 79][i] ?? 69, gain: 0.8 })
    const [px, py, pw] = phone.seen(key, HOME)
    const back = { x: px - x, y: py - y, scale: pw / w }
    tl.to(piece, { ...back, duration: 0.7, ease: 'glide' }, HOME - 0.75 + i * 0.03)
    tl.to(piece, { opacity: 0, duration: 0.05, ease: 'none' }, HOME + 0.15)
  }
  t = HOME + 0.2
  phone.move(t, { x: 190, y: 120, zoom: 1.05 })
  const right = { x: 1090, y: 400, size: 152 }
  s = say(film, box, 'Cards,|or a list.', t + 0.2, { ...right, until: t + 2.8 })
  phone.tap([345, 178, 32, 32], t + 1.1)
  phone.show('goals-list', t + 1.25)
  t = say(film, box, 'Search,|filter, sort.', s, { ...right, until: s + 2.6 })
  phone.tap([302, 178, 32, 32], s + 0.45)
  phone.show('goals-filter', s + 0.6, 'up')
  phone.near([24, 380, 342, 340], s + 1, { zoom: 1.35, to: [600, 560] })

  // One card becomes its page, and the camera goes down it.
  phone.show('goals-cards-long', t - 0.2)
  phone.near('card:Run 10 km', t - 0.2, { zoom: 2.1, to: [960, 540], long: 0.75 })
  phone.tap('card:Run 10 km', t + 0.6)
  phone.show('goal-page-long', t + 0.8, 'push')
  s = t + 0.95
  phone.move(s, { x: 580, y: 150, zoom: 1.12 })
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
  const page = fly(
    film,
    box,
    'goal-timeline',
    [16, top, 372, 620],
    { from: [...phone.seen([16, 1614, 372, 218], t)], to: [220, 124, w], at: t, long: 0.75 },
    { r: 0 },
  )
  phone.move(t, { x: 640, y: 1500, zoom: 1.1, long: 0.7 })
  const u = w / 372
  const lid = el(page, '', {
    ...{ x: 0, y: (168 - top) * u, w: w + 4, h: (277 - 168) * u, background: 'var(--bg)' },
    transformOrigin: '100% 50%',
  })
  tl.fromTo(lid, { scaleX: 0 }, { scaleX: 1, duration: 0.01 }, t + 0.1)
  tl.to(lid, { scaleX: 0, duration: 1.7, ease: 'power1.inOut' }, t + 0.4)
  cue(t + 0.4, 'rise', { long: 1.6, gain: 0.6 })
  t += 2.4
  tl.to(page, { y: -(336 - top) * u, duration: 0.9, ease: 'glide' }, t)
  head(film, 0, t)
  tl.to(page, { y: -(410 - top) * u, duration: 1.8, ease: 'sine.inOut' }, t + 0.9)
  cue(t, 'sweep', { long: 0.8, gain: 0.4 })
  s = t + 2.8
  tl.to(page, { y: -(336 - top) * u - 1700, duration: 0.5, ease: 'power2.in' }, s - 0.4)

  // Its colour, and everything else it can do.
  phone.show('goal-colour', s - 0.3, 'up')
  phone.near([0, 552, 390, 292], s - 0.28, { zoom: 1.6, to: [1424, 560], long: 0.8 })
  t = say(film, box, 'A colour|of its own,|if you like.', s, { ...left, y: 320, until: s + 3.2 })
  phone.tap('choice:Violet', s + 1.35)
  phone.show('goal-recoloured', s + 1.55)
  cue(s + 1.55, 'pop', { note: 57 })
  phone.near([16, 60, 358, 340], s + 1.55, { zoom: 1.6, to: [1424, 560], long: 0.8 })

  phone.show('goal-menu', t - 0.15, 'up')
  phone.near([16, 404, 358, 416], t - 0.25, { zoom: 1.4, to: [610, 555], long: 0.8 })
  const says = [
    ['Put on hold', 'Its habits can pause too.'],
    ['Duplicate', 'A fresh copy of it all.'],
    ['Archive', 'Out of the way, not gone.'],
    ['Delete', '30 days in the trash first.'],
  ] as const
  const [edge] = phone.seen([390, 0, 1, 1], t + 1)
  for (const [i, [button, text]] of says.entries()) {
    const at = t + 0.5 + i * 1.35
    const [, y, , h] = phone.seen(`button:${button}`, t + 1)
    phone.lift(`button:${button}`, at, at + 1.3, { by: 1.04, r: 12 })
    const look = { side: 'right', long: 70, size: 62 } as const
    note(film, box, text, [edge + 30, y + h / 2], at, at + 1.7, look)
  }

  // At the end it asks.
  t += 6
  phone.show('goal-complete', t - 0.2)
  phone.near([16, 200, 358, 258], t - 0.2, { zoom: 1.75, to: [1400, 540] })
  s = say(film, box, 'At 100%|it asks.', t + 0.2, { ...left, size: 168, y: 370, until: t + 2.3 })
  say(film, box, 'You decide.', s, { ...left, size: 142, y: 450, until: null })
  phone.tap('button:Complete goal', duration - 0.8)
}
