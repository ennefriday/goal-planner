import { type Area, el, type Film, icon, NOTE, rise, words } from '../kit'
import { card, chapter, float, fly, INTRO, link, phoneOn, pop, say } from './kit'

export const duration = 41.4

/** Habits and simple steps in a row, built once and then walked through one step at a time. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 11, duration, [1500, 560])
  float(film, box)

  // Four things that belong together find their row.
  let t = INTRO + 0.15
  const things: [string, Area, number, number, number][] = [
    ['Wake up', 'personal', 1240, 160, 7],
    ['Drink water', 'health', 1420, 470, -6],
    ['Stretch', 'others', 960, 640, 5],
    ['Plan the day', 'others', 420, 800, -7],
  ]
  const [w, h, y] = [410, 210, 640]
  const at = (i: number) => 76 + i * 453
  const cards = things.map(([name, area], i) => {
    const glyph = area === 'others' ? 'check' : 'repeat'
    return card(box, area, { x: at(i), y, w, h }, { name, glyph, size: 54 })
  })
  let s = say(film, box, 'The same things,|every morning.', t, {
    ...{ x: 116, y: 200, size: 150, until: t + 2.7 },
  })
  for (const [i, { box: one }] of cards.entries()) {
    const [, area, x, top, turn] = things[i] ?? ['', 'others', 0, 0, 0]
    const loose = { x: x - at(i), y: top - y, rotate: turn }
    const from = t + 0.35 + i * 0.16
    tl.fromTo(one, { ...loose, scale: 0 }, { ...loose, scale: 1, duration: 0.5, ease: 'pop' }, from)
    cue(from + 0.05, 'pop', { note: NOTE[area], gain: 0.8 })
    const home = { x: 0, y: 0, rotate: 0, duration: 0.75, ease: 'glide' }
    tl.to(one, home, s - 0.1 + i * 0.06)
  }
  const lines = [0, 1, 2].map((i) => {
    cue(s + 0.75 + i * 0.12, 'tick', { note: 64 + i * 3, gain: 0.7 })
    return link(film, box, [at(i) + w, y + h / 2], [at(i + 1), y + h / 2], s + 0.65 + i * 0.12, {
      long: 0.2,
    })
  })
  t = say(film, box, 'Put them in a row.', s + 0.1, { x: 116, y: 250, size: 180, until: s + 2.7 })

  // The row becomes one card, on the page of routines.
  const phone = phoneOn(film, box, { x: 1100, y: 110, w: 640, at: t - 0.2 })
  phone.show('routines', 0)
  tl.to(lines, { opacity: 0, duration: 0.1, ease: 'none' }, t - 0.35)
  for (const [i, { box: one }] of cards.entries()) {
    const to = { x: 1000 - at(i) - w / 2, y: -200, scale: 0.6, duration: 0.45, ease: 'power2.in' }
    tl.to(one, to, t - 0.35 + i * 0.02)
    tl.to(one, { opacity: 0, duration: 0.05, ease: 'none' }, t + 0.08)
  }
  const [cx, cy, cw] = phone.where('routine:Morning', t)
  const whole = fly(film, box, 'routines', 'routine:Morning', {
    ...{ from: [760, 330, 480], to: [cx, cy, cw], at: t + 0.06, long: 0.85 },
  })
  tl.to(whole, { opacity: 0, duration: 0.05, ease: 'none' }, t + 0.95)
  cue(t + 0.08, 'pop', { note: 69 })
  // Until it lands, its place on the page is empty.
  const { scale } = phone
  const empty = { x: 10 * scale, y: 90 * scale, w: 190 * scale, h: 184 * scale }
  const patch = el(phone.glass, '', { ...empty, background: 'var(--bg)' })
  tl.to(patch, { opacity: 0, duration: 0.01 }, t + 0.9)

  // Building one.
  const left = { x: 116, y: 330, size: 138 }
  phone.tap('button:Add routine', t + 1.05)
  phone.show('routine-new', t + 1.2, 'up')
  phone.near([24, 330, 342, 260], t + 1.35, { zoom: 1.5, to: [1400, 520], long: 0.8 })
  s = say(film, box, 'Start from|Morning or|Evening.', t + 0.9, { ...left, until: t + 4.1 })
  phone.tap('button:Evening', s - 0.75)
  phone.show('routine-new-steps', s - 0.55)
  const step = (y1: number): [number, number, number, number] => [16, y1, 358, 44]
  const show = (rows: number[], from: number, until: number) => {
    for (const [i, y1] of rows.entries())
      phone.lift(step(y1), from + i * 0.22, until + i * 0.04, { by: 1.06, r: 12 })
  }
  t = say(film, box, 'Change|any step.', s, { ...left, y: 390, size: 160, until: s + 2.4 })
  show([318, 363, 408], s + 0.5, t - 0.2)
  phone.show('routine-edit', t - 0.1)
  s = say(film, box, 'Your habits', t, { ...left, y: 390, until: t + 1.8 })
  show([273, 318], t + 0.35, s)
  t = say(film, box, 'and simple|steps.', s, { ...left, y: 390, until: s + 2.1 })
  show([363, 408], s + 0.35, t - 0.2)

  // Many reminders become one.
  phone.move(t - 0.2, { x: 1300, y: 1500, zoom: 1.2, long: 0.65 })
  s = say(film, box, 'One reminder|for all of it.', t + 0.1, {
    ...{ x: 0, y: 160, w: film.W, align: 'center', size: 150, until: t + 3.4 },
  })
  const BELLS = t + 0.35
  for (const [i, [, area]] of things.entries()) {
    const bx = 420 + i * 280
    const tile = el(box, 'tile', { x: bx, y: 620, w: 240, h: 240, r: 40 })
    tile.dataset.area = area
    icon(tile, 'bell', 110, { x: 65, y: 65 })
    pop(film, tile, BELLS + i * 0.1, NOTE[area])
    const go = { x: 840 - bx, duration: 0.45, ease: 'power2.in' }
    tl.to(tile, go, BELLS + 1.05)
    tl.to(tile, { opacity: 0, duration: 0.05, ease: 'none' }, BELLS + 1.5)
  }
  const single = card(
    box,
    'health',
    { x: 660, y: 590, w: 600, h: 300 },
    { kind: 'Morning', name: '6:00', glyph: 'bell', size: 130, small: 54 },
  )
  pop(film, single.box, BELLS + 1.42, 69)
  cue(BELLS + 1.45, 'shine')

  // Walking through it: the picture takes its colour, as the app does.
  t = s
  const RUN = t - 0.15
  const pink = el(box, 'tile', { inset: '-40px', background: 'var(--area-tint)' })
  pink.dataset.area = 'health'
  tl.fromTo(
    pink,
    { clipPath: 'inset(630px 701px 230px 700px round 48px)', opacity: 0 },
    { clipPath: 'inset(630px 701px 230px 700px round 48px)', opacity: 1, duration: 0.01 },
    RUN,
  )
  tl.to(
    pink,
    { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.6, ease: 'swoop' },
    RUN + 0.02,
  )
  tl.to(single.box, { opacity: 0, duration: 0.01 }, RUN + 0.1)
  cue(RUN, 'whoosh', { long: 0.6, gain: 0.6 })
  box.insertBefore(pink, phone.box)
  phone.show('routine-run-1', RUN)
  const screen = [0, 0, 390, 844] as [number, number, number, number]
  phone.near(screen, RUN + 0.25, { zoom: 0.76, to: [1420, 540], long: 0.8 })
  const by = { x: 130, y: 380, size: 150 }
  s = say(film, box, 'One step|at a time.', t + 0.5, { ...by, until: t + 3 })
  phone.lift([6, 364, 190, 52], t + 1.2, s - 0.5, { by: 1.9, dx: 40, r: 14 })
  phone.tap('button:Done', s - 0.4)
  phone.show('routine-run-2', s - 0.2, 'push')
  cue(s - 0.2, 'pop', { note: 60 })
  t = say(film, box, 'An amount|asks how much.', s + 0.1, { ...by, size: 126, until: s + 2.7 })
  phone.lift([12, 401, 336, 65], s + 0.7, t - 0.5, { by: 1.35, r: 20 })
  phone.tap('button:Done', t - 0.4)
  phone.show('routine-run-3', t - 0.2, 'push')
  cue(t - 0.2, 'pop', { note: 69 })
  s = say(film, box, 'Skip it,|or look back.', t + 0.1, { ...by, size: 138, until: t + 2.8 })
  phone.lift('button:Skip', t + 0.6, s - 0.4, { by: 2.1, dx: 60, r: 14 })
  phone.lift([20, 772, 90, 48], t + 1.2, s - 0.4, { by: 2.1, dx: -60, r: 14 })

  // Leaving is fine.
  t = s
  phone.tap([12, 16, 32, 32], t - 0.1)
  tl.to(pink, { opacity: 0, duration: 0.35, ease: 'none' }, t + 0.05)
  phone.show('today-routine', t + 0.05, 'back')
  phone.near([16, 100, 358, 260], t + 0.15, { zoom: 1.5, to: [1400, 540] })
  s = say(film, box, 'Leave, and it|keeps your place.', t + 0.15, {
    ...{ ...left, y: 390, size: 104, until: t + 2.9 },
  })
  phone.lift('row:Morning', t + 1, s - 0.2, { by: 1.07 })
  t = say(film, box, 'A finished step|ticks its habit.', s, {
    ...{ ...left, y: 390, size: 104, until: s + 2.9 },
  })
  phone.lift('row:Wake up', s + 0.6, t - 0.2, { by: 1.07, r: 4 })
  phone.lift('row:Drink water', s + 0.9, t - 0.2, { by: 1.07, r: 4 })
  cue(s + 0.62, 'pop', { note: 60 })
  cue(s + 0.92, 'pop', { note: 69 })

  // To the end, where everything fills.
  phone.tap('row:Morning', t + 0.15)
  phone.show('routine-run-last', t + 0.35, 'push')
  tl.to(pink, { opacity: 1, duration: 0.3, ease: 'none' }, t + 0.35)
  phone.near(screen, t + 0.4, { zoom: 0.76, to: [960, 540], long: 0.7 })
  phone.tap('button:Done', t + 1.35)
  const FULL = t + 1.55
  phone.show('routine-run-done', FULL)
  cue(FULL, 'pop', { note: 69 })
  const flood = el(box, '', { inset: '-40px', background: 'var(--area)', zIndex: '3' })
  flood.dataset.area = 'health'
  flood.style.color = 'var(--on-area)'
  const shut = 'inset(72px 761px 73px 760px round 58px)'
  tl.fromTo(
    flood,
    { clipPath: shut, opacity: 0 },
    { clipPath: shut, opacity: 1, duration: 0.12, ease: 'none' },
    FULL + 0.75,
  )
  tl.to(
    flood,
    { clipPath: 'inset(0px 0px 0px 0px round 0px)', duration: 0.6, ease: 'swoop' },
    FULL + 0.85,
  )
  cue(FULL + 0.8, 'whoosh', { long: 0.7, gain: 0.7 })
  const done = words(flood, 'All done', 330, {
    ...{ x: 150, y: 420, fontWeight: '800', letterSpacing: '-0.06em' },
  })
  rise(film, done.all, FULL + 1.3, { each: 0.1 })
  const tick = icon(flood, 'check', 330, { x: 1375, y: 430 })
  tick.style.strokeWidth = '3'
  tl.fromTo(
    tick,
    { scale: 0, rotate: -20 },
    { scale: 1, rotate: 0, duration: 0.55, ease: 'pop' },
    FULL + 1.55,
  )
  cue(FULL + 1.55, 'shine')
}
