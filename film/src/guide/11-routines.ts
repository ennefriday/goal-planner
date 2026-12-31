import { type Area, el, type Film, icon, NOTE, rise, tap as touch, words } from '../kit'
import { cut } from '../photo'
import {
  badge,
  card,
  chapter,
  float,
  fly,
  ground,
  head,
  INTRO,
  link,
  phoneOn,
  pop,
  say,
} from './kit'

export const duration = 41.6

/** Habits and simple steps in a row, built once and then walked through one step at a time. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 11, duration, [1620, 600])
  float(film, box)

  // Four things that belong together find their row.
  let t = INTRO + 0.05
  head(film, 0, INTRO)
  badge(film, 0, INTRO + 0.8)
  ground(film, box, 'mental', INTRO - 0.4, 'up', 0.1)
  const things: [string, Area, number, number, number][] = [
    ['Wake up', 'personal', 1440, 80, 7],
    ['Drink water', 'health', 1390, 440, -6],
    ['Stretch', 'others', 800, 560, 5],
    ['Plan the day', 'others', 150, 740, -7],
  ]
  const [w, h, y] = [416, 300, 580]
  const at = (i: number) => 60 + i * 461
  const cards = things.map(([name, area], i) => {
    const glyph = area === 'others' ? 'check' : 'repeat'
    return card(
      box,
      area,
      { x: at(i), y, w, h },
      { kind: area === 'others' ? 'Step' : 'Habit', name, glyph, size: 62, small: 46 },
    )
  })
  let s = say(film, box, 'The same things,|every morning.', t, {
    ...{ x: 100, y: 110, size: 168, color: '#0c1d24', until: t + 2.7 },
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
      ...{ long: 0.2, thick: 12, colour: '#0c1d24' },
    })
  })
  t = say(film, box, 'Put them in a row.', s + 0.4, {
    ...{ x: 100, y: 190, size: 220, color: '#0c1d24', until: s + 2.7 },
  })

  // The row becomes one card, on the page of routines.
  ground(film, box, '#e2f3fa', t - 0.1, 'right')
  const phone = phoneOn(film, box, { x: 1100, y: 80, w: 640, at: t - 0.2 })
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
  ground(film, box, 'mental', t - 0.2, 'up')
  const night = { color: '#0c1d24' }
  s = say(film, box, 'One reminder for all of it.', t + 0.1, {
    ...{ ...night, x: 0, y: 130, w: W, align: 'center', size: 150, until: t + 3.5 },
  })
  const BELLS = t + 0.3
  for (const [i, [, area]] of things.entries()) {
    const bx = 60 + i * 461
    const tile = el(box, 'tile', { x: bx, y: 460, w: 416, h: 460, r: 70 })
    tile.dataset.area = area
    icon(tile, 'bell', 210, { x: 103, y: 125 })
    pop(film, tile, BELLS + i * 0.1, NOTE[area])
    tl.to(tile, { x: 752 - bx, duration: 0.45, ease: 'power2.in' }, BELLS + 1.05)
    tl.to(tile, { opacity: 0, duration: 0.05, ease: 'none' }, BELLS + 1.5)
  }
  const single = card(
    box,
    'health',
    { x: 460, y: 420, w: 1000, h: 520 },
    { kind: 'Morning', name: '6:00', glyph: 'bell', size: 250, small: 96 },
  )
  pop(film, single.box, BELLS + 1.42, 69)
  cue(BELLS + 1.45, 'shine')

  // Walking through it. As in the app, a step has the whole screen, and here the whole picture.
  t = s
  ground(film, box, TINT, t - 0.15, [460, 420, 1000, 520])
  t = walk(1, 'Wake up', 'One step at a time.', t + 0.2, 2.6)
  t = walk(2, 'Drink water', 'It asks how much.', t, 3)
  s = walk(3, 'Stretch', 'Skip it, or look back.', t, 3, true)

  // Leaving is fine.
  t = s
  ground(film, box, '#e2f3fa', t - 0.05, 'left')
  const today = phoneOn(film, box, { x: 1080, y: 80, w: 640, at: t })
  today.show('today-routine', 0)
  today.near([16, 100, 358, 260], t + 0.6, { zoom: 1.5, to: [1400, 540], long: 0.7 })
  s = say(film, box, 'Leave, and it|keeps your place.', t + 0.3, {
    ...{ ...left, y: 390, size: 106, until: t + 3 },
  })
  today.lift('row:Morning', t + 1.35, s - 0.2, { by: 1.07 })
  t = say(film, box, 'A finished step|ticks its habit.', s, {
    ...{ ...left, y: 390, size: 106, until: s + 2.9 },
  })
  today.lift('row:Wake up', s + 0.6, t - 0.2, { by: 1.07, r: 4 })
  today.lift('row:Drink water', s + 0.9, t - 0.2, { by: 1.07, r: 4 })
  cue(s + 0.62, 'pop', { note: 60 })
  cue(s + 0.92, 'pop', { note: 69 })

  // To the end, where everything fills.
  today.tap('row:Morning', t - 0.15)
  ground(film, box, TINT, t, today.seen('row:Morning', t))
  t = walk(4, 'Plan the day', '', t + 0.5, 2)
  const FULL = t
  const flood = ground(film, box, 'health', FULL, BUTTON)
  flood.style.color = 'var(--on-area)'
  const done = words(flood, 'All done', 350, {
    ...{ x: 140, y: 400, fontWeight: '800', letterSpacing: '-0.06em' },
  })
  rise(film, done.all, FULL + 0.45, { each: 0.1 })
  const tick = icon(flood, 'check', 340, { x: 1455, y: 435 })
  tick.style.strokeWidth = '3'
  tl.fromTo(
    tick,
    { scale: 0, rotate: -20 },
    { scale: 1, rotate: 0, duration: 0.55, ease: 'pop' },
    FULL + 0.7,
  )
  cue(FULL + 0.7, 'shine')

  /**
   * One step of the run, so near that its name fills the picture: the top and the buttons are the app's own. Gives the
   * moment at which it is answered.
   */
  function walk(n: number, name: string, text: string, from: number, long: number, leave = false) {
    const photo = n === 4 ? 'routine-run-last' : `routine-run-${n}`
    const stage = el(box, '', { inset: '0' })
    const end = from + long
    tl.fromTo(stage, { x: n === 1 || n === 4 ? 0 : 1960 }, { x: 0, duration: 0.55 }, from - 0.1)
    if (n === 1 || n === 4)
      tl.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, from - 0.1)
    if (!leave && n < 4) tl.to(stage, { x: -1960, duration: 0.5, ease: 'power3.in' }, end - 0.42)
    cut(stage, photo, [8, 20, 374, 56], { x: 81, y: 20, scale: 4.7, r: 0 })
    const big = words(stage, name, name.length > 10 ? 290 : 380, {
      ...{ x: 100, y: name.length > 10 ? 330 : 300, fontWeight: '800', letterSpacing: '-0.055em' },
    })
    rise(film, big.all, from + 0.1, { each: 0.08 })
    if (text) {
      const line = words(stage, text, 88, {
        x: 112,
        y: n === 2 ? 672 : 700,
        letterSpacing: '-0.04em',
      })
      rise(film, line.all, from + 0.55, { each: 0.04 })
    }
    const [x, y, , high] = BUTTON
    const scale = high / 52
    const key: [number, number, number, number] = [16, 708, 358, 52]
    const button = cut(stage, photo, key, { x, y, scale, r: 16 })
    if (n === 2) {
      const amount = cut(stage, photo, [14, 405, 326, 56], { x: 1010, y: 640, scale: 2.45, r: 14 })
      pop(film, amount, from + 0.7, 72)
    }
    if (n > 1) {
      const back = cut(stage, photo, [20, 772, 92, 48], { x: 96, y: 868, scale: 2.7, r: 8 })
      const skip = cut(stage, photo, [318, 772, 56, 48], { x: 1660, y: 868, scale: 2.7, r: 8 })
      if (leave)
        for (const [i, one] of [skip, back].entries()) {
          tl.to(one, { scale: 1.25, duration: 0.3, ease: 'pop' }, from + 0.9 + i * 0.55)
          tl.to(one, { scale: 1, duration: 0.3 }, from + 1.3 + i * 0.55)
          cue(from + 0.9 + i * 0.55, 'tick', { note: 72 - i * 5 })
        }
    }
    if (leave) {
      touch(film, stage, 206, 126, end - 0.2, 130)
      return end
    }
    touch(film, stage, x + 573, y + high / 2, end - 0.55, 150)
    tl.to(button, { scale: 0.95, duration: 0.08, yoyo: true, repeat: 1 }, end - 0.6)
    cue(end - 0.5, 'pop', { note: [60, 69, 0, 72][n - 1] || 67 })
    return end
  }
}
const TINT = '#fde6e3'
/** Where the app's "Done" stands while a routine runs. */
const BUTTON = [387, 850, 1146, 166.4] as const
