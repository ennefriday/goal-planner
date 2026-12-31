import type { IconName } from '../icons'
import { el, type Film, icon, NOTE, rise, words } from '../kit'
import { cut } from '../photo'
import {
  caption,
  chapter,
  clamp,
  clear,
  ground,
  heading,
  INTRO,
  phoneOn,
  say,
  typed,
  windowOn,
} from './kit'

export const duration = 38.4
const READ = 'tile:Read 20 minutes'
const PRAY = 'tile:Pray'
const PAPER = '#f4f3f8'
type Box = [x: number, y: number, w: number, h: number]
const HEAD: Box = [0, 60, 390, 60]
const DESK_HEAD: Box = [280, 90, 500, 46]

/** A small tile that carries a change from one device to another. */
function carry(
  film: Film,
  parent: Element,
  colour: string,
  from: [number, number],
  to: [number, number],
  at: number,
  long: number,
  up = 150,
) {
  const seed = el(parent, '', {
    x: -32,
    y: -32,
    w: 64,
    h: 64,
    r: 17,
    background: colour,
    zIndex: '3',
  })
  film.onFrame.push((time) => {
    const t = clamp((time - at) / long)
    const s = t * t * (3 - 2 * t)
    const lift = Math.sin(t * Math.PI) * up
    seed.style.opacity = t > 0 && t < 1 ? '1' : '0'
    seed.style.transform = `translate(${from[0] + (to[0] - from[0]) * s}px, ${from[1] + (to[1] - from[1]) * s - lift}px) rotate(${t * 180}deg)`
  })
  film.cue(at, 'sweep', { long, gain: 0.35 })
}

/** Three devices, no connection, two changes at once. */
export function build(film: Film) {
  const { cue } = film
  const box = chapter(film, 18, duration, [900, 600])
  ground(film, box, '#e4f7ee', INTRO + 0.1)

  // The same day on three devices.
  let t = INTRO + 0.1
  const left = phoneOn(film, box, { x: 120, y: 300, w: 400, at: t })
  const win = windowOn(film, box, { x: 580, y: 330, w: 760, at: t + 0.45 })
  const right = phoneOn(film, box, { x: 1400, y: 300, w: 400, at: t + 0.9 })
  left.show('today-2', 0)
  win.show('desk-today-2', 0)
  right.show('today-2', 0)
  const names: [text: string, x: number, w: number][] = [
    ['Android', 120, 400],
    ['Windows', 580, 760],
    ['iPhone', 1400, 400],
  ]
  const labels = names.map(([text, x, w], i) => {
    const label = words(box, text, 100, { x: x - 40, y: 150, w: w + 80, align: 'center' })
    Object.assign(label.box.style, { fontWeight: '800', letterSpacing: '-0.05em' })
    rise(film, label.all, t + 0.35 + i * 0.45)
    cue(t + 0.4 + i * 0.45, 'pop', { note: 60 + i * 4, pan: i - 1 })
    return label.box
  })
  const TAP = t + 2.9
  left.tap(READ, TAP)
  left.change('today-3', [READ], TAP, 'education')
  left.change('today-3', [HEAD], TAP)
  const middle = (at: [number, number, number, number]): [number, number] => [
    at[0] + at[2] / 2,
    at[1] + at[3] / 2,
  ]
  const [from, desk, last] = [left, win, right].map((one) => middle(one.where(READ, TAP))) as [
    [number, number],
    [number, number],
    [number, number],
  ]
  carry(film, box, '#ffc93a', from, desk, TAP + 0.15, 0.75)
  win.change('desk-today', [READ], TAP + 0.88, 'education')
  win.change('desk-today', [DESK_HEAD], TAP + 0.88)
  carry(film, box, '#ffc93a', desk, last, TAP + 1, 0.75)
  right.change('today-3', [READ], TAP + 1.73, 'education')
  right.change('today-3', [HEAD], TAP + 1.73)
  t = caption(film, box, 'Done here, done everywhere.', TAP - 1, {
    ...{ until: TAP + 2.9, size: 54, y: 930 },
  })
  clear(film, [left.box, win.box, ...labels], t - 0.4)
  t = iphone(film, box, right, t)
  t = offline(film, box, t)
  both(film, box, t)
}

/** On an iPhone it comes out of the browser. */
function iphone(film: Film, box: HTMLElement, phone: ReturnType<typeof phoneOn>, start: number) {
  const { tl, cue } = film
  let t = start
  phone.show('home-screen-steps', t - 0.2)
  phone.move(t - 0.3, { x: 1300, y: 330, zoom: 1.35 })
  const s = t
  t = say(film, box, 'iPhone: from the browser|to the home screen.', t, {
    ...{ x: 120, y: 130, size: 92, until: t + 5 },
  })
  const rows: Box[] = [
    [2, 345, 372, 80],
    [2, 434, 372, 80],
    [2, 523, 372, 80],
  ]
  const steps = rows.map((spot, i) => {
    const at = s + 0.9 + i * 0.75
    const step = phone.take(box, spot, at, { x: 120, y: 380 + i * 214, by: 2.45, r: 18, long: 0.6 })
    cue(at + 0.45, 'pop', { note: 60 + i * 4 })
    return step
  })
  tl.to(steps, { x: -1200, duration: 0.45, ease: 'power2.in', stagger: 0.05 }, t - 0.5)
  phone.near([103, 86, 84, 92], t - 0.4, { zoom: 2.4, to: [1390, 560], long: 0.8 })
  const icons: IconName[] = ['bell', 'house', 'wifi']
  for (const [i, name] of icons.entries()) {
    const sign = el(box, '', { x: 120 + i * 190, y: 250, w: 150, h: 150, r: 37 })
    Object.assign(sign.style, { background: '#17161f', color: '#fff' })
    icon(sign, name, 84, { x: 33, y: 33 })
    const at = t + 0.3 + i * 0.35
    tl.fromTo(
      sign,
      { scale: 0, rotate: -12 },
      { scale: 1, rotate: 0, duration: 0.4, ease: 'pop' },
      at,
    )
    tl.to(sign, { scale: 0, duration: 0.25, ease: 'power2.in' }, t + 4)
    cue(at, 'pop', { note: 57 + i * 5 })
    if (i === 0) {
      const ring = { rotate: 14, duration: 0.09, yoyo: true, repeat: 7, ease: 'sine.inOut' }
      tl.fromTo(sign, { rotate: 0 }, { ...ring, immediateRender: false }, t + 2.4)
      cue(t + 2.4, 'shine', { gain: 0.8 })
    }
  }
  t = say(film, box, 'Reminders there|need both: the|home screen and|a connection.', t, {
    ...{ x: 120, y: 450, size: 112, until: t + 4.4 },
  })
  tl.to(phone.box, { y: 1700, duration: 0.5, ease: 'power2.in' }, t - 0.4)
  return t - 0.1
}

/** The change is kept on the device, and goes on when it can. */
function offline(film: Film, box: HTMLElement, start: number): number {
  const { tl, cue } = film
  // Without a connection it is dark.
  ground(film, box, '#121118', start - 0.15, { from: [960, 1070] })
  heading(film, 1, start, PAPER)
  const phone = phoneOn(film, box, { x: 130, y: 130, w: 560, at: start })
  phone.box.style.background = '#302e3c'
  phone.show('today-offline', 0)
  const win = windowOn(film, box, { x: 1040, y: 440, w: 780, at: start + 0.15 })
  win.show('desk-today', 0)
  // The way between the two, with a gap in it.
  const y = 700
  const way = [
    el(box, '', { x: 690, y: y - 4, w: 110, h: 8, background: PAPER }),
    el(box, '', { x: 930, y: y - 4, w: 110, h: 8, background: PAPER }),
  ] as const
  tl.fromTo(
    way[0],
    { scaleX: 0, transformOrigin: '0% 50%' },
    { scaleX: 1, duration: 0.3 },
    start + 0.9,
  )
  tl.fromTo(
    way[1],
    { scaleX: 0, transformOrigin: '100% 50%' },
    { scaleX: 1, duration: 0.3 },
    start + 0.9,
  )
  const sign = el(box, '', { x: 790, y: y - 75, w: 150, h: 150, r: 40, zIndex: '2' })
  Object.assign(sign.style, { background: PAPER, color: '#17161f' })
  const [off, on] = [
    icon(sign, 'wifi-off', 84, { x: 33, y: 33 }),
    icon(sign, 'cloud', 88, { x: 31, y: 31 }),
  ]
  tl.set(on, { opacity: 0 }, 0)
  tl.fromTo(sign, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, start + 1)
  cue(start + 1.05, 'tick', { note: 50 })
  const top = { x: 790, y: 150, size: 116, color: PAPER }
  let t = say(film, box, 'No connection?|Tap anyway.', start + 0.4, { ...top, until: start + 3.3 })
  const TAP = start + 2
  phone.tap(PRAY, TAP)
  phone.change('today-offline-ticked', [PRAY], TAP, 'spiritual')
  phone.change('today-offline-ticked', [[0, 60, 390, 44]], TAP)
  // It waits at the end of the line.
  const wait = el(box, '', {
    x: 712,
    y: y - 32,
    w: 64,
    h: 64,
    r: 17,
    background: '#6a57a3',
    zIndex: '3',
  })
  tl.fromTo(wait, { scale: 0, x: -200 }, { scale: 1, x: 0, duration: 0.5, ease: 'out' }, t + 0.2)
  cue(t + 0.5, 'tick', { note: 62 })
  t = say(film, box, 'It’s kept on|your device first,', t, { ...top, until: t + 3 })
  const ON = t + 0.1
  tl.set(off, { opacity: 0 }, ON)
  tl.set(on, { opacity: 1 }, ON)
  // And with it the colour comes back.
  ground(film, box, '#58ce97', ON, { from: [865, 700] })
  tl.to(way, { background: '#0e2118', duration: 0.2 }, ON + 0.1)
  heading(film, 1, ON + 0.1, '#0e2118')

  tl.fromTo(sign, { scale: 1 }, { scale: 1.18, duration: 0.12, immediateRender: false }, ON)
  tl.to(
    sign,
    { scale: 1, background: '#17161f', color: '#58ce97', duration: 0.35, ease: 'pop' },
    ON + 0.12,
  )
  cue(ON, 'pop', { note: NOTE.financial })
  phone.change('today-4', [HEAD], ON + 0.1)
  tl.to(wait, { opacity: 0, duration: 0.05 }, ON + 0.55)
  const [px, py, pw, ph] = win.where(PRAY, ON)
  carry(film, box, '#6a57a3', [744, y], [px + pw / 2, py + ph / 2], ON + 0.5, 1, 190)
  win.change('desk-today-4', [PRAY], ON + 1.48, 'spiritual')
  win.change('desk-today-4', [DESK_HEAD], ON + 1.48)
  t = say(film, box, 'and syncs by itself|when it can.', t + 0.6, {
    ...{ ...top, color: '#0e2118', until: t + 3.9 },
  })
  clear(film, [phone.box, ...way, sign, win.box], t - 0.4)
  ground(film, box, '#e4f7ee', t - 0.15, { from: [960, 1070] })
  return t
}

/** One thing changed on two devices: the latest wins, field by field. A journal text keeps both. */
function both(film: Film, box: HTMLElement, start: number): number {
  const { tl, cue, W } = film
  const [Y, HIGH] = [400, 470]
  /** A task as an idea: two fields, not the app's own sheet. */
  const card = (x: number, name: string, time: string, glyph?: IconName, when = '') => {
    const base = el(box, '', { x, y: Y, w: 700, h: HIGH, r: 54, background: '#fff' })
    const row = (label: string, text: string, y: number) => {
      const bar = el(base, '', { x: 30, y, w: 640, h: 190, r: 36, background: 'var(--surface)' })
      words(bar, label, 42, { x: 36, y: 30, color: '#5d5b6b', letterSpacing: '-0.02em' })
      const value = words(bar, text, 72, { x: 36, y: 88, letterSpacing: '-0.035em' })
      return { bar, value: value.box }
    }
    const rows = [row('Name', name, 30), row('Time', time, 240)] as const
    if (glyph) {
      const sign = el(base, '', { x: 0, y: -130, w: 100, h: 100, r: 26, background: '#17161f' })
      icon(sign, glyph, 58, { x: 21, y: 21, color: '#fff' })
      const stamp = words(base, when, 60, { x: 128, y: -108, letterSpacing: '-0.03em' })
      rise(film, stamp.all, start + (when.endsWith('5') ? 2.7 : 1.5), { each: 0.04 })
    }
    return { base, rows }
  }
  const one = card(130, 'Buy running shoes', '10:00', 'smartphone', 'changed at 9:05')
  const two = card(1090, 'Buy running shoes', '10:00', 'monitor', 'changed at 9:02')
  for (const [i, { base }] of [one, two].entries()) {
    tl.fromTo(
      base,
      { y: 1000, rotate: i ? 5 : -5 },
      { y: 0, rotate: 0, duration: 0.6 },
      start + 0.05 + i * 0.1,
    )
    cue(start + 0.3 + i * 0.12, 'tick', { note: 60 + i * 4 })
  }
  const top = { x: 0, y: 110, w: W, align: 'center', size: 104 }
  let t = say(film, box, 'Changed on two devices?', start + 0.2, { ...top, until: start + 3.3 })

  /** Another value is written over the first. */
  const edit = (
    { bar, value }: { bar: HTMLElement; value: HTMLElement },
    text: string,
    at: number,
  ) => {
    tl.set(value, { opacity: 0 }, at)
    const { box: line } = typed(film, bar, text, at, {
      ...{ x: 36, y: 88, size: 72, long: 0.55, fontWeight: '700', letterSpacing: '-0.035em' },
    })
    tl.fromTo(line, { opacity: 0 }, { opacity: 1, duration: 0.01 }, at - 0.01)
    tl.set(line.children[1] as Element, { display: 'none' }, at + 0.9)
  }
  edit(two.rows[0], 'Buy new shoes', start + 0.95)
  edit(two.rows[1], '17:00', start + 1.6)
  edit(one.rows[0], 'Buy trail shoes', start + 2.2)

  // Together: from each field the change that came last.
  const JOIN = t + 0.1
  const win = card(610, 'Buy trail shoes', '17:00')
  tl.fromTo(
    win.base,
    { scale: 0, opacity: 0 },
    { scale: 1, opacity: 1, duration: 0.4, ease: 'pop' },
    JOIN + 0.55,
  )
  for (const [i, { bar }] of win.rows.entries()) {
    Object.assign(bar.style, { background: '#58ce97', color: '#0e2118' })
    // Which device it came from.
    const sign = el(bar, '', { x: 516, y: 45, w: 100, h: 100, r: 26, background: '#17161f' })
    icon(sign, i ? 'monitor' : 'smartphone', 58, { x: 21, y: 21, color: '#fff' })
    tl.fromTo(sign, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, JOIN + 1.4 + i * 0.5)
    cue(JOIN + 1.42 + i * 0.5, 'pop', { note: 64 + i * 8 })
  }
  for (const [i, { base }] of [one, two].entries()) {
    tl.to(base, { x: i ? -480 : 480, scale: 0.9, duration: 0.6, ease: 'glide' }, JOIN)
    tl.to(base, { opacity: 0, duration: 0.15, ease: 'none' }, JOIN + 0.55)
  }
  cue(JOIN, 'sweep', { long: 0.6, gain: 0.4 })
  cue(JOIN + 0.6, 'pop', { note: 67 })
  cue(JOIN + 0.68, 'pop', { note: 74 })
  t = say(film, box, 'The latest change wins, field by field.', t, { ...top, until: t + 3.8 })
  tl.to(win.base, { y: 1000, rotate: 4, duration: 0.5, ease: 'power2.in' }, t - 0.4)

  // Words of the journal are never thrown away.
  const pages = [268, 510].map((y, i) => {
    const page = cut(box, 'journal-two-versions-sheet', [24, y, 342, 158], {
      ...{ x: 130 + i * 850, y: 400, scale: 2.37, r: 18 },
    })
    page.style.boxShadow = '0 30px 70px rgb(23 22 31 / 0.14)'
    tl.fromTo(
      page,
      { y: 1000, rotate: i ? 6 : -6 },
      { y: 0, rotate: i ? 2 : -2, duration: 0.65 },
      t - 0.1 + i * 0.12,
    )
    cue(t + 0.2 + i * 0.12, 'tick', { note: 57 + i * 7 })
    return page
  })
  const from = t
  ground(film, box, '#e0dcec', t - 0.15, { from: [960, 640] })
  t = say(film, box, 'A journal text keeps both.', t, { ...top, until: t + 3.6 })
  const [a, b] = pages as [HTMLElement, HTMLElement]
  tl.to(a, { x: 330, rotate: -5, duration: 0.7, ease: 'glide' }, from + 1.7)
  tl.to(b, { x: -330, y: 60, rotate: 4, duration: 0.7, ease: 'glide' }, from + 1.7)
  cue(from + 2.2, 'thud', { gain: 0.5 })

  return t
}
