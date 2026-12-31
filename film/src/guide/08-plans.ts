import { el, type Film, fill, leave, rise, words } from '../kit'
import {
  badge,
  card,
  chapter,
  clear,
  count,
  float,
  ground,
  head,
  INTRO,
  link,
  mark,
  phoneOn,
  pop,
  route,
  say,
} from './kit'

export const duration = 38.2

/** A path with stops that ends at the goal, three ways to see it, and that nobody has to have one. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 8, duration, [1430, 705])
  float(film, box)

  // The violet of the opening stays, and the goal stands at the end of a long path.
  let t = INTRO + 0.05
  head(film, 0, INTRO)
  badge(film, 0, INTRO + 0.8)
  ground(film, box, 'spiritual', INTRO - 0.4, 'up', 0.1)
  const world = el(box, '', { x: 0, y: 0, w: 5600, h: 1700, transformOrigin: '0 0' })
  let view = { x: 0, y: 0, scale: 1 }
  const camera = (
    [x, y]: readonly [number, number],
    scale: number,
    at: number,
    { long = 0.9, to = [960, 740], ease = 'glide' } = {},
  ) => {
    view = { x: (to[0] ?? 0) - x * scale, y: (to[1] ?? 0) - y * scale, scale }
    tl.to(world, { ...view, duration: long, ease }, at)
    if (at > INTRO) cue(at, 'sweep', { long, gain: 0.35 })
  }
  const places = [
    ['3 km', 700, 1400],
    ['5 km', 1700, 1050],
    ['8 km', 2700, 700],
    ['Race day', 3700, 350],
  ] as const
  const road: [number, number][] = [
    ...([
      [-900, 1400],
      [1200, 1400],
      [1200, 1050],
      [2200, 1050],
    ] as [number, number][]),
    ...([
      [2200, 700],
      [3200, 700],
      [3200, 350],
      [4300, 350],
    ] as [number, number][]),
  ]
  const goal = card(
    world,
    'health',
    { x: 4300, y: 60, w: 1160, h: 580 },
    { kind: 'Goal', name: 'Run 10 km', glyph: 'flag', size: 200, small: 110 },
  )
  camera([4880, 350], 1.05, 0, { long: 0.01 })
  pop(film, goal.box, t + 0.1, 69)
  const big = { x: 0, y: 90, w: W, align: 'center', size: 200, color: '#fff' }
  let s = say(film, box, 'A goal says what.', t, { ...big, until: t + 2.2 })
  camera([2730, 760], 0.335, s - 0.35, { to: [960, 740], long: 1 })
  route(film, world, road, s + 0.1, { thick: 40, colour: '#6a57a3', long: 1.4 })
  cue(s + 0.1, 'rise', { long: 1.3, gain: 0.5 })
  t = say(film, box, 'A plan says how.', s, { ...big, until: s + 2.4 })

  // The camera runs along it, from stop to stop.
  const R = 170
  const marks = places.map(([name, x, y], i) => {
    const one = mark(film, world, [x, y], R, 'health')
    const at = t - 0.35 + i * 0.12
    pop(film, one.box, at, 64 + i * 3)
    const label = words(world, name, 150, {
      ...{ x: x - 500, y: y + 205, w: 1000, align: 'center', color: '#fff' },
      ...{ fontWeight: '800', letterSpacing: '-0.05em' },
    })
    rise(film, label.all, at + 0.15)
    return { ...one, x, y, label }
  })
  camera([700, 1400], 1, t - 0.4, { long: 0.9 })
  s = say(film, box, 'Milestones are the stops on the way.', t, {
    ...{ ...big, y: 80, size: 112, until: t + 5.4 },
  })
  const RUN = t + 0.75
  const done: HTMLElement[] = []
  const legs: [[number, number][], number][] = [
    [
      [
        [-900, 1400],
        [530, 1400],
      ],
      0.55,
    ],
    [
      [
        [870, 1400],
        [1200, 1400],
        [1200, 1050],
        [1530, 1050],
      ],
      0.95,
    ],
    [
      [
        [1870, 1050],
        [2200, 1050],
        [2200, 700],
        [2530, 700],
      ],
      0.95,
    ],
  ]
  let at = RUN
  for (const [i, [leg, long]] of legs.entries()) {
    done.push(...route(film, world, leg, at, { thick: 40, colour: '#f4614e', tile: 110, long }))
    const here = marks[i]
    if (i && here) camera([here.x, here.y], 1, at - 0.05, { long: long + 0.1, ease: 'sine.inOut' })
    at += long
    if (i < 2) here?.done(at)
    else here?.fill(0.66, at, 0.45)
    cue(at, 'pop', { note: 69 + i * 3 })
    at += 0.18
  }
  // Further: the race, and the goal that waits. Then back, to see all of it.
  camera([4350, 350], 0.72, at + 0.2, { long: 1, ease: 'sine.inOut' })

  // The same path in the app: the drawn stops go to their places on the phone.
  t = s
  const phone = phoneOn(film, box, { x: 1130, y: 90, w: 640, at: t - 0.3 })
  phone.show('plan-timeline', 0)
  tl.to(
    [...done, goal.box, ...marks.map(({ label }) => label.box)],
    { opacity: 0, duration: 0.3, ease: 'none' },
    t - 0.45,
  )
  camera([2730, 760], 0.335, t - 0.55, { to: [960, 740], long: 0.7 })
  const rest = view
  tl.to(
    marks.map((one) => one.box),
    { opacity: 0, duration: 0.01 },
    t - 0.13,
  )
  const roadLines = ground(film, box, 'spiritual', t - 0.15, 'left', 0.4)
  box.insertBefore(roadLines, phone.box)
  for (const [i, one] of marks.entries()) {
    const [x, y, w] = phone.where([79.6, [365, 435, 545, 615][i] ?? 0, 28, 0], t)
    const flying = mark(film, box, [x + w / 2, y], w / 2, 'health')
    if (i < 2) flying.done(0)
    const home = { x: one.x * rest.scale + rest.x, y: one.y * rest.scale + rest.y }
    const from = { x: home.x - x - w / 2, y: home.y - y, scale: (2 * R * rest.scale) / w }
    tl.fromTo(flying.box, { opacity: 0 }, { opacity: 1, duration: 0.01 }, t - 0.14)
    tl.fromTo(
      flying.box,
      from,
      { x: 0, y: 0, scale: 1, duration: 0.7, ease: 'glide' },
      t - 0.14 + i * 0.04,
    )
    tl.to(flying.box, { opacity: 0, duration: 0.05, ease: 'none' }, t + 0.72)
  }
  const left = { x: 116, y: 390, size: 170, color: '#fff' }
  t = say(film, box, 'A few words|on how, and|the dates.', t + 0.35, {
    ...{ ...left, y: 320, size: 138, until: t + 3.2 },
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
  const pale = ground(film, box, '#fde6e3', t - 0.3, 'right')
  box.insertBefore(pale, phone.box)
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
  phone.near([16, 160, 358, 460], t - 0.4, { zoom: 1.35, to: [1500, 2900], long: 0.7 })
  const number = words(box, '67%', 190, {
    ...{ x: cx - cr, y: cy - 100, w: cr * 2, align: 'center', color: '#27100c' },
    ...{ fontWeight: '800', letterSpacing: '-0.06em' },
  })
  rise(film, number.all, t + 0.35)
  const right = { x: 990, y: 140, size: 132 }
  s = say(film, box, 'Its tasks|fill it.', t + 0.3, { ...right, until: t + 4.1 })
  const tasks = ['Run 6 km', 'Run 7 km', 'Long run by the river'].map((name, i) => {
    const at = { x: 990, y: 470 + i * 166, w: 830, h: 146 }
    const task = card(box, 'health', at, { name, ring: true, size: 58 })
    task.box.style.setProperty('--area-tint', '#fff')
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
  const under = ground(film, box, 'spiritual', t - 0.3, 'up')
  box.insertBefore(under, one.box)
  const [w, h, y] = [410, 330, 600]
  const xs = [64, 525, 986, 1447]
  const chain = (
    [
      ['Goal', 'Run 10 km', 'flag'],
      ['Plan', 'Train', 'map'],
      ['Milestone', 'Run 8 km', 'milestone'],
      ['Task', 'Buy shoes', 'circle-check'],
    ] as const
  ).map(([kind, name, glyph], i) => {
    const x = xs[i] ?? 0
    return card(box, 'health', { x, y, w, h }, { kind, name, glyph, size: 70, small: 52 })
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
      ...{ long: 0.25, thick: 10, colour: '#fff' },
    }),
  )
  const top = { x: 78, y: 130, size: 178, color: '#fff' }
  s = say(film, box, 'Too much? Leave out|plan and milestones.', t + 0.1, {
    ...{ ...top, until: t + 3.9 },
  })
  const CUT = t + 2.2
  tl.to(lines, { opacity: 0, duration: 0.15, ease: 'none' }, CUT)
  for (const [i, gone] of [plan, stop].entries()) {
    const fall = { y: 700, rotate: i ? 9 : -9, duration: 0.6, ease: 'power2.in' }
    tl.to(gone.box, fall, CUT + i * 0.1)
  }
  cue(CUT, 'whoosh', { long: 0.6, gain: 0.5 })
  // The two that are left come together, and nearer.
  const near = 2.06
  const wide = w * near
  const [gx, tx] = [960 - 50 - wide / 2, 960 + 50 + wide / 2]
  const meet = { duration: 0.6, ease: 'glide' }
  tl.to(goalCard.box, { x: 520 - goalCard.mid[0], ...meet }, CUT + 0.35)
  tl.to(task.box, { x: 1400 - task.mid[0], ...meet }, CUT + 0.35)
  const come = { y: -60, scale: near, duration: 0.7, ease: 'glide' }
  tl.to(goalCard.box, { ...come, x: gx - goalCard.mid[0] }, s - 0.3)
  tl.to(task.box, { ...come, x: tx - task.mid[0] }, s - 0.3)
  link(film, box, [910, y + h / 2 - 60], [1010, y + h / 2 - 60], s + 0.35, {
    ...{ long: 0.2, thick: 16, colour: '#fff' },
  })
  cue(s + 0.35, 'thud', { gain: 0.6 })
  say(film, box, 'It’s still a goal.', s, {
    ...top,
    x: 0,
    y: 78,
    size: 215,
    w: film.W,
    align: 'center',
    until: null,
  })
  tl.to([task.solid, task.on], { opacity: 1, duration: 0.18, ease: 'none' }, s + 0.9)
  tl.to(task.box, { scale: near * 0.95, duration: 0.09 }, s + 0.83)
  tl.to(task.box, { scale: near, duration: 0.42, ease: 'pop' }, s + 0.92)
  cue(s + 0.9, 'pop', { note: 69 })
}
