import type { IconName } from '../icons'
import { type Area, el, type Film, icon, leave, NOTE, rise, type Tile, words } from '../kit'
import {
  badge,
  card,
  chapter,
  count,
  float,
  ground,
  head,
  INTRO,
  light,
  night,
  pop,
  route,
  say,
} from './kit'

export const duration = 62.4

const ICON: Record<string, IconName> = {
  ...{ Goal: 'flag', Plan: 'map', Milestone: 'milestone', Task: 'circle-check' },
  ...{ Habit: 'repeat', Day: 'calendar-check' },
}
const NIGHT = '#121118'
const LOOK = { fontWeight: '800', letterSpacing: '-0.05em' }
type Box = readonly [x: number, y: number, w: number, h: number]

/** How a goal, a plan, a milestone, a task, a habit and a day belong together, and that nothing has to. */
export function build(film: Film) {
  const { tl, cue, W, H } = film
  const box = chapter(film, 10, duration, [1370, 610])
  float(film, box)
  head(film, 0, INTRO)
  badge(film, 0, INTRO + 0.9)
  ground(film, box, NIGHT, INTRO - 0.4, 'up', 0.1)
  const white = { color: '#fff' }
  const middle = { x: 0, w: W, align: 'center' }
  const make = (
    parent: Element,
    area: Area,
    kind: string,
    name: string,
    [x, y, w, h]: Box,
    size = h * 0.37,
  ) => card(parent, area, { x, y, w, h }, { kind, name, glyph: ICON[kind], size, small: h * 0.21 })

  let t = INTRO + 0.05
  t = journey(film, box, t)
  t = ways(t)
  t = sum(t)
  t = steady(t)
  ending(t)

  /** Three real ways, and the smallest of all. Each is a picture of its own. */
  function ways(from: number): number {
    // Everything, for something big.
    const fan = (at: number, cards: Tile[]) => {
      for (const [i, one] of cards.entries()) pop(film, one.box, at + i * 0.07, 60 + i * 2)
    }
    ground(film, box, 'mental', from, 'left')
    let s = say(film, box, 'Or a goal|with a few tasks.', from + 0.25, {
      ...{ x: 80, y: 60, size: 176, color: '#0c1d24', until: from + 2.7 },
    })
    const top = make(box, 'mental', 'Goal', 'Sleep better', [80, 470, 1760, 230])
    const tasks = ['Buy a lamp', 'Move the phone', 'Clear the desk'].map((name, i) =>
      make(box, 'mental', 'Task', name, [80 + i * 600, 780, 560, 230], 66),
    )
    fan(from + 0.35, [top, ...tasks])
    for (const [i] of tasks.entries()) {
      const x = 360 + i * 600
      route(
        film,
        box,
        [
          [x, 700],
          [x, 780],
        ],
        from + 0.8 + i * 0.12,
        {
          ...{ long: 0.25, colour: '#0c1d24', thick: 10 },
        },
      )
    }

    let at = s - 0.1
    ground(film, box, 'spiritual', at, 'up')
    s = say(film, box, 'Or all of it, for something big.', at + 0.25, {
      ...{ x: 80, y: 62, size: 126, ...white, until: at + 3 },
    })
    const row = [236, 448, 660, 872] as const
    const all = [
      make(box, 'spiritual', 'Goal', 'Move to a new home', [80, row[0], 1760, 176]),
      make(box, 'spiritual', 'Plan', 'Find a flat', [80, row[1], 1160, 176]),
      make(box, 'spiritual', 'Milestone', 'Save the deposit', [80, row[2], 562, 176]),
      make(box, 'spiritual', 'Milestone', 'See ten flats', [678, row[2], 562, 176]),
      make(box, 'spiritual', 'Task', 'Open an account', [80, row[3], 562, 176]),
      make(box, 'spiritual', 'Task', 'Call the agent', [678, row[3], 562, 176]),
      card(
        box,
        'spiritual',
        { x: 1276, y: row[1], w: 564, h: 600 },
        { kind: 'Habit', name: 'Save a little', glyph: 'repeat', size: 78, small: 40 },
      ),
    ]
    fan(at + 0.35, all)
    for (const [i, x] of [361, 959].entries())
      for (const r of [0, 1, 2])
        if (r || !i)
          route(
            film,
            box,
            [
              [r ? x : 660, (row[r] ?? 0) + 176],
              [r ? x : 660, row[r + 1] ?? 0],
            ],
            at + 0.95 + r * 0.12,
            {
              ...{ long: 0.18, thick: 10 },
            },
          )
    route(
      film,
      box,
      [
        [1558, row[0] + 176],
        [1558, row[1]],
      ],
      at + 0.95,
      { long: 0.18, thick: 10 },
    )

    // Nothing above it at all: two halves, each with one thing.
    at = s - 0.1
    const halves = [
      ['education', 'Habit', 'Read a page', 'Or only|a habit.', 0],
      ['personal', 'Task', 'Renew my card', 'Or only|a task.', W / 2],
    ] as const
    for (const [i, [area, kind, name, text, x]] of halves.entries()) {
      const start = at + i * 1.15
      const half = el(box, 'tile', { x: x - (i ? 0 : 40), y: -40, w: W / 2 + 40, h: H + 80 })
      half.dataset.area = area
      Object.assign(half.style, { background: 'var(--area)', color: 'var(--on-area)' })
      tl.fromTo(half, { yPercent: i ? 101 : -101 }, { yPercent: 0, duration: 0.5 }, start)
      cue(start, 'whoosh', { long: 0.45, gain: 0.5, pan: i - 0.5 })
      const one = make(box, area, kind, name, [x + 80, 590, 800, 330], 108)
      pop(film, one.box, start + 0.35, NOTE[area])
      say(film, box, text, start + 0.25, {
        ...{ x: x + 80, y: 120, size: 180, until: at + 3.9 },
        color: i ? '#fff' : '#292009',
      })
    }
    return at + 3.8
  }

  /** The documented example, as large as it can be: (60 + 0 + 50) ÷ 3 = 37%. */
  function sum(from: number): number {
    ground(film, box, '#fff6df', from, 'right')
    const strip = el(box, '', { inset: '0' })
    const s = say(film, box, 'Finish my course.|How far is it?', from + 0.45, {
      ...{ x: 110, y: 270, size: 250, until: from + 2.3 },
    })
    const start = s - 0.35
    const EACH = [2.7, 1.9, 2.9]
    const panels = [
      ['Milestone', 'Mathematics', 6, 10, 60, 5, 176],
      ['Milestone', 'Physics', 0, 8, 0, 5, 176],
      ['Outside', 'Other tasks', 1, 2, 50, 2, 374],
    ] as const
    const ends: number[] = []
    const places: DOMRect[] = []
    let at = start
    for (const [i, [kind, name, ticked, of, part, cols, side]] of panels.entries()) {
      const x = i * W
      const label = words(strip, kind, 64, { x: x + 110, y: 92, letterSpacing: '-0.03em' })
      const title = words(strip, name, 170, { x: x + 104, y: 156, ...LOOK })
      rise(film, [...label.all, ...title.all], at + 0.15)
      for (let n = 0; n < of; n++) {
        const [c, r] = [n % cols, Math.floor(n / cols)]
        const spot = { x: x + 110 + c * (side + 22), y: 392 + r * (side + 22), w: side, h: side }
        const one = el(strip, '', {
          ...spot,
          r: side * 0.2,
          background: '#fff',
          overflow: 'hidden',
        })
        tl.fromTo(one, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, at + 0.2 + n * 0.03)
        if (n >= ticked) continue
        const when = at + 0.75 + n * 0.13
        const full = el(one, 'tile', { inset: '0', background: 'var(--area)' })
        full.dataset.area = 'education'
        full.style.color = 'var(--on-area)'
        const tick = icon(full, 'check', side * 0.6, { x: side * 0.2, y: side * 0.21 })
        tick.style.strokeWidth = '3'
        tl.fromTo(full, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, when)
        tl.fromTo(
          one,
          { scale: 0.86 },
          { scale: 1, duration: 0.35, ease: 'pop', immediateRender: false },
          when,
        )
        cue(when, 'pop', { note: 62 + n * 2, gain: 0.7 })
      }
      const number = words(strip, `${part}%`, 360, {
        x: x + 1080,
        y: 372,
        w: 760,
        align: 'right',
        ...LOOK,
      })
      rise(film, number.all, at + 0.35)
      const [shown] = number.all
      if (shown?.parentElement) places.push(shown.parentElement.getBoundingClientRect())
      if (shown) count(film, shown, 0, part, at + 0.7, 0.8, (n) => `${Math.round(n)}%`)
      at += EACH[i] ?? 2
      ends.push(at)
      if (i < 2) {
        tl.to(strip, { x: -(i + 1) * W, duration: 0.7, ease: 'glide' }, at - 0.35)
        cue(at - 0.35, 'sweep', { long: 0.6, gain: 0.5 })
      }
    }
    const low = { x: 110, y: 868, size: 120 }
    const [, two = 0, three = 0] = ends
    say(film, box, 'Each milestone is one part.', start + 0.4, { ...low, until: two - 0.2 })
    say(film, box, 'All other tasks are one more.', two + 0.05, { ...low, until: three })

    // The three numbers wait at the top, and then come down, one after the other.
    const SUM = three - 0.05
    const line = words(box, '( 60 + 0 + 50 )', 310, { ...middle, y: 150, ...LOOK })
    const under = words(box, '÷ 3 = 37%', 330, { ...middle, y: 560, ...LOOK })
    tl.to(strip, { x: -3 * W, duration: 0.6, ease: 'glide' }, SUM - 0.25)
    const digits = [1, 3, 5].map((i) => line.all[i]?.parentElement).filter((one) => one !== null)
    for (const [i, one] of digits.entries()) {
      if (!one) continue
      const { left, top } = one.getBoundingClientRect()
      const place = places[i] ?? { x: 0, y: 0 }
      const wait = { x: 1290 + i * 190 - left, y: -88, scale: 0.34 }
      one.style.transformOrigin = '0 0'
      const seen = (ends[i] ?? 0) - 0.55
      tl.fromTo(
        one,
        { x: place.x - i * W - left, y: place.y - top, scale: 360 / 310, opacity: 0 },
        { opacity: 1, duration: 0.01 },
        seen,
      )
      tl.to(one, { ...wait, duration: 0.55, ease: 'glide' }, seen + 0.02)
      const home = SUM + 0.1 + i * 0.5
      tl.to(one, { x: 0, y: 0, scale: 1, duration: 0.5, ease: 'power3.in' }, home)
      cue(home + 0.48, 'thud', { gain: 0.6 })
      cue(home + 0.5, 'pop', { note: [67, 69, 71][i] })
    }
    rise(
      film,
      [line.all[2], line.all[4], line.all[0], line.all[6]].filter((one) => one !== undefined),
      [SUM + 0.95, SUM + 1.45, SUM + 1.8, SUM + 1.8],
      { duration: 0.4 },
    )
    const [by, tri, equals, result] = under.all
    rise(
      film,
      [by, tri, equals].filter((one) => one !== undefined),
      [SUM + 2.1, SUM + 2.2, SUM + 2.75],
      { duration: 0.45 },
    )
    if (!result?.parentElement) return SUM
    rise(film, [result], SUM + 3, { duration: 0.6 })
    cue(SUM + 2.1, 'tick', { note: 72 })
    cue(SUM + 3, 'shine')

    // The result stays, and takes the place of everything.
    const STAY = SUM + 4.5
    leave(
      film,
      [...line.all, by, tri, equals].filter((one) => one !== undefined),
      STAY - 0.35,
      { each: 0.012 },
    )
    const hero = result.parentElement
    hero.style.transformOrigin = '0 0'
    const place = hero.getBoundingClientRect()
    const big = 1.42
    tl.to(
      hero,
      { x: 100 - place.left, y: 150 - place.top, scale: big, duration: 0.75, ease: 'glide' },
      STAY,
    )
    cue(STAY, 'sweep', { long: 0.7, gain: 0.5 })
    return STAY
  }

  /** The number doesn't move while the days of a habit fill in beside it. */
  function steady(from: number): number {
    const bar = el(box, '', {
      x: 112,
      y: 690,
      w: 860,
      h: 44,
      r: 22,
      background: '#fff',
      overflow: 'hidden',
    })
    const part = el(bar, 'tile', { w: 860 * 0.37, h: 44, r: 22, background: 'var(--area)' })
    part.dataset.area = 'education'
    tl.fromTo(bar, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'none' }, from + 0.35)
    tl.fromTo(part, { x: -330 }, { x: 0, duration: 0.6 }, from + 0.4)
    const name = words(box, 'Read 20 minutes', 84, { x: 1100, y: 128, ...LOOK })
    rise(film, name.all, from + 0.45)
    for (let i = 0; i < 7; i++) {
      const [c, r] = [i % 4, Math.floor(i / 4)]
      const side = 166
      const spot = { x: 1100 + c * (side + 20), y: 254 + r * (side + 20) + r * 0, w: side, h: side }
      const one = el(box, 'tile', { ...spot, r: 34, background: '#fff', color: 'var(--on-area)' })
      one.dataset.area = 'education'
      pop(film, one, from + 0.45 + i * 0.05)
      words(one, 'MTWTFSS'[i] ?? '', 74, { y: 48, w: side, align: 'center', ...LOOK })
      if (i === 2) continue
      const when = from + 1.2 + i * 0.32
      const full = el(one, '', { inset: '0', background: 'var(--area)' })
      const tick = icon(full, 'check', 100, { x: 33, y: 34 })
      tick.style.strokeWidth = '3'
      tl.fromTo(full, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, when)
      cue(when, 'pop', { note: 62 + i * 2, gain: 0.8 })
    }
    cue(from + 0.5, 'tick', { note: 74, gain: 0.6 })
    const low = { x: 110, y: 850, size: 124 }
    const s = say(film, box, 'Habits show how steady you are.', from + 0.6, {
      ...low,
      until: from + 3.1,
    })
    return say(film, box, 'They never move the number.', s, { ...low, until: s + 2.3 })
  }

  /** Its colour goes down to everything. The goal goes, its tasks and habits stay, and the day holds them. */
  function ending(from: number) {
    ground(film, box, NIGHT, from - 0.1, 'down')
    const places: [string, string, Box][] = [
      ['Goal', 'Finish my course', [80, 250, 1760, 220]],
      ['Milestone', 'Mathematics', [80, 540, 850, 220]],
      ['Milestone', 'Physics', [990, 540, 850, 220]],
      ['Task', 'Past questions', [80, 830, 850, 220]],
      ['Habit', 'Read 20 minutes', [990, 830, 850, 220]],
    ]
    const set = (area: Area) =>
      places.map(([kind, name, spot]) => night(make(box, area, kind, name, spot, 84)))
    const before = set('education')
    for (const [i, one] of before.entries()) pop(film, one.box, from + 0.15 + i * 0.07, 60 + i * 2)
    let s = say(film, box, 'Pick its colour. All of it follows.', from + 0.2, {
      ...{ x: 80, y: 70, size: 122, ...white, until: from + 4 },
    })
    const after = set('relationships')
    const POUR = from + 1.3
    for (const [i, one] of after.entries()) {
      const r = [0, 1, 1, 2, 2][i] ?? 0
      light(film, one, 0)
      const when = POUR + r * 0.62
      tl.fromTo(
        one.box,
        { clipPath: 'inset(0px 0px 100% 0px)' },
        { clipPath: 'inset(0px 0px 0% 0px)', duration: 0.4, ease: 'power2.inOut' },
        when,
      )
      if (i !== 2 && i !== 4) cue(when + 0.15, 'pop', { note: [57, 0, 0, 64][i] || 60 })
      light(film, one, from + 3.45, undefined, 0)
    }
    const ties = [505, 1415].flatMap((x) => [
      ...route(
        film,
        box,
        [
          [x, 470],
          [x, 540],
        ],
        POUR + 0.36,
        { ...FLOW, long: 0.26 },
      ),
      ...route(
        film,
        box,
        [
          [x, 760],
          [x, 830],
        ],
        POUR + 0.98,
        { ...FLOW, long: 0.26 },
      ),
    ])

    // Deleted: goal and milestones go to the trash.
    let t2 = s - 0.05
    const CUT = t2 + 0.15
    for (const one of before.slice(0, 3)) tl.to(one.box, { opacity: 0, duration: 0.01 }, CUT)
    tl.to(ties, { opacity: 0, duration: 0.15, ease: 'none' }, CUT - 0.05)
    const bin = night(
      card(
        box,
        'others',
        { x: 990, y: 540, w: 850, h: 220 },
        {
          ...{ kind: 'Trash', name: 'For 30 days', glyph: 'trash-2', size: 84, small: 46 },
        },
      ),
    )
    pop(film, bin.box, CUT + 0.55, 57)
    for (const [i, one] of after.slice(0, 3).entries()) {
      const to = { x: 1415 - one.mid[0], y: 650 - one.mid[1], scale: 0.05, rotate: 12 }
      tl.to(one.box, { ...to, duration: 0.6, ease: 'power2.in' }, CUT + (2 - i) * 0.1)
      tl.to(one.box, { opacity: 0, duration: 0.03, ease: 'none' }, CUT + (2 - i) * 0.1 + 0.58)
    }
    cue(CUT, 'whoosh', { long: 0.6, gain: 0.6 })
    cue(CUT + 0.8, 'thud', { gain: 0.7 })
    // Their colour is that of their own area again.
    tl.to(
      after.slice(3).map((one) => one.box),
      { opacity: 0, duration: 0.3, ease: 'none' },
      CUT + 0.95,
    )
    s = say(film, box, 'Delete the goal? Its|tasks and habits stay.', t2 + 0.6, {
      ...{ x: 80, y: 90, size: 178, ...white, until: t2 + 4.2 },
    })

    // And the day holds what is left.
    t2 = s
    tl.to(bin.box, { y: 700, rotate: 6, duration: 0.45, ease: 'power2.in' }, t2 - 0.35)
    const rest = before.slice(3)
    tl.to(
      rest.map((one) => one.box),
      { y: -330, duration: 0.6, ease: 'glide' },
      t2 - 0.1,
    )
    const day = night(make(box, 'others', 'Day', 'Today', [80, 800, 1760, 230], 100))
    tl.fromTo(day.box, { y: 420 }, { y: 0, duration: 0.6 }, t2 + 0.05)
    say(film, box, 'What’s due is on Today.', t2 + 0.15, {
      ...{ x: 80, y: 150, size: 176, ...white, until: null },
    })
    for (const [i, one] of rest.entries()) {
      const when = t2 + 0.95 + i * 0.4
      route(
        film,
        box,
        [
          [one.mid[0], 720],
          [one.mid[0], 800],
        ],
        when - 0.3,
        {
          ...{ long: 0.25, thick: 10, tile: 34, area: 'education' },
        },
      )
      light(film, one, when, 74 - i * 5)
    }
  }
}
const FLOW = { thick: 12, colour: '#c2256e', tile: 40, area: 'relationships' as Area }

/** In the world of the first picture everything is three times as large as when it is seen whole. */
const WHOLE = 0.325
const ROW = [0, 650, 1300, 1950, 2600] as const
const TALL = 490
const EDGE = [(1920 - 5400 * WHOLE) / 2, (1080 - 3090 * WHOLE) / 2] as const

/** From the goal down to the day, along the links. Then all of it at once, until the links let go. */
function journey(film: Film, box: HTMLElement, from: number): number {
  const { tl, cue, W } = film
  const world = el(box, '', { x: 0, y: 0, w: 5400, h: 3090, transformOrigin: '0 0' })
  const make = (
    kind: string,
    name: string,
    x: number,
    row: number,
    w: number,
    area: Area = 'health',
  ) =>
    night(
      card(
        world,
        area,
        { x, y: ROW[row] ?? 0, w, h: TALL },
        { kind, name, glyph: ICON[kind], size: 184, small: 112 },
      ),
    )
  const goal = make('Goal', 'Run 10 km', 2337, 0, 1600)
  const plan = make('Plan', 'Train for the race', 850, 1, 1700)
  const stops = [
    make('Milestone', 'Run 5 km', 0, 2, 1050),
    make('Milestone', 'Run 8 km', 1175, 2, 1050),
    make('Milestone', 'Race day', 2350, 2, 1050),
  ]
  const tasks = [
    make('Task', 'Buy shoes', 0, 3, 1050),
    make('Task', 'Long run', 1175, 3, 1050),
    make('Task', 'Sign up', 2350, 3, 1050),
  ]
  const habit = make('Habit', 'Run', 3750, 3, 1650)
  const day = night(
    card(
      world,
      'others',
      { x: 0, y: ROW[4], w: 5400, h: TALL },
      { kind: 'Day', name: 'Today', glyph: ICON.Day, size: 184, small: 112 },
    ),
  )
  const [, stop] = stops
  const [, task] = tasks
  if (!stop || !task) return from
  const camera = (at: number, [x, y]: readonly [number, number], zoom: number, long = 0.8) => {
    const move = { x: W / 2 - x * zoom, y: 400 - y * zoom, scale: zoom }
    if (at < from) tl.set(world, move, 0)
    else tl.to(world, { ...move, duration: long, ease: 'glide' }, at)
    if (at >= from) cue(at, 'sweep', { long, gain: 0.35 })
  }
  const bottom = (one: Tile) => one.mid[1] + TALL / 2
  const top = (one: Tile) => one.mid[1] - TALL / 2
  /** Down half the gap, across, and down. */
  const path = (a: Tile, b: Tile, x = a.mid[0], to = b.mid[0]) => {
    const half = bottom(a) + 80
    return x === to
      ? [[x, bottom(a)] as const, [to, top(b)] as const]
      : [[x, bottom(a)] as const, [x, half] as const, [to, half] as const, [to, top(b)] as const]
  }
  const flow = { thick: 22, colour: '#f4614e', tile: 96 }
  const lines: HTMLElement[] = []

  // One after the other, each nearly as large as the picture.
  const shots = [
    [goal, 1.08, 'What you want.', 2, 69],
    [plan, 1.05, 'How to get there.', 2, 67],
    [stop, 1.42, 'A stop on the way.', 2, 64],
    [task, 1.42, 'Done once.', 1.8, 62],
    [habit, 1.06, 'Done again and again.', 2.2, 65],
  ] as const
  let t = from
  camera(0, goal.mid, 1.08)
  for (const [i, [one, zoom, text, long, note]] of shots.entries()) {
    const previous = one === habit ? goal : shots[i - 1]?.[0]
    pop(film, one.box, i ? t - 0.1 : t + 0.1)
    if (previous && i) {
      camera(t - 0.4, one.mid, zoom, 0.85)
      const way = one === habit ? path(goal, one, 3500) : path(previous, one)
      lines.push(...route(film, world, way, t - 0.35, { ...flow, long: 0.6 }))
    }
    light(film, one, t + (i ? 0.27 : 0.6), note)
    t = say(film, box, text, t + 0.05, {
      ...{ x: 0, y: 812, w: W, align: 'center', size: 172, color: '#fff', until: t + long },
    })
  }
  // The day lies below all of them.
  camera(t - 0.4, [1340, day.mid[1]], 0.7, 0.85)
  pop(film, day.box, t - 0.3, 57)
  for (const [i, one] of [task, habit].entries())
    lines.push(
      ...route(film, world, path(one, day, one.mid[0], one.mid[0]), t - 0.3 + i * 0.1, {
        ...{ ...flow, long: 0.5 },
      }),
    )
  t = say(film, box, 'Where you tick it all.', t + 0.05, {
    ...{ x: 0, y: 812, w: W, align: 'center', size: 172, color: '#fff', until: t + 2.2 },
  })

  // Far back: everything at once.
  const FAR = t - 0.4
  const whole = { x: EDGE[0], y: EDGE[1], scale: WHOLE }
  tl.to(world, { ...whole, duration: 1.1, ease: 'glide' }, FAR)
  cue(FAR, 'whoosh', { long: 1, gain: 0.6 })
  for (const [i, k] of [0, 2].entries()) {
    const [a, b] = [stops[k], tasks[k]]
    if (!a || !b) continue
    const at = FAR + 0.65 + i * 0.12
    pop(film, a.box, at)
    pop(film, b.box, at + 0.12)
    light(film, a, at + 0.25, 72 + i * 2)
    light(film, b, at + 0.4)
    lines.push(
      ...route(film, world, path(plan, a), at, { ...flow, long: 0.3 }),
      ...route(film, world, path(a, b), at + 0.25, { ...flow, long: 0.15 }),
      ...route(film, world, path(b, day, b.mid[0], b.mid[0]), at + 0.4, { ...flow, long: 0.15 }),
    )
  }
  cue(FAR + 1.35, 'shine')

  // The links snap, and for a moment nothing weighs anything.
  const SNAP = FAR + 2.7
  for (const [i, line] of lines.entries())
    tl.to(line, { scaleX: 0, duration: 0.14, ease: 'power2.in' }, SNAP + (i % 7) * 0.03)
  for (let i = 0; i < 4; i++) cue(SNAP + i * 0.06, 'tick', { note: 76 - i * 3, gain: 0.8 })
  const all = [goal, plan, ...stops, ...tasks, habit, day]
  const drifting: [number, number, number][] = [
    ...([
      [400, 130, -5],
      [1510, 120, 4],
      [60, 380, -9],
      [960, 40, 5],
    ] as [number, number, number][]),
    ...([
      [1870, 360, 8],
      [90, 730, 8],
      [640, 960, -5],
      [1850, 700, -8],
    ] as [number, number, number][]),
    ...([
      [1330, 940, 5],
      [960, 1230, -2],
    ] as [number, number, number][]),
  ]
  for (const [i, one] of all.entries()) {
    const [x, y, rotate] = drifting[i] ?? [0, 0, 0]
    const to = { x: (x - EDGE[0]) / WHOLE - one.mid[0], y: (y - EDGE[1]) / WHOLE - one.mid[1] }
    tl.to(one.box, { x: to.x, y: to.y, rotate, duration: 0.9, ease: 'power2.out' }, SNAP + 0.1)
    const on = { x: to.x * 1.03, y: to.y * 1.03 - 30, rotate: rotate * 1.5 }
    tl.to(one.box, { ...on, duration: 1.35, ease: 'none' }, SNAP + 1)
    light(film, one, SNAP + 0.1 + i * 0.02, undefined, 0)
  }
  t = say(film, box, 'Every link|is optional.', SNAP + 0.3, {
    ...{ x: 0, y: 300, w: W, align: 'center', size: 250, color: '#fff', until: SNAP + 2.75 },
  })

  // They fall into a simpler shape by themselves: a goal and a habit.
  const coral = ground(film, box, 'health', t - 0.15, 'up')
  box.insertBefore(coral, world)
  const kept = [goal, habit]
  for (const [i, one] of all.entries()) {
    if (kept.includes(one)) continue
    const away = { y: '+=5400', rotate: i % 2 ? 24 : -24, duration: 0.6, ease: 'power2.in' }
    tl.to(one.box, away, t - 0.35 + (i % 4) * 0.03)
  }
  const spots = [
    [80, 640, 810, 1600],
    [1030, 640, 810, 1650],
  ] as const
  for (const [i, one] of kept.entries()) {
    const [x, y, w, own] = spots[i] ?? [0, 0, 1, 1]
    const scale = w / own / WHOLE
    const mid = [x + w / 2, y + (TALL * scale * WHOLE) / 2] as const
    const to = {
      ...{ x: (mid[0] - EDGE[0]) / WHOLE - one.mid[0], y: (mid[1] - EDGE[1]) / WHOLE - one.mid[1] },
      ...{ scale, rotate: 0 },
    }
    tl.to(one.box, { ...to, duration: 0.75, ease: 'glide' }, t - 0.1)
  }
  route(
    film,
    box,
    [
      [890, 763],
      [1030, 763],
    ],
    t + 0.7,
    {
      ...{ long: 0.3, thick: 12, tile: 44, colour: '#27100c' },
    },
  )
  light(film, habit, t + 1.1, 69, 0.001)
  cue(t + 0.65, 'thud', { gain: 0.6 })
  return say(film, box, 'Just a goal|and a habit.', t + 0.4, {
    ...{ x: 80, y: 130, size: 210, color: '#27100c', until: t + 2.7 },
  })
}
