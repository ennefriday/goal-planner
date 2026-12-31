import type { IconName } from '../icons'
import { type Area, door, el, type Film, icon, NOTE, rise, tile, words } from '../kit'
import { cut, place } from '../photo'
import { behind, caption, chapter, heading, INTRO, phoneOn, say, typed, windowOn } from './kit'

export const duration = 40
const key = (text: string) => `button:${text}`

/** One search for everything, on the phone and with two keys. And what it never looks into. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 17, duration, [1733, 625])

  // Everything there is, as one wall. What is typed leaves only what fits.
  const wall = el(box, '', { inset: '0', background: 'var(--surface)' })
  tl.fromTo(wall, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, INTRO + 0.1)
  const task = (name: string) => ['tasks-long', `row:${name}`] as const
  const habit = (name: string) => ['habits-long', `row:${name}`] as const
  const goal = (name: string) => ['goals-cards-long', `card:${name}`] as const
  const lanes: (readonly [photo: string, key: string])[][] = [
    [
      habit('Wake up'),
      task('Past questions: algebra'),
      goal('Run 10 km'),
      goal('Pass my exam'),
      task('Buy running shoes'),
      habit('Pray'),
      task('Renew my library card'),
    ],
    [
      task('Book a dentist'),
      goal('Save for a house'),
      goal('Call home more often'),
      habit('Read 20 minutes'),
      habit('Run'),
      task('Sign up for the race'),
      task('Find a running club'),
    ],
    [
      goal('Grow my own vegetables'),
      ['routines', 'routine:Morning'],
      habit('Drink water'),
      task('Long run by the river'),
      habit('Write down what I spend'),
      habit('Call Mum'),
      task('Plant the tomato seedlings'),
    ],
  ]
  const WIDE = 560
  const TYPE = INTRO + 3.5
  const FOUND = TYPE + 0.75
  const pieces: { node: HTMLElement; found: boolean }[] = []
  for (const [c, lane] of lanes.entries()) {
    let [x, y] = [0, [130, 60, 110][c] ?? 0]
    const box = el(wall, '', { x: 80 + c * (WIDE + 40), y: 0 })
    for (const [r, [name, spot]] of lane.entries()) {
      const [, , w, h] = place(name, spot)
      const half = w < 200
      const scale = (half ? (WIDE - 16) / 2 : WIDE) / w
      const node = cut(box, name, spot, { x, y, scale, r: half ? 22 : 16 })
      const from = INTRO + 0.15 + c * 0.08 + r * 0.07
      tl.fromTo(node, { y: 1300, rotate: 4 }, { y: 0, rotate: 0, duration: 0.7 }, from)
      if (r % 2) cue(from + 0.2, 'tick', { note: 55 + c * 5 + r * 2, gain: 0.4, pan: c - 1 })
      pieces.push({ node, found: /\brun/i.test(spot) })
      if (half && x === 0) x = WIDE / 2 + 8
      else {
        x = 0
        y += h * scale + 16
      }
    }
    tl.fromTo(box, { y: 30 - c * 20 }, { y: -30 + c * 16, duration: 6, ease: 'none' }, INTRO)
  }
  caption(film, box, 'One search for everything.', INTRO + 0.9, {
    ...{ size: 100, y: 440, until: TYPE - 0.38 },
  })
  const field = el(box, '', { x: 460, y: 430, w: 1000, h: 200, r: 52, background: '#17161f' })
  field.style.color = '#fff'
  icon(field, 'search', 96, { x: 56, y: 52 })
  tl.fromTo(field, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, ease: 'pop' }, TYPE - 0.4)
  typed(film, field, 'run', TYPE + 0.15, {
    x: 196,
    y: 48,
    size: 100,
    long: 0.45,
    fontWeight: '700',
  })
  const [hits, rest] = [true, false].map((is) =>
    pieces.filter(({ found }) => found === is).map(({ node }) => node),
  ) as [HTMLElement[], HTMLElement[]]
  tl.to(rest, { opacity: 0.12, scale: 0.94, duration: 0.3, stagger: 0.01 }, FOUND)
  tl.to(hits, { scale: 1.05, duration: 0.4, ease: 'pop', stagger: 0.06 }, FOUND + 0.05)
  for (const [i] of hits.entries())
    cue(FOUND + 0.08 + i * 0.07, 'pop', { note: 57 + i * 3, gain: 0.6 })

  // The list of the app, from kind to kind.
  let s = FOUND + 1.5
  tl.to(field, { y: -700, duration: 0.5, ease: 'power2.in' }, s - 0.3)
  tl.to(wall, { opacity: 0, duration: 0.35, ease: 'none' }, s - 0.1)
  behind(film, box, '#d8e4e6', s - 0.3)
  const phone = phoneOn(film, box, { x: 1040, y: 130, w: 640, at: s - 0.2 })
  phone.show('search-results', 0)
  heading(film, 0, s + 0.6)
  const kinds: [text: string, spot: string, glyph: IconName][] = [
    [
      'Goals',
      key('Run 10 kmSlow is fine. Three runs a week, and rest on Sundays after the long one.'),
      'flag',
    ],
    ['Milestones', key('Run 8 kmRun 10 km'), 'milestone'],
    ['Tasks', key('Long run by the riverRun 10 km'), 'list-checks'],
    ['Habits', key('RunRun 10 km'), 'repeat'],
  ]
  for (const [i, [text, spot, glyph]] of kinds.entries()) {
    const at = s + 0.75 + i * 1.15
    const until = at + 1.15
    phone.near(spot, at - 0.1, { zoom: 1.75, to: [1300, 600], long: 0.7 })
    say(film, box, text, at, { x: 120, y: 500, size: 128, until: until + 0.1 })
    const sign = el(box, '', { x: 124, y: 320, w: 140, h: 140, r: 34, background: '#17161f' })
    icon(sign, glyph, 80, { x: 30, y: 30, color: '#fff' })
    tl.fromTo(
      sign,
      { scale: 0, rotate: -12 },
      { scale: 1, rotate: 0, duration: 0.35, ease: 'pop' },
      at,
    )
    tl.to(sign, { scale: 0, duration: 0.2, ease: 'power2.in' }, until - 0.25)
    cue(at, 'pop', { note: 57 + i * 5 })
  }
  s += 0.75 + 4 * 1.15 + 0.1

  // A letter is missing, and it doesn't matter. The field and what it finds fill the picture.
  tl.to(phone.box, { y: 1700, duration: 0.5, ease: 'power2.in' }, s - 0.35)

  const top = { x: 0, y: 130, w: W, align: 'center', size: 130 }
  const wide = el(box, '', { x: 260, y: 350, w: 1400, h: 190, r: 52, background: '#17161f' })
  wide.style.color = '#fff'
  icon(wide, 'search', 96, { x: 56, y: 47 })
  tl.fromTo(wide, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, ease: 'pop' }, s)
  const { box: wrong, end } = typed(film, wide, 'runing shoes', s + 0.4, {
    ...{ x: 196, y: 43, size: 100, long: 1.1, fontWeight: '700' },
  })
  s = say(film, box, 'One letter short?', s + 0.1, { ...top, until: s + 2.4 })
  const hit = cut(box, 'search-typo', key('Buy running shoesRun 10 km'), {
    ...{ x: 268, y: 600, scale: 3.7, r: 16 },
  })
  tl.fromTo(hit, { y: -240, scale: 0.7, opacity: 0 }, { y: 0, scale: 1, opacity: 1 }, end + 0.25)
  box.append(wide)
  cue(end + 0.35, 'pop', { note: 76 })
  s = say(film, box, 'It finds it anyway.', s, { ...top, until: s + 2.6 })
  // And from the empty search something new begins.
  tl.to(hit, { y: 600, duration: 0.4, ease: 'power2.in' }, s - 0.45)
  tl.to(wrong, { opacity: 0, duration: 0.15 }, s - 0.3)
  const empty = words(wide, 'Search or add', 100, { x: 196, y: 43, letterSpacing: '-0.035em' })
  tl.fromTo(empty.box, { opacity: 0 }, { opacity: 0.6, duration: 0.2, ease: 'none' }, s - 0.1)
  const rows = ['Add a task', 'Add a habit', 'New entry'].map((text, i) => {
    const row = cut(box, 'search-empty', key(text), { x: 474, y: 578 + i * 150, scale: 2.6, r: 16 })
    const at = s + 0.35 + i * 0.32
    tl.fromTo(row, { y: 700, rotate: 4 }, { y: 0, rotate: 0, duration: 0.55 }, at)
    cue(at + 0.25, 'pop', { note: 60 + i * 4, gain: 0.7 })
    return row
  })
  s = say(film, box, 'Or add something new.', s + 0.1, { ...top, until: s + 3 })
  tl.to([...rows, wide], { y: 900, duration: 0.4, ease: 'power2.in', stagger: 0.03 }, s - 0.4)
  keys(film, box, s)
}

/** A key of a keyboard, and a finger's press on it. */
function cap(
  film: Film,
  parent: Element,
  text: string,
  [x, y, w, h]: [number, number, number, number],
) {
  const base = el(parent, '', { x, y: y + h * 0.07, w, h, r: h * 0.18, background: '#063a42' })
  const top = el(parent, '', { x, y, w, h, r: h * 0.18, background: '#fff', color: '#17161f' })
  const { box } = words(top, text, h * (text.length > 1 ? 0.3 : 0.46), {
    ...{ w, y: h * (text.length > 1 ? 0.36 : 0.27), align: 'center', fontWeight: '700' },
  })
  box.style.letterSpacing = '-0.02em'
  return {
    parts: [base, top],
    press(at: number, note = 60) {
      film.tl.to(top, { y: h * 0.07, duration: 0.07, ease: 'none' }, at)
      film.tl.to(top, { y: 0, duration: 0.2 }, at + 0.16)
      film.cue(at, 'tap')
      film.cue(at + 0.02, 'pop', { note, gain: 0.7 })
    },
  }
}

/** On a computer: Ctrl and K, and the single keys. */
function keys(film: Film, before: HTMLElement, s: number) {
  const { tl, cue, H } = film
  const box = door(film, 'personal', s - 0.2, 90, [1300, 500])
  heading(film, 0, s - 0.2)
  const said = { x: 120, y: 150, size: 130 }
  const ctrl = cap(film, box, 'Ctrl', [440, 420, 470, 340])
  const k = cap(film, box, 'K', [1000, 420, 340, 340])
  const pair = [...ctrl.parts, ...k.parts]
  tl.fromTo(pair, { y: 800 }, { y: 0, duration: 0.6, stagger: 0.03 }, s + 0.05)
  say(film, box, 'On a computer, two keys.', s + 0.2, { ...said, until: s + 2.4 })
  const PRESS = s + 1.5
  ctrl.press(PRESS, 57)
  k.press(PRESS + 0.14, 69)
  // The real window comes up behind the keys.
  const win = windowOn(film, box, { x: 160, y: 130, w: 1600, at: PRESS + 0.75 })
  win.show('desk-search', 0)
  tl.to(pair, { y: H, duration: 0.5, ease: 'power2.in', stagger: 0.02 }, PRESS + 0.55)
  win.near('sheet', PRESS + 1.75, { zoom: 1.5, to: [960, 590] })
  tl.to(win.box, { y: 1900, duration: 0.5, ease: 'power2.in' }, PRESS + 3.5)

  // One key for each place in the menu.
  let t = PRESS + 3.75
  const menu = [
    'Today',
    'Goals',
    'Habits',
    'Routines',
    'Calendar',
    'Journal',
    'Progress',
    'Settings',
  ]
  const all: Element[] = []
  for (const [i, name] of menu.entries()) {
    const x = 112 + i * 215
    const { parts, press } = cap(film, box, `${i + 1}`, [x, 380, 190, 190])
    tl.fromTo(parts, { y: 900 }, { y: 0, duration: 0.5 }, t + i * 0.03)
    const at = t + 0.75 + i * 0.17
    press(at, [57, 60, 62, 64, 67, 69, 72, 74][i])
    const label = words(box, name, 44, { x: x - 15, y: 620, w: 220, align: 'center' })
    rise(film, label.all, at)
    all.push(...parts, label.box)
  }
  t = say(film, box, 'A key for each place,', t + 0.1, { ...said, until: t + 3.1 })
  tl.to(all, { y: -900, duration: 0.45, ease: 'power2.in', stagger: 0.008 }, t - 0.45)
  const more: [text: string, name: string][] = [
    ['T', 'Today'],
    ['N', 'A new task'],
    ['?', 'All the keys'],
  ]
  const rest: Element[] = []
  for (const [i, [text, name]] of more.entries()) {
    const x = 330 + i * 460
    const { parts, press } = cap(film, box, text, [x, 400, 340, 340])
    tl.fromTo(parts, { y: 900 }, { y: 0, duration: 0.5 }, t - 0.2 + i * 0.05)
    const at = t + 0.5 + i * 0.4
    press(at, 60 + i * 5)
    const label = words(box, name, 64, { x: x - 50, y: 810, w: 440, align: 'center' })
    rise(film, label.all, at, { each: 0.03 })
    rest.push(...parts, label.box)
  }
  t = say(film, box, 'and these three.', t, { ...said, until: t + 2.9 })
  tl.to(rest, { y: H, duration: 0.45, ease: 'power2.in' }, t - 0.45)
  cue(t - 0.45, 'whoosh', { long: 0.6, gain: 0.4 })
  before.style.zIndex = '0'
  never(film, t)
}

/** The search looks into everything, and turns back at the journal. */
function never(film: Film, s: number) {
  const { tl, cue } = film
  const box = door(film, null, s - 0.25, 90, [960, 640])
  box.style.background = '#edecef'
  heading(film, 1, s + 0.2)
  const kinds: [name: string, area: Area, glyph: IconName][] = [
    ['Goals', 'career', 'flag'],
    ['Plans', 'financial', 'map'],
    ['Milestones', 'relationships', 'milestone'],
    ['Tasks', 'education', 'list-checks'],
    ['Habits', 'health', 'repeat'],
    ['Routines', 'mental', 'route'],
    ['Journal', 'spiritual', 'book-open'],
  ]
  const [w, y] = [210, 520]
  const x = (i: number) => 92 + i * 246 + (i === 6 ? 60 : 0)
  const lens = el(box, '', { x: -150, y: y - 46, w: 300, h: 300, zIndex: '3' })
  icon(lens, 'search', 300, { strokeWidth: '1.4' })
  const GO = s + 0.9
  for (const [i, [name, area, glyph]] of kinds.entries()) {
    const card = tile(box, area, { x: x(i), y, w, h: w }, {})
    const [pale, full] = [icon(card.box, glyph, 96, { x: 57, y: 57 }), card.on]
    tl.fromTo(
      card.box,
      { scale: 0 },
      { scale: 1, duration: 0.45, ease: 'pop' },
      s + 0.15 + i * 0.05,
    )
    const label = words(box, name, 44, { x: x(i) - 20, y: y + 250, w: w + 40, align: 'center' })
    rise(film, label.all, s + 0.3 + i * 0.05)
    card.tick.style.opacity = '0'
    if (i === 6) {
      const LOCK = GO + 1.62
      const lid = el(card.box, '', { inset: '0', background: '#3d2587', color: '#fff' })
      const lock = icon(lid, 'lock', 100, { x: 55, y: 52 })
      const own = icon(lid, 'search', 104, { x: 53, y: 53 })
      tl.fromTo(own, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, GO + 4)
      tl.to(lock, { scale: 0, duration: 0.2, ease: 'power2.in' }, GO + 3.85)
      tl.fromTo(lid, { yPercent: -100 }, { yPercent: 0, duration: 0.22, ease: 'power3.in' }, LOCK)
      tl.fromTo(
        card.box,
        { x: 0 },
        { x: 12, duration: 0.05, yoyo: true, repeat: 5, ease: 'none', immediateRender: false },
        LOCK + 0.22,
      )
      cue(LOCK + 0.2, 'thud')
      continue
    }
    icon(full, glyph, 96, { x: 57, y: 57 })
    const at = GO + 0.18 + i * 0.22
    tl.to([card.solid, card.on], { opacity: 1, duration: 0.16, ease: 'none' }, at)
    tl.to(pale, { opacity: 0, duration: 0.16, ease: 'none' }, at)
    cue(at, 'pop', { note: NOTE[area], gain: 0.8 })
  }
  tl.fromTo(lens, { x: -300 }, { x: x(5) + 165, duration: 1.7, ease: 'power1.inOut' }, GO - 0.1)
  tl.to(lens, { x: x(3) + 60, duration: 0.7, ease: 'out' }, GO + 1.62)
  // The journal has a search of its own.
  tl.to(lens, { opacity: 0, scale: 0.6, duration: 0.3 }, GO + 3.2)
  cue(GO + 4, 'pop', { note: NOTE.spiritual + 12 })
  const end = say(film, box, 'It never looks into your journal.', GO + 0.9, {
    ...{ x: 120, y: 240, size: 118, until: GO + 3.6 },
  })
  say(film, box, 'It has a search of its own.', end, {
    x: 120,
    y: 240,
    size: 118,
    until: end + 2.8,
  })
}
