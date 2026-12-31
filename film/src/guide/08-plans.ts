import { type Film, fill, leave, rise, words } from '../kit'
import { card, chapter, clear, count, float, INTRO, link, mark, phoneOn, pop, say } from './kit'

export const duration = 38.4

/** A path with stops that ends at the goal, three ways to see it, and that nobody has to have one. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 8, duration, [1297, 755])
  float(film, box)

  // The goal first, and then a line that leads to it.
  let t = INTRO + 0.1
  const Y = 790
  const goal = card(
    box,
    'health',
    { x: 1400, y: Y - 150, w: 400, h: 300 },
    { kind: 'Goal', name: 'Run 10 km', glyph: 'flag', size: 68 },
  )
  pop(film, goal.box, t + 0.15, 69)
  const big = { x: 116, y: 190, size: 200 }
  let s = say(film, box, 'A goal|says what.', t, { ...big, until: t + 2.3 })
  const path = link(film, box, [-40, Y], [1400, Y], s + 0.1, {
    ...{ long: 1.1, thick: 12, colour: 'var(--line)', ease: 'glide' },
  })
  cue(s + 0.1, 'rise', { long: 1, gain: 0.5 })
  t = say(film, box, 'A plan|says how.', s, { ...big, until: s + 2.4 })

  // The stops, and how far it has come.
  s = say(film, box, 'Milestones are the|stops on the way.', t, {
    ...{ x: 116, y: 220, size: 150, until: t + 4 },
  })
  const stops = [
    ['3 km', 250],
    ['5 km', 555],
    ['8 km', 860],
    ['Race day', 1165],
  ] as const
  const done = link(film, box, [-40, Y], [860, Y], t + 1.5, {
    ...{ long: 1.4, thick: 12, colour: '#f4614e', ease: 'power1.inOut' },
  })
  const R = 50
  const marks = stops.map(([name, x], i) => {
    const one = mark(film, box, [x, Y], R, 'health')
    pop(film, one.box, t + 0.3 + i * 0.16, 64 + i * 3)
    const label = words(box, name, 56, { x: x - 200, y: Y + 82, w: 400, align: 'center' })
    rise(film, label.all, t + 0.42 + i * 0.16)
    leave(film, label.all, s - 0.4)
    if (i < 2) {
      one.done(t + 1.95 + i * 0.5)
      cue(t + 1.95 + i * 0.5, 'pop', { note: 69 + i * 3 })
    }
    if (i === 2) one.fill(0.66, t + 2.8, 0.5)
    return one
  })

  // The same path in the app: the drawn stops go to their places on the phone.
  t = s
  const phone = phoneOn(film, box, { x: 1130, y: 120, w: 640, at: t - 0.35 })
  phone.show('plan-timeline', 0)
  tl.to([path, done], { opacity: 0, duration: 0.25, ease: 'none' }, t - 0.3)
  tl.to(goal.box, { y: 700, rotate: 6, duration: 0.45, ease: 'power2.in' }, t - 0.4)
  for (const [i, one] of marks.entries()) {
    const [x, y, w] = phone.where([79.6, [365, 435, 545, 615][i] ?? 0, 28, 0], t)
    const at = { x: x + w / 2 - (stops[i]?.[1] ?? 0), y: y - Y, scale: w / (2 * R) }
    tl.to(one.box, { ...at, duration: 0.7, ease: 'glide' }, t - 0.3 + i * 0.04)
    if (i === 2) one.fill(0, t - 0.1, 0.4)
    tl.to(one.box, { opacity: 0, duration: 0.05, ease: 'none' }, t + 0.56)
  }
  const left = { x: 116, y: 390, size: 170 }
  t = say(film, box, 'A few words|on how, and|the dates.', t + 0.35, {
    ...{ ...left, y: 320, size: 138, until: t + 3.5 },
  })
  phone.lift([8, 136, 374, 56], s + 1.1, t - 0.3, { by: 1.14, dx: -40, r: 14 })
  phone.near([16, 260, 358, 400], t - 0.2, { zoom: 1.5, to: [1400, 560], long: 0.8 })
  s = say(film, box, 'See it|by date.', t, { ...left, until: t + 2.4 })
  phone.tap([274, 278, 88, 40], s - 0.35)
  phone.show('plan-progress', s - 0.15)
  phone.near([16, 380, 358, 290], s - 0.1, { zoom: 1.5, to: [1400, 540], long: 0.7 })
  t = say(film, box, 'By how|far it is.', s + 0.1, { ...left, until: s + 2.4 })
  phone.tap([24, 320, 110, 40], t - 0.35)
  phone.show('plan-list', t - 0.15)
  phone.near([16, 160, 358, 460], t - 0.1, { zoom: 1.35, to: [1400, 545], long: 0.7 })
  s = say(film, box, 'Or as|a list.', t + 0.1, { ...left, until: t + 2.6 })

  // One stop, very large: its tasks fill it.
  t = s
  const [mx, my, mw] = phone.seen([16, 290, 28, 0], t)
  const [cx, cy, cr] = [500, 580, 330]
  const one = mark(film, box, [cx, cy], cr, 'health')
  one.fill(0.665, 0, 0.01)
  tl.fromTo(one.box, { opacity: 0 }, { opacity: 1, duration: 0.05, ease: 'none' }, t - 0.4)
  tl.fromTo(
    one.box,
    { x: mx + mw / 2 - cx, y: my - cy, scale: mw / (2 * cr) },
    { x: 0, y: 0, scale: 1, duration: 0.85, ease: 'glide' },
    t - 0.4,
  )
  cue(t - 0.4, 'whoosh', { long: 0.7, gain: 0.6 })
  phone.move(t - 0.4, { x: 1300, y: 1400, zoom: 1.2, turn: 8, long: 0.7 })
  const number = words(box, '67%', 190, {
    ...{ x: cx - cr, y: cy - 100, w: cr * 2, align: 'center', color: '#27100c' },
    ...{ fontWeight: '800', letterSpacing: '-0.06em' },
  })
  rise(film, number.all, t + 0.35)
  const right = { x: 990, y: 140, size: 132 }
  s = say(film, box, 'Its tasks|fill it.', t + 0.3, { ...right, until: t + 4.1 })
  const tasks = ['Run 6 km', 'Run 7 km', 'Long run by the river'].map((name, i) => {
    const at = { x: 990, y: 470 + i * 166, w: 800, h: 142 }
    const task = card(box, 'health', at, { name, ring: true, size: 54 })
    const from = t + 0.6 + i * 0.12
    tl.fromTo(task.box, { x: 1000 }, { x: 0, duration: 0.6 }, from)
    cue(from + 0.1, 'tick', { note: 64 + i * 3, gain: 0.6, pan: 0.5 })
    return task
  })
  for (const task of tasks.slice(0, 2)) fill(film, task, 0, true)
  const LAST = t + 2.35
  const last = tasks[2]
  if (last) fill(film, last, LAST)
  one.fill(1, LAST + 0.1, 0.7)
  const [shown] = number.all
  if (shown) count(film, shown, 67, 100, LAST + 0.1, 0.8, (n) => `${Math.round(n)}%`)
  leave(film, number.all, LAST + 1)
  one.done(LAST + 1.25)
  cue(LAST + 1.25, 'shine')

  // Without tasks it is a tick, or a number set by hand.
  t = s
  clear(film, [...tasks.map((task) => task.box)], t - 0.3)
  one.undo(t)
  one.fill(0, t - 0.05, 0.5)
  const own = words(box, '0%', 190, {
    ...{ x: cx - cr, y: cy - 100, w: cr * 2, align: 'center', color: '#27100c' },
    ...{ fontWeight: '800', letterSpacing: '-0.06em' },
  })
  rise(film, own.all, t + 0.3)
  s = say(film, box, 'No tasks?|Set it by hand,|or just tick it.', t + 0.2, {
    ...{ ...right, y: 340, size: 118, until: t + 4.2 },
  })
  const [set] = own.all
  const steps = [0, 25, 40, 60]
  for (const [i, n] of steps.entries()) {
    if (i === 0) continue
    one.fill(n / 100, t + 0.7 + i * 0.42, 0.35)
    cue(t + 0.7 + i * 0.42, 'tick', { note: 60 + i * 3, gain: 0.7 })
  }
  const first = t + 0.8
  film.onFrame.push((time) => {
    const i = Math.max(0, Math.min(3, Math.floor((time - first) / 0.42)))
    if (set) set.textContent = `${steps[i]}%`
  })
  leave(film, own.all, t + 2.7)
  one.fill(1, t + 2.95, 0.3)
  one.done(t + 3.05)
  cue(t + 3.05, 'pop', { note: 69 })

  // The chain, and what it is without its middle.
  t = s
  const [w, h, y] = [390, 230, 630]
  const xs = [78, 536, 994, 1452]
  const chain = (
    [
      ['Goal', 'Run 10 km', 'flag'],
      ['Plan', 'Train', 'map'],
      ['Milestone', 'Run 8 km', 'milestone'],
      ['Task', 'Buy shoes', 'circle-check'],
    ] as const
  ).map(([kind, name, glyph], i) => {
    const x = xs[i] ?? 0
    return card(box, 'health', { x, y, w, h }, { kind, name, glyph, size: 62 })
  })
  const [goalCard, plan, stop, task] = chain
  if (!goalCard || !plan || !stop || !task) return
  tl.to(
    one.box,
    {
      x: xs[2] ? xs[2] + w / 2 - cx : 0,
      y: y + h / 2 - cy,
      scale: 0.3,
      duration: 0.5,
      ease: 'glide',
    },
    t - 0.35,
  )
  tl.to(one.box, { opacity: 0, duration: 0.1, ease: 'none' }, t + 0.1)
  pop(film, stop.box, t - 0.05, 64)
  pop(film, plan.box, t + 0.1, 62)
  pop(film, goalCard.box, t + 0.25, 69)
  pop(film, task.box, t + 0.25, 67)
  const lines = [0, 1, 2].map((i) =>
    link(film, box, [(xs[i] ?? 0) + w, y + h / 2], [xs[i + 1] ?? 0, y + h / 2], t + 0.7, {
      long: 0.25,
    }),
  )
  const top = { x: 78, y: 210, size: 146 }
  s = say(film, box, 'Too much? Leave out|plan and milestones.', t + 0.1, {
    ...{ ...top, until: t + 4.1 },
  })
  const CUT = t + 2.2
  tl.to(lines, { opacity: 0, duration: 0.15, ease: 'none' }, CUT)
  for (const [i, gone] of [plan, stop].entries()) {
    const fall = { y: 700, rotate: i ? 9 : -9, duration: 0.6, ease: 'power2.in' }
    tl.to(gone.box, fall, CUT + i * 0.1)
  }
  cue(CUT, 'whoosh', { long: 0.6, gain: 0.5 })
  // The two that are left come together, and nearer.
  const near = 1.42
  const wide = w * near
  const [gx, tx] = [960 - 60 - wide / 2, 960 + 60 + wide / 2]
  const come = { y: 10, scale: near, duration: 0.75, ease: 'glide' }
  tl.to(goalCard.box, { ...come, x: gx - goalCard.mid[0] }, CUT + 0.35)
  tl.to(task.box, { ...come, x: tx - task.mid[0] }, CUT + 0.35)
  link(film, box, [900, y + h / 2 + 10], [1020, y + h / 2 + 10], CUT + 1.05, {
    ...{ long: 0.2, thick: 8 },
  })
  cue(CUT + 1.05, 'thud', { gain: 0.6 })
  say(film, box, 'It’s still a goal.', s, {
    ...top,
    x: 0,
    y: 236,
    w: film.W,
    align: 'center',
    until: null,
  })
  tl.to([task.solid, task.on], { opacity: 1, duration: 0.18, ease: 'none' }, s + 0.9)
  tl.to(task.box, { scale: near * 0.95, duration: 0.09 }, s + 0.83)
  tl.to(task.box, { scale: near, duration: 0.42, ease: 'pop' }, s + 0.92)
  cue(s + 0.9, 'pop', { note: 69 })
}
