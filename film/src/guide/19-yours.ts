import type { IconName } from '../icons'
import { type Area, door, el, type Film, icon, NOTE, rise, tap, tile, words } from '../kit'
import { cut } from '../photo'

import { chapter, clear, count, ground, heading, INTRO, phoneOn, say, windowOn } from './kit'

export const duration = 39.6
const DARK = '#121118'
const TINT = '#e0dcec'

/** What is up to you: light or dark, your week, your areas, your things. */
export function build(film: Film) {
  const box = chapter(film, 19, duration, [960, 340])
  let t = lights(film, box)
  t = week(film, t)
  t = areas(film, t)
  t = things(film, t)
  mine(film, t)
}

/** An edge goes through the picture, and behind it is night. */
function lights(film: Film, day: HTMLElement): number {
  const { tl, cue, W } = film
  const night = el(day, '', { inset: '0', background: DARK, color: '#f4f3f8' })
  const at = INTRO - 0.05
  const place = { x: 800, y: 170, w: 1360 }
  const [light, dark] = [
    windowOn(film, day, { ...place, at }),
    windowOn(film, night, { ...place, at }),
  ]

  light.show('desk-today', 0)
  dark.show('desk-today-dark', 0)
  const frame = dark.box.firstElementChild as HTMLElement
  frame.style.background = '#302e3c'
  const look = { y: 330, size: 300, x: 104, until: null }
  say(film, day, 'Light', at + 0.4, look)
  say(film, night, 'Dark', at, look)
  say(film, day, 'by day,', at + 0.9, { ...look, y: 680, size: 120 })
  say(film, night, 'by night,', at, { ...look, y: 680, size: 120 })
  day.append(night)

  const [GO, LONG] = [at + 2.3, 1.8]
  const edge = { left: W + 140 }
  const lamp = el(day, '', { x: -75, y: 465, w: 150, h: 150, r: 40, background: '#17161f' })
  Object.assign(lamp.style, { color: '#fff', zIndex: '3' })
  const line = el(day, '', { x: -4, y: 0, w: 8, h: 1080, background: '#17161f', zIndex: '2' })
  icon(lamp, 'moon', 84, { x: 33, y: 33 })
  tl.to(edge, { left: -140, duration: LONG, ease: 'power1.inOut' }, GO)
  film.onFrame.push(() => {
    night.style.clipPath = `inset(0px 0px 0px ${Math.max(0, edge.left)}px)`
    for (const part of [lamp, line]) part.style.transform = `translateX(${edge.left}px)`
  })
  cue(GO, 'whoosh', { long: LONG, gain: 0.6, pan: 0.5 })
  cue(GO + LONG - 0.4, 'pop', { note: 57 })
  heading(film, 0, GO + 0.1)
  // The phone as well, and then the third way.
  const LAST = GO + LONG + 0.3
  const phone = phoneOn(film, night, { x: 1330, y: 210, w: 440, at: LAST })
  phone.show('today-3-dark', 0)
  phone.box.style.background = '#302e3c'
  const end = say(film, night, 'or as your|device does.', LAST, {
    ...{ x: 112, y: 840, size: 84, until: LAST + 2.9 },
  })
  return end
}

/** The first day of the week, and when a day ends. */
function week(film: Film, s: number): number {
  const { tl, cue } = film
  const box = door(film, null, s - 0.2, 90, [560, 870])
  box.style.background = TINT
  heading(film, 1, s + 0.2)
  const [size, step] = [210, 240]
  const [x, y] = [130, 520]
  for (const [i, letter] of ['M', 'T', 'W', 'T', 'F', 'S', 'S'].entries()) {
    const day = el(box, '', { x: x + i * step, y, w: size, h: size, r: 44 })
    const last = i === 6
    Object.assign(
      day.style,
      last ? { background: '#17161f', color: '#fff', zIndex: '2' } : { background: '#fff' },
    )
    words(day, letter, 110, { y: 50, w: size, align: 'center', fontWeight: '800' })
    tl.fromTo(day, { y: 900 }, { y: 0, duration: 0.55 }, s + 0.1 + i * 0.05)
    const JUMP = s + 1.9
    // Sunday jumps to the front, the others make room.
    if (last) {
      tl.to(day, { x: -6 * step, duration: 0.7, ease: 'glide' }, JUMP)
      tl.to(day, { y: 270, duration: 0.35, ease: 'power2.out' }, JUMP)
      tl.to(day, { y: 0, duration: 0.35, ease: 'power2.in' }, JUMP + 0.35)
      cue(JUMP, 'whoosh', { long: 0.6, gain: 0.45 })
      cue(JUMP + 0.7, 'thud', { gain: 0.6 })
    } else tl.to(day, { x: step, duration: 0.5, ease: 'glide' }, JUMP + 0.12 + (5 - i) * 0.03)
    tl.to(day, { y: 900, duration: 0.45, ease: 'power2.in' }, s + 3.55 + i * 0.02)
    cue(s + 0.3 + i * 0.05, 'tick', { note: 60 + i * 2, gain: 0.35 })
  }
  let t = say(film, box, 'Your week starts on|Monday, or on Sunday.', s + 0.1, {
    ...{ x: 120, y: 180, size: 130, until: s + 4 },
  })

  // Two days and the border between them.
  const [top, high, zero, hour] = [640, 300, 760, 170]
  const before = el(box, '', { x: 0, y: top, w: 1920, h: high, background: 'var(--area)' })
  before.dataset.area = 'spiritual'
  before.style.color = '#fff'
  const after = el(box, '', { x: zero, y: top, w: 1920, h: high, background: '#fff' })
  const names = [
    words(before, 'Tuesday', 100, { x: 120, y: 95, fontWeight: '800', letterSpacing: '-0.05em' }),
    words(after, 'Wednesday', 100, { x: 560, y: 95, fontWeight: '800', letterSpacing: '-0.05em' }),
  ]
  tl.fromTo([before, after], { y: 700 }, { y: 0, duration: 0.6, stagger: 0.06 }, t - 0.1)
  const clock = words(after, '0:00', 74, {
    x: -150,
    y: -104,
    w: 300,
    align: 'center',
    fontWeight: '800',
  })
  const MOVE = t + 1.9
  tl.to(after, { x: 3 * hour, duration: 1.1, ease: 'glide' }, MOVE)
  const face = clock.all[0]
  if (face)
    film.onFrame.push((time) => {
      if (time < MOVE - 0.1) face.textContent = 'Midnight'
      else {
        const k = Math.min(1, Math.max(0, (time - MOVE) / 1.1))
        const smooth = k * k * (3 - 2 * k)
        face.textContent = time < MOVE ? 'Midnight' : `${Math.round(smooth * 3)}:00`
      }
    })
  tl.to(names[1]?.box ?? after, { x: -480, duration: 1.1, ease: 'glide' }, MOVE)
  cue(MOVE, 'sweep', { long: 1, gain: 0.5 })
  const tick = el(box, '', {
    x: zero + hour * 0.5 - 20,
    y: top + 85,
    w: 130,
    h: 130,
    r: 34,
    background: TINT,
  })
  tick.style.color = '#3d2587'
  icon(tick, 'check', 84, { x: 23, y: 23, strokeWidth: '3' })
  tl.fromTo(tick, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, t + 0.95)
  cue(t + 0.97, 'pop', { note: NOTE.spiritual + 12 })
  t = say(film, box, 'Up late? Your day|can end later.', t + 0.1, {
    ...{ x: 120, y: 180, size: 130, until: t + 4.5 },
  })
  return t
}

/** The ten areas, and one more. */
function areas(film: Film, s: number): number {
  const { tl, cue } = film
  const box = door(film, 'spiritual', s - 0.25, 90, [900, 700])
  box.style.background = DARK
  heading(film, 1, s - 0.1, '#f4f3f8')
  const all: [area: Area, glyph: IconName][] = [
    ['health', 'heart-pulse'],
    ['education', 'graduation-cap'],
    ['career', 'briefcase'],
    ['business', 'store'],
    ['financial', 'wallet'],
    ['relationships', 'users'],
    ['spiritual', 'flame'],
    ['mental', 'brain'],
    ['personal', 'user'],
    ['others', 'shapes'],
  ]
  const [size, step] = [260, 284]
  const nodes: HTMLElement[] = []
  const put = (area: Area, glyph: IconName, c: number, r: number, at: number, name?: string) => {
    const one = tile(
      box,
      area,
      { x: 120 + c * step, y: 430 + r * step, w: size, h: size },
      { name },
    )
    one.tick.style.opacity = '0'
    for (const node of [one.solid, one.on]) node.style.opacity = '1'
    icon(one.on, glyph, 96, name ? { x: 26, y: 28 } : { x: 82, y: 82 })
    tl.fromTo(
      one.box,
      { scale: 0, rotate: -8 },
      { scale: 1, rotate: 0, duration: 0.45, ease: 'pop' },
      at,
    )
    cue(at, 'pop', { note: NOTE[area], gain: name ? 1.1 : 0.5 })
    nodes.push(one.box)
  }
  for (const [i, [area, glyph]] of all.entries())
    put(area, glyph, i % 5, Math.floor(i / 5), s + 0.15 + i * 0.07)
  say(film, box, 'Ten parts of life,', s + 0.1, { x: 120, y: 130, size: 130, until: s + 4.4 })
  say(film, box, 'and your own.', s + 1.5, { x: 120, y: 260, size: 130, until: s + 4.4 })
  put('financial', 'sprout', 5, 0, s + 2, 'Garden')
  tl.to(nodes, { scale: 0, duration: 0.3, ease: 'power2.in', stagger: 0.02 }, s + 4)
  return s + 4.35
}

/** The trash, the export and the end of an account. */
function things(film: Film, s: number): number {
  const { tl, cue } = film
  const box = door(film, null, s - 0.25, 90, [1000, 560])
  box.style.background = TINT
  heading(film, 1, s - 0.1, '#17161f')
  const phone = phoneOn(film, box, { x: 1180, y: 120, w: 580, at: s - 0.1 })
  phone.show('trash', 0)
  const left = { x: 120, y: 260, size: 140 }
  // Thirty days to change one's mind.
  const days = el(box, '', { x: 112, y: 560, w: 900, fontSize: '380px', fontWeight: '800' })
  days.style.letterSpacing = '-0.07em'
  count(film, days, 0, 30, s + 0.6, 1.1)
  tl.fromTo(days, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, s + 0.55)
  const unit = words(box, 'days', 130, {
    x: 590,
    y: 775,
    fontWeight: '800',
    letterSpacing: '-0.05em',
  })
  rise(film, unit.all, s + 0.8)
  for (let i = 0; i < 6; i++) cue(s + 0.65 + i * 0.14, 'tick', { note: 57 + i * 2, gain: 0.5 })
  let t = say(film, box, 'What you delete|can come back for', s + 0.1, {
    ...left,
    size: 112,
    until: s + 4,
  })
  const row: [number, number, number, number] = [16, 436, 358, 61]
  phone.lift(row, s + 1.7, s + 3.6, { by: 1.18, dx: -50 })
  phone.tap([300, 452, 60, 30], s + 2.6)
  tl.to([days, unit.box], { opacity: 0, y: -60, duration: 0.3, ease: 'power2.in' }, t - 0.4)

  // Everything in two files: the app's own button, and what comes out of it.
  tl.to(phone.box, { y: 1700, duration: 0.45, ease: 'power2.in' }, t - 0.4)
  ground(film, box, '#3d2587', t - 0.25, { from: [1470, 500] })
  heading(film, 1, t - 0.1, '#fff')
  const PRESS = t + 1.15
  const plate = el(box, '', { x: 390, y: 325, w: 1140, h: 440, r: 60, background: '#fff' })
  cut(plate, 'settings-data', [16, 143, 358, 122], { x: 34, y: 42, scale: 3, r: 0 })
  tl.fromTo(plate, { y: 900, rotate: 3 }, { y: 0, rotate: 0, duration: 0.6 }, t - 0.1)
  tap(film, plate, 570, 322, PRESS, 160)
  const files: [title: string, glyph: IconName][] = [
    ['Everything', 'archive'],
    ['The journal, as text', 'file-text'],
  ]
  const sheets = files.map(([title, glyph], i) => {
    const file = el(box, '', { x: 100 + i * 880, y: 820, w: 840, h: 170, r: 44 })
    Object.assign(file.style, { background: '#fff', color: '#3d2587' })
    icon(file, glyph, 84, { x: 46, y: 43 })
    words(file, title, 68, { x: 172, y: 52, letterSpacing: '-0.03em' })
    const at = PRESS + 0.2 + i * 0.22
    const start = { x: i ? -440 : 440, y: -290, scale: 0.2, opacity: 0 }
    tl.fromTo(file, start, { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.6, ease: 'glide' }, at)
    cue(at + 0.5, 'pop', { note: 60 + i * 7 })
    return file
  })
  box.append(plate)
  t = say(film, box, 'Take it all with you.', t, {
    ...{ x: 0, y: 150, w: 1920, align: 'center', size: 130, color: '#fff', until: t + 4 },
  })
  tl.to([plate, ...sheets], { y: 1000, duration: 0.4, ease: 'power2.in', stagger: 0.04 }, t - 0.45)

  // And if it ends, all of it goes.
  ground(film, box, TINT, t - 0.2, { from: [960, 1070] })
  heading(film, 0, t - 0.1, '#17161f')
  const last = phoneOn(film, box, { x: 1180, y: 120, w: 580, at: t - 0.15 })
  last.show('settings-account', 0)
  last.near([0, 474, 390, 370], t + 0.55, { zoom: 1.25, to: [1410, 610], long: 0.8 })
  last.show('delete-account', t + 0.95, 'sheet')
  last.lift([24, 606, 342, 90], t + 1.6, t + 2.7, { by: 1.12, dx: -20 })
  last.lift('button:Email me a code instead', t + 2.5, t + 3.6, { by: 1.12, dx: -20 })
  t = say(film, box, 'Or delete|it all.', t, { ...left, until: t + 4.7 })
  say(film, box, 'With your password or a code. Everything goes, here and on our server.', t - 4, {
    ...{ x: 124, y: 610, w: 820, size: 59, until: t },
  })
  clear(film, [last.box], t - 0.4)
  return t
}

/** Nobody else. */
function mine(film: Film, s: number) {
  const { tl, cue, W, H } = film
  const box = door(film, 'spiritual', s - 0.25, 90, [960, 700])
  heading(film, 0, s - 0.2)
  // A ring of tiles closes around what is yours.
  const size = 180
  const ring = el(box, '', { inset: '0' })
  tl.fromTo(ring, { scale: 1.08 }, { scale: 1, duration: 4.6, ease: 'none' }, s)

  const shades = ['#6a57a3', '#8f7cc9', '#5a4596', '#4b329a']
  for (let c = 0; c < 10; c++)
    for (let r = 0; r < 6; r++) {
      const [x, y] = [c * (size + 14) - 3, r * (size + 14) - 35]
      const far = Math.hypot(x + size / 2 - W / 2, (y + size / 2 - H / 2) * 1.3)
      if (c > 1 && c < 8 && r > 0 && r < 5) continue
      const brick = el(ring, '', { x, y, w: size, h: size, r: 32 })
      brick.style.background = shades[(c * 3 + r * 5) % 4] ?? '#6a57a3'
      const at = s + 0.3 + (1300 - far) / 1600
      tl.fromTo(brick, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, at)
      if ((c + r) % 4 === 0) cue(at, 'tick', { note: 57 + ((c + r) % 5) * 3, gain: 0.35 })
    }
  const sign = el(box, '', { x: 870, y: 250, w: 180, h: 180, r: 46, background: '#fff' })
  sign.style.color = '#3d2587'
  icon(sign, 'lock', 104, { x: 38, y: 36 })
  tl.fromTo(
    sign,
    { scale: 0, rotate: 14 },
    { scale: 1, rotate: 0, duration: 0.45, ease: 'pop' },
    s + 0.9,
  )
  cue(s + 0.95, 'thud')
  say(film, box, 'No other user can|reach what’s yours.', s + 1, {
    ...{ x: 0, y: 500, w: W, align: 'center', size: 124, until: null },
  })
  tl.to(sign, { scale: 1.06, duration: 1.6, ease: 'none' }, s + 1.5)
}
