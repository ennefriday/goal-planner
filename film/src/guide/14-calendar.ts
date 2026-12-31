import { el, type Film, icon, NOTE, tap, words } from '../kit'
import { cut, photo, place } from '../photo'
import { caption, chapter, ground, heading, INTRO, note, phoneOn, say, windowOn } from './kit'

export const duration = 39
const MONTH = 'calendar-month'

/** The month that fills day by day, one day, one week, and a task that is carried to another day. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 14, duration, [330, 560])

  // The month builds itself out of the real days.
  const pink = ground(film, box, '#f5dce8', INTRO + 0.05)

  const by = 2.75
  const [gx, gy] = [790, 190]
  const grid = el(box, '', { x: gx, y: gy, transformOrigin: '0% 0%' })
  const days = Object.keys(photo(MONTH).at)
    .filter((key) => /December/.test(key))
    .map((key) => ({ key, n: Number(/(\d+) December/.exec(key)?.[1]), spot: place(MONTH, key) }))
  const letters = el(grid, '', { y: -25 * by, w: 374 * by, h: 20 * by, color: '#5d5b6b' })
  for (const [i, day] of [...'MTWTFSS'].entries())
    words(letters, day, 40, { x: i * 54 * by, w: 50 * by, align: 'center', letterSpacing: '0' })
  tl.fromTo(letters, { opacity: 0 }, { opacity: 1, duration: 0.3 }, INTRO + 0.5)

  const others: HTMLElement[] = [letters]
  for (const { key, n, spot } of days) {
    const [x, y, w, h] = spot
    const at = { x: (x - 8) * by, y: (y - 230.19) * by }
    const cell = el(grid, '', { ...at, w: w * by, h: h * by })
    const from = INTRO + 0.05 + n * 0.022
    tl.fromTo(cell, { y: 1000, rotate: 6 }, { y: 0, rotate: 0, duration: 0.65 }, from)
    if (n > 22) cut(cell, MONTH, key, { x: 0, y: 0, scale: by, r: 14 })
    else {
      const pale = el(cell, '', { inset: '0', r: 14 * by, background: 'var(--surface)' })
      words(pale, `${n}`, 43, { y: 30, w: w * by, align: 'center', letterSpacing: '-0.02em' })
      const full = cut(cell, MONTH, key, { x: 0, y: 0, scale: by, r: 14 })
      const done = INTRO + 1.15 + n * 0.085
      tl.fromTo(full, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, done)
      tl.fromTo(full, { scale: 0.86 }, { scale: 1, duration: 0.45, ease: 'pop' }, done)
      if (n % 2) cue(done, 'pop', { note: 50 + (n % 7) * 3 + Math.floor(n / 7) * 2, gain: 0.45 })
    }
    if (n < 23 || n > 27) others.push(cell)
  }
  const left = { x: 120, y: 330, size: 150 }
  let s = say(film, box, 'A month,|day by|day.', INTRO + 0.5, { ...left, until: INTRO + 3.6 })
  let t = s
  s = say(film, box, 'The darker,|the more|was done.', t, { ...left, size: 128, until: t + 3.4 })
  const legend = cut(box, MONTH, [172, 522, 212, 24], { x: 116, y: 790, scale: 2.9, r: 0 })
  legend.style.mixBlendMode = 'multiply'
  tl.fromTo(legend, { opacity: 0, x: -60 }, { opacity: 1, x: 0, duration: 0.5 }, t + 0.7)
  tl.to(legend, { opacity: 0, x: -60, duration: 0.3 }, s - 0.4)

  // Closer: this week, with today and what is due.
  t = s
  const zoom = 1.42
  heading(film, 0, t - 0.2)
  tl.to(others, { opacity: 0.16, duration: 0.4 }, t - 0.1)
  tl.to(
    grid,
    { x: 246 - gx, y: 430 - 201 * by * zoom - gy, scale: zoom, duration: 0.9, ease: 'glide' },
    t - 0.2,
  )
  cue(t - 0.2, 'sweep', { long: 0.9, gain: 0.4 })
  const today = 116 - 8
  s = caption(film, box, 'The ring is today.', t + 0.6, { size: 84, y: 760, until: t + 3 })

  const ring = [246 + today * by * zoom, 430 - 27 * by * zoom] as const
  const pulse = el(box, '', {
    ...{ x: ring[0] - 14, y: ring[1] - 14, w: 50 * by * zoom + 28, h: 54 * by * zoom + 28 },
    ...{ r: 14 * by * zoom + 14, border: '8px solid var(--ink)', opacity: '0', zIndex: '2' },
  })
  tl.fromTo(pulse, { scale: 1.25, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4 }, t + 0.8)
  tl.to(pulse, { scale: 0.96, opacity: 0, duration: 0.4 }, t + 1.6)
  cue(t + 0.85, 'pop', { note: NOTE.relationships })
  t = s
  s = caption(film, box, 'A small mark: something is due.', t, { size: 84, y: 760, until: t + 3 })
  for (const [i, x] of [957, 998].entries()) {
    const [mark, from] = [
      el(box, '', { x: x - 34, y: 458, w: 68, h: 68, r: 34, zIndex: '2' }),
      t + 0.5 + i * 0.4,
    ]
    mark.style.border = '7px solid var(--ink)'
    tl.fromTo(mark, { scale: 1.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3 }, from)
    tl.to(mark, { opacity: 0, duration: 0.2 }, from + 0.4)
    cue(from, 'tick', { note: 67 + i * 7 })
  }

  // The month lands on the phone, exactly where the app has it.
  t = s
  const phone = phoneOn(film, box, { x: 1130, y: 120, w: 600, at: t - 0.15 })
  phone.show(MONTH, 0)
  const lid = el(phone.glass, '', {
    ...{ x: 0, y: 200 * phone.scale, w: 390 * phone.scale, h: 318 * phone.scale },
    background: 'var(--bg)',
  })
  const [px, py] = phone.where([8, 230.19, 1, 1], t)
  tl.to(others, { opacity: 1, duration: 0.4 }, t - 0.1)
  tl.to(
    grid,
    { x: px - gx, y: py - gy, scale: phone.scale / by, duration: 0.9, ease: 'glide' },
    t - 0.15,
  )
  box.append(grid)
  tl.set([lid, grid], { opacity: 0 }, t + 0.8)
  heading(film, 1, t)
  tl.to(pink, { opacity: 0, duration: 0.4, ease: 'none' }, t + 0.1)

  s = say(film, box, 'Tap a day|to see what|it holds.', t + 0.3, { ...left, until: t + 3.6 })
  phone.tap([116, 462, 50, 54], t + 1.5)
  phone.show('calendar-day', t + 1.65)
  phone.scroll(155, t + 1.95, 0.7)
  t = s
  phone.near([0, 610, 390, 200], t - 0.4, { zoom: 1.5, to: [530, 560], long: 0.8 })
  const holds: [text: string, y: number][] = [
    ['A task', 648],
    ['A goal’s last day', 711],
    ['The habits', 767],
  ]
  for (const [i, [text, y]] of holds.entries())
    note(film, box, text, [975, 560 + (y - 710) * phone.scale * 1.5], t + 0.3 + i * 0.4, t + 4, {
      ...{ side: 'right', long: 110, size: 100 },
    })
  s = t + 4
  computer(film, box, phone, s)
}

/** A week on the phone becomes the week on the computer. */
function computer(film: Film, box: HTMLElement, phone: ReturnType<typeof phoneOn>, start: number) {
  const { tl, cue, H } = film
  let s = start
  phone.move(s - 0.35, { x: 170, y: 120, long: 0.7 })
  heading(film, 0, s - 0.35)
  phone.scroll(0, s - 0.35, 0.5)
  phone.tap([200, 86, 174, 48], s + 0.5)
  phone.show('calendar-week', s + 0.62)
  ground(film, box, '#c2256e', s + 0.52, { from: [560, 285] })

  say(film, box, 'Or a week.', s + 0.55, {
    x: 860,
    y: 400,
    size: 170,
    color: '#fff',
    until: s + 2.9,
  })
  s += 2.6

  // The seven days grow into seven columns.
  const win = windowOn(film, box, { x: 200, y: 120, w: 1520 })
  win.show('desk-calendar-week', 0)
  tl.set(win.box, { opacity: 0 }, 0)
  const flying = [8, 62, 116, 170, 224, 278, 332].map((x, i) => {
    const [to, y] = win.where([280 + i * 132.5, 180, 125, 67], 0)
    return phone.take(box, [x, 230.19, 50, 54], s + i * 0.03, {
      ...{ x: to + 40, y: y + 2, by: 1.5, r: 14, long: 0.6 },
    })
  })
  tl.to(phone.box, { y: H, rotate: -6, duration: 0.5, ease: 'power2.in' }, s + 0.05)
  tl.fromTo(win.box, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'none' }, s + 0.45)
  tl.to(flying, { opacity: 0, duration: 0.15, ease: 'none' }, s + 0.62)
  heading(film, 0, s + 0.3)
  s = caption(film, box, 'On a computer, the whole week side by side.', s + 0.8, {
    until: s + 4.4,
  })

  // A task is carried from Sunday to Friday, as the app shows it.
  const on = (x: number, y: number, w: number, h: number, look = {}) =>
    el(win.glass, '', { ...sized(win.scale, x, y, w, h), ...look })
  const near = { zoom: 1.85, to: [1290, 500] as [number, number] }
  win.near([806, 176, 394, 330], s - 0.3, near)
  const [FRI, SUN] = [810, 1075]
  const GRAB = s + 1.1
  const DROP = GRAB + 1.5
  const UNDO = DROP + 2.3
  const past = on(276, 176, 398, 604, { background: '#fff' })
  const target = on(FRI - 4, 176, 133, 604, { background: '#f3f3f6', mixBlendMode: 'multiply' })
  for (const [node, dim, from] of [
    [past, 0.65, GRAB + 0.4],
    [target, 1, GRAB + 0.95],
  ] as const) {
    tl.fromTo(node, { opacity: 0 }, { opacity: dim, duration: 0.16, ease: 'none' }, from)
    tl.to(node, { opacity: 0, duration: 0.16, ease: 'none' }, DROP)
  }

  /** What stands in a column under its day, and moves when a task comes or goes. */
  const column = (x: number, y: number) => {
    on(x - 3, 250, 131, 250, { background: '#fff' })
    return cut(win.glass, 'desk-calendar-week', [x, y, 125, 92], { scale: win.scale, r: 0 })
  }
  const friday = column(FRI, 253)
  const sunday = column(SUN, 371)
  const card = cut(win.glass, 'desk-calendar-week', [SUN, 253, 125, 113], {
    scale: win.scale,
    r: 14,
  })
  const step = 118.5 * win.scale
  const across = (FRI - SUN) * win.scale
  // The mark of what is due goes along.
  const dot = [on(SUN + 58.5, 231, 8, 8), on(FRI + 58.5, 231, 8, 8)] as const
  for (const [i, node] of dot.entries())
    Object.assign(node.style, { background: i ? '#f4614e' : '#f3f3f6', borderRadius: '3px' })
  tl.set(dot, { opacity: 0 }, 0)
  const head = cut(win.glass, 'desk-calendar-week', [FRI, 180, 125, 67], {
    scale: win.scale,
    r: 14,
  })
  head.style.outline = '4px solid var(--ink)'
  head.style.outlineOffset = '3px'
  tl.fromTo(head, { opacity: 0, scale: 1 }, { opacity: 1, scale: 1.1, duration: 0.2 }, GRAB + 0.95)
  tl.to(head, { opacity: 0, scale: 1, duration: 0.15 }, DROP)

  const go = (at: number, there: boolean) => {
    const long = { duration: 0.35 }
    tl.to(friday, { y: there ? step : 0, ...long }, at)
    tl.to(sunday, { y: there ? -step : 0, ...long }, at)
    tl.set(dot, { opacity: there ? 1 : 0 }, at + 0.05)
  }
  tl.to(card, { opacity: 0.35, duration: 0.12 }, GRAB + 0.1)
  tl.to(card, { opacity: 0, duration: 0.08 }, DROP - 0.02)
  tl.set(card, { x: across }, DROP + 0.07)
  tl.fromTo(
    card,
    { scale: 0.94 },
    { scale: 1, opacity: 1, duration: 0.4, ease: 'pop', immediateRender: false },
    DROP + 0.08,
  )
  go(DROP, true)
  cue(DROP + 0.05, 'pop', { note: NOTE.health })

  // The pointer, and what the app hangs on it.
  const pointer = el(win.glass, '', { zIndex: '3' })
  const label = el(pointer, '', {
    background: '#17161f',
    color: '#fff',
    ...sized(win.scale, -78, -66, 156, 48),
  })
  label.style.borderRadius = `${14 * win.scale}px`
  const line = { w: 156 * win.scale, align: 'center', letterSpacing: '-0.01em' }
  const [title, where] = [
    words(label, 'Long run by the river', 14 * win.scale, { ...line, y: 8 * win.scale }),
    words(label, 'Drop it on a day', 13.5 * win.scale, { ...line, y: 26 * win.scale }),
  ]
  const there = words(label, 'To Friday', 13.5 * win.scale, { ...line, y: 26 * win.scale })
  for (const { box: text } of [title, where, there]) text.style.fontWeight = '600'
  title.box.style.fontWeight = '700'
  tl.fromTo(
    label,
    { opacity: 0, scale: 0.6 },
    { opacity: 1, scale: 1, duration: 0.25, ease: 'pop' },
    GRAB + 0.12,
  )
  tl.set(there.box, { opacity: 0 }, 0)
  tl.set(where.box, { opacity: 0 }, GRAB + 0.95)
  tl.set(there.box, { opacity: 1 }, GRAB + 0.95)
  tl.to(label, { opacity: 0, duration: 0.08 }, DROP)
  const arrow = icon(pointer, 'mouse-pointer-2', 34 * win.scale, { x: -4, y: -4 })
  Object.assign(arrow.style, { fill: '#17161f', stroke: '#fff', strokeWidth: '1.6' })
  const spot = (x: number, y: number) => ({ x: x * win.scale, y: y * win.scale })
  tl.fromTo(
    pointer,
    spot(1010, 620),
    { ...spot(1138, 330), duration: 0.8, ease: 'glide' },
    GRAB - 0.85,
  )
  tl.fromTo(pointer, { opacity: 0 }, { opacity: 1, duration: 0.2 }, GRAB - 0.85)
  cue(GRAB, 'tap')
  tl.to(pointer, { ...spot(878, 345), duration: 1, ease: 'glide' }, GRAB + 0.22)
  cue(GRAB + 0.25, 'sweep', { long: 0.9, gain: 0.4 })
  tl.to(pointer, { opacity: 0, duration: 0.2 }, DROP + 0.5)
  caption(film, box, 'Drag a task to another day.', s, { until: DROP + 0.1, size: 76 })

  // The app's own message, with the way back.
  const toast = el(box, '', { x: 545, y: 890, w: 830, h: 124, r: 38 })
  Object.assign(toast.style, { background: '#17161f', color: '#fff' })
  words(toast, 'Moved to Friday', 60, { x: 48, y: 32, letterSpacing: '-0.02em' })
  words(toast, 'Undo', 60, { x: 642, y: 32, fontWeight: '800', letterSpacing: '-0.02em' })
  tl.fromTo(toast, { y: 220 }, { y: 0, duration: 0.45 }, DROP + 0.15)
  tl.to(toast, { y: 220, duration: 0.3, ease: 'power2.in' }, UNDO + 0.12)
  tap(film, toast, 712, 62, UNDO, 120)
  tl.to(card, { opacity: 0, duration: 0.08 }, UNDO + 0.1)
  tl.set(card, { x: 0 }, UNDO + 0.2)
  tl.to(card, { opacity: 1, duration: 0.15 }, UNDO + 0.24)
  go(UNDO + 0.12, false)
  cue(UNDO + 0.3, 'tick', { note: 60 })
  s = caption(film, box, 'Undo brings it back.', UNDO + 0.4, { size: 76 })

  // On to the next place in the menu.
  win.near('tab:Progress', s - 0.4, { zoom: 2, to: [330, 560] })
  win.tap('tab:Progress', s + 0.75)
}
const sized = (by: number, x: number, y: number, w: number, h: number) => ({
  ...{ x: x * by, y: y * by, w: w * by, h: h * by },
})
