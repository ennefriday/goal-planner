import type { IconName } from '../icons'
import { type Area, el, type Film, fill, leave, rise, type Tile, words } from '../kit'
import { card, chapter, count, float, head, INTRO, link, pop, say } from './kit'

export const duration = 60

const H = 148
/** The five rows of the picture: goal, plan, milestone, task and habit, day. */
const ROW = [132, 320, 508, 696, 884] as const
const ICON: Record<string, IconName> = {
  ...{ Goal: 'flag', Plan: 'map', Milestone: 'milestone', Task: 'circle-check' },
  ...{ Habit: 'repeat', Day: 'calendar-check' },
}

/** How a goal, a plan, a milestone, a task, a habit and a day belong together, and that nothing has to. */
export function build(film: Film) {
  const { tl, cue, W, H: high } = film
  const box = chapter(film, 10, duration, [1665, 640])
  float(film, box)
  // The six parts stand in a world of their own, and the camera travels through it.
  const world = el(box, '', { inset: '0', transformOrigin: '0 0' })
  const camera = (at: number, [x, y]: readonly [number, number], zoom: number, to = [960, 380]) => {
    const [tx = 0, ty = 0] = to
    const move = { x: tx - x * zoom, y: ty - y * zoom, scale: zoom }
    tl.to(world, { ...move, duration: 0.8, ease: 'glide' }, at)
    cue(at, 'sweep', { long: 0.7, gain: 0.35 })
  }
  const make = (area: Area, kind: string, name: string, x: number, y: number, w: number) =>
    card(world, area, { x, y, w, h: H }, { kind, name, glyph: ICON[kind], size: 50, small: 38 })
  const left = { x: 116, y: 360, size: 126 }
  const fall = (targets: Tile[], at: number) => {
    for (const [i, { box: one }] of targets.entries())
      tl.to(
        one,
        { y: high, rotate: i % 2 ? 8 : -8, duration: 0.5, ease: 'power2.in' },
        at + i * 0.04,
      )
    cue(at, 'whoosh', { long: 0.55, gain: 0.45 })
  }
  const hide = (targets: Element[], at: number) =>
    tl.to(targets, { opacity: 0, duration: 0.15, ease: 'none' }, at)
  /** From the bottom of one card to the top of the one below it. */
  const down = (x: number, from: number, to: number, at: number, long = 0.25) =>
    link(film, world, [x, from], [x, to], at, { long })

  // Six parts, each with what it is for.
  let t = INTRO + 0.15
  const goal = make('health', 'Goal', 'Run 10 km', 950, ROW[0], 880)
  const plan = make('health', 'Plan', 'Train for the race', 950, ROW[1], 460)
  const stop = make('health', 'Milestone', 'Run 8 km', 950, ROW[2], 460)
  const task = make('health', 'Task', 'Long run', 950, ROW[3], 460)
  const habit = make('health', 'Habit', 'Run', 1450, ROW[3], 380)
  const day = make('others', 'Day', 'Today', 950, ROW[4], 880)
  const chain: Element[] = []
  const parts = [
    ['A goal:|what you want.', goal, 0],
    ['A plan:|how to get there.', plan, 1180],
    ['A milestone:|one stop on the way.', stop, 1180],
    ['A task:|done once.', task, 1180],
    ['A habit: done again and again.', habit, 1640],
    ['A day:|where you|tick them all.', day, 1180],
  ] as const
  const near = { x: 0, y: 690, w: W, align: 'center', size: 150 }
  head(film, 0, t)
  tl.set(world, { x: 960 - goal.mid[0] * 1.9, y: 380 - goal.mid[1] * 1.9, scale: 1.9 }, 0)
  for (const [i, [text, part, x]] of parts.entries()) {
    const long = [2, 2, 2.2, 1.9, 2.5, 2.4][i] ?? 2
    if (part === habit) camera(t - 0.45, [1390, 488], 0.95, [960, 420])
    else if (part === day) camera(t - 0.45, [0, 0], 1, [0, 0])
    else if (i) camera(t - 0.45, part.mid, 1.9)
    pop(film, part.box, t + 0.15, [69, 67, 64, 62, 60, 57][i])
    if (part === habit) chain.push(down(x, ROW[0] + H, ROW[3], t + 0.45, 0.5))
    else if (i) chain.push(down(x, part.mid[1] - H / 2 - 40, part.mid[1] - H / 2, t + 0.45))
    if (part === day) chain.push(down(1640, ROW[3] + H, ROW[4], t + 0.55))
    if (i) cue(t + 0.6, 'tick', { note: 76, gain: 0.4 })
    const where =
      part === day ? { ...left, y: 330 } : part === habit ? { ...near, y: 850, size: 112 } : near
    t = say(film, box, text, t, { ...where, until: t + long })
  }
  head(film, 1, t - 2)

  // The lines let go: nothing has to be linked.
  let s = say(film, box, 'Every link|is optional.', t, {
    ...left,
    y: 380,
    size: 150,
    until: t + 2.5,
  })
  for (const [i, one] of [...chain].reverse().entries()) {
    const at = t + 0.5 + i * 0.1
    tl.to(one, { scaleX: 0, duration: 0.22, ease: 'power2.in' }, at)
    cue(at + 0.15, 'tick', { note: 72 - i * 3, gain: 0.5, pan: 0.4 })
  }
  for (const [i, { box: one }] of [goal, plan, stop, task, habit, day].entries()) {
    const away = { x: [0, -28, 24, -30, 26, 0][i], rotate: [0.8, -2, 1.6, -1.4, 2, -0.6][i] }
    tl.to(one, { ...away, duration: 0.9, ease: 'power2.out' }, t + 0.9)
  }

  // One way: a goal and a habit.
  t = s
  const MID = 1390
  const [upper, lower] = [230, 557]
  fall([plan, stop, task], t - 0.25)
  tl.to(goal.box, { x: 0, y: upper - ROW[0], rotate: 0, duration: 0.6, ease: 'glide' }, t)
  tl.to(habit.box, { x: MID - 1640, y: lower - ROW[3], rotate: 0, duration: 0.6, ease: 'glide' }, t)
  tl.to(day.box, { x: 0, rotate: 0, duration: 0.5, ease: 'glide' }, t)
  const first = [down(MID, upper + H, lower, t + 0.6), down(MID, lower + H, ROW[4], t + 0.75)]
  cue(t + 0.7, 'pop', { note: 69 })
  s = say(film, box, 'Just a goal|and a habit.', t + 0.1, { ...left, y: 390, until: t + 2.6 })

  // Another: a goal and its tasks.
  t = s
  hide(first, t - 0.2)
  tl.to(habit.box, { x: 900, duration: 0.45, ease: 'power2.in' }, t - 0.2)
  const small = ['Buy shoes', 'Find a club', 'Sign up'].map((name, i) => {
    const x = 950 + i * 299
    const one = make('health', 'Task', name, x, lower, 282)
    pop(film, one.box, t + 0.2 + i * 0.12, 62 + i * 2)
    return one
  })
  const second = small.flatMap(({ mid }, i) => [
    down(mid[0], upper + H, lower, t + 0.55 + i * 0.08),
    down(mid[0], lower + H, ROW[4], t + 0.7 + i * 0.08),
  ])
  s = say(film, box, 'A goal with|a few tasks.', t + 0.1, { ...left, y: 390, until: t + 2.6 })

  // All of it.
  t = s
  hide(second, t - 0.2)
  fall(small, t - 0.25)
  tl.to(goal.box, { y: 0, duration: 0.55, ease: 'glide' }, t - 0.05)
  const all = [
    make('health', 'Plan', 'Train for the race', 950, ROW[1], 540),
    make('health', 'Milestone', '5 km', 950, ROW[2], 262),
    make('health', 'Milestone', '8 km', 1228, ROW[2], 262),
    make('health', 'Task', 'Buy shoes', 950, ROW[3], 262),
    make('health', 'Task', 'Long run', 1228, ROW[3], 262),
    make('health', 'Habit', 'Run', 1520, ROW[3], 310),
  ]
  for (const [i, one] of all.entries()) pop(film, one.box, t + 0.3 + i * 0.09, 60 + i * 2)
  const third = [
    down(1220, ROW[0] + H, ROW[1], t + 0.8),
    ...[1081, 1359].flatMap((x) =>
      [1, 2, 3].map((r) => down(x, (ROW[r] ?? 0) + H, ROW[r + 1] ?? 0, t + 0.85 + r * 0.08)),
    ),
    down(1675, ROW[0] + H, ROW[3], t + 0.8, 0.5),
    down(1675, ROW[3] + H, ROW[4], t + 1.15),
  ]
  s = say(film, box, 'Or all of it,|for something|big.', t + 0.1, {
    ...{ ...left, y: 330, until: t + 3.1 },
  })

  // Or nothing above at all.
  t = s
  hide(third, t - 0.2)
  fall([goal, ...all], t - 0.25)
  const alone = [
    make('mental', 'Habit', 'Meditate', 950, lower, 420),
    make('personal', 'Task', 'Renew my card', 1410, lower, 420),
  ]
  const fourth = alone.map((one, i) => {
    pop(film, one.box, t + 0.35 + i * 0.6, i ? 60 : 72)
    return down(one.mid[0], lower + H, ROW[4], t + 0.8 + i * 0.6)
  })
  s = say(film, box, 'Or a habit|on its own.|Or a task.', t + 0.1, {
    ...{ ...left, y: 330, until: t + 3.3 },
  })

  // What moves a goal: the sum, worked out.
  t = s
  hide(fourth, t - 0.25)
  fall([...alone, day], t - 0.3)
  const exam = el(box, 'tile', { x: 120, y: 142, w: 1680, h: 210, r: 40 })
  exam.dataset.area = 'education'
  pop(film, exam, t + 0.05, 74)
  const look = { fontWeight: '800', letterSpacing: '-0.045em' }
  words(exam, 'Pass my exam', 84, { x: 44, y: 38, ...look })
  const far = words(exam, '0%', 104, { x: 1180, y: 28, w: 456, align: 'right', ...look })
  const bar = { x: 44, y: 150, h: 22, r: 11 }
  el(exam, '', { ...bar, w: 1592, background: '#fff' })
  const filled = el(exam, '', { ...bar, w: 1592 * 0.367, background: 'var(--area)' })
  filled.style.transformOrigin = '0 50%'
  const low = { x: 120, y: 868, size: 104 }
  s = say(film, box, 'How far is it?', t + 0.3, { ...low, until: t + 1.8 })

  const PART = s
  const SIDE = s + 3.3
  const SUM = SIDE + 3.1
  const columns = [
    ['Mathematics', 6, 10, 60, PART + 0.1],
    ['Physics', 0, 8, 0, PART + 0.95],
    ['Other tasks', 1, 2, 50, SIDE + 0.1],
  ] as const
  const panels = columns.map(([name, ticked, of, part, at], i) => {
    const panel = el(box, 'tile', { x: 120 + i * 570, y: 392, w: 540, h: 420, r: 40 })
    panel.dataset.area = 'education'
    pop(film, panel, at, 67 + i * 2)
    words(panel, name, 62, { x: 36, y: 32, ...look })
    for (let n = 0; n < of; n++) {
      const [c, r] = [n % 5, Math.floor(n / 5)]
      const spot = { x: 36 + c * 94, y: 122 + r * 94, w: 80, h: 80, r: 20 }
      const one = el(panel, '', { ...spot, background: '#fff', overflow: 'hidden' })
      if (n >= ticked) continue
      const when = at + 0.55 + n * 0.11
      const full = el(one, '', { inset: '0', background: 'var(--area)' })
      tl.fromTo(full, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, when)
      tl.fromTo(one, { scale: 0.8 }, { scale: 1, duration: 0.35, ease: 'pop' }, when)
      cue(when, 'tick', { note: 62 + n * 2, gain: 0.6, pan: i * 0.5 - 0.5 })
    }
    words(panel, `${ticked} of ${of}`, 44, { x: 38, y: 340, letterSpacing: '-0.02em' })
    const number = words(panel, `${part}%`, 92, { x: 250, y: 304, w: 254, align: 'right', ...look })
    const [shown] = number.all
    if (shown) count(film, shown, 0, part, at + 0.55, 0.8, (n) => `${Math.round(n)}%`)
    return { panel, number }
  })
  say(film, box, 'Each milestone is one part.', PART, { ...low, until: SIDE })
  say(film, box, 'All other tasks are one more.', SIDE, { ...low, until: SUM })

  // The three numbers come down into the sum.
  const sum = words(box, '(60 + 0 + 50) ÷ 3 = 37%', 146, { ...low, y: 846, ...look })
  const ends = [SUM + 0.75, SUM + 1.15, SUM + 1.55, 0, 0]
  const order = [ends[0], ends[1], ends[1], ends[2], ends[2], SUM + 2.1, SUM + 2.25, SUM + 2.8]
  rise(film, sum.all, [...order.map((at) => at ?? 0), SUM + 2.95], { duration: 0.5 })
  for (const [i, { number }] of panels.entries()) {
    const [target, from] = [sum.all[i * 2], number.all[0]]
    if (!target || !from) continue
    const [a, b] = [from.getBoundingClientRect(), target.getBoundingClientRect()]
    const flying = words(box, ['60', '0', '50'][i] ?? '', 92, { x: a.left, y: a.top, ...look })
    const at = (ends[i] ?? 0) - 0.55
    flying.box.style.transformOrigin = '0 0'
    tl.fromTo(flying.box, { opacity: 0 }, { opacity: 1, duration: 0.01 }, at)
    const move = { x: b.left - a.left, y: b.top - a.top + 20, scale: 1.5, duration: 0.5 }
    tl.to(flying.box, { ...move, ease: 'power2.in' }, at)
    tl.to(flying.box, { opacity: 0, duration: 0.05, ease: 'none' }, at + 0.47)
    cue(at + 0.5, 'pop', { note: [67, 69, 71][i], gain: 0.8 })
  }
  cue(SUM + 2.1, 'tick', { note: 74 })
  const MOVE = SUM + 3
  tl.fromTo(filled, { scaleX: 0 }, { scaleX: 1, duration: 0.9, ease: 'power2.inOut' }, MOVE)
  const [shown] = far.all
  if (shown) count(film, shown, 0, 37, MOVE, 0.9, (n) => `${Math.round(n)}%`)
  cue(MOVE, 'rise', { long: 0.8, gain: 0.6 })
  cue(MOVE + 0.9, 'shine')

  // Habits go beside it, and leave the number alone.
  t = MOVE + 2.2
  leave(film, sum.all, t - 0.5, { each: 0.01 })
  tl.to(
    panels.map(({ panel }) => panel),
    { y: 760, duration: 0.55, ease: 'power2.in', stagger: 0.04 },
    t - 0.4,
  )
  const study = el(box, 'tile', { x: 120, y: 392, w: 1680, h: 250, r: 40 })
  study.dataset.area = 'education'
  tl.fromTo(study, { x: 1900 }, { x: 0, duration: 0.7 }, t + 0.15)
  words(study, 'Read 20 minutes', 72, { x: 44, y: 92, ...look })
  for (let i = 0; i < 7; i++) {
    const one = card(study, 'education', { x: 700 + i * 136, y: 66, w: 118, h: 118 }, { name: '' })
    one.box.style.background = '#fff'
    if (i !== 2) fill(film, one, t + 0.8 + i * 0.2)
  }
  s = say(film, box, 'Habits show how steady you are.|They never move the number.', t + 0.3, {
    ...{ x: 120, y: 740, size: 108, until: t + 4.6 },
  })

  // The colour of the goal goes down to everything in it.
  t = s
  tl.to(study, { x: -1900, duration: 0.5, ease: 'power2.in' }, t - 0.4)
  tl.to(
    exam,
    {
      x: 1390 - 960,
      y: ROW[0] + H / 2 - 247,
      scaleX: 880 / 1680,
      scaleY: H / 210,
      duration: 0.6,
      ease: 'glide',
    },
    t - 0.2,
  )
  hide([exam], t + 0.35)
  const under = (area: Area) => {
    const layer = el(box, '', { inset: '0' })
    const cards = [
      make(area, 'Goal', 'Pass my exam', 950, ROW[0], 880),
      make(area, 'Milestone', 'Mathematics', 950, 380, 430),
      make(area, 'Milestone', 'Physics', 1400, 380, 430),
      make(area, 'Task', 'Past questions', 950, 628, 430),
      make(area, 'Habit', 'Read', 1400, 628, 430),
    ]
    layer.append(...cards.map((one) => one.box))
    return { layer, cards }
  }
  const before = under('education')
  const [top] = before.cards
  if (top)
    tl.fromTo(top.box, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, t + 0.32)
  for (const [i, one] of before.cards.slice(1).entries())
    pop(film, one.box, t + 0.4 + i * 0.1, 62 + i * 2)
  const ties = [
    ...[1165, 1615].flatMap((x) => [
      down(x, ROW[0] + H, 380, t + 0.8),
      down(x, 380 + H, 628, t + 0.95),
    ]),
  ]
  const after = under('spiritual')
  const PAINT = t + 1.5
  tl.fromTo(
    after.layer,
    { clipPath: 'inset(100px 0px 980px 0px)' },
    { clipPath: 'inset(100px 0px 280px 0px)', duration: 1.3, ease: 'power1.inOut' },
    PAINT,
  )
  for (const [i, note] of [57, 60, 64].entries()) cue(PAINT + 0.15 + i * 0.42, 'pop', { note })
  s = say(film, box, 'Pick its colour.|All of it follows.', t + 0.2, {
    ...{ ...left, y: 390, size: 104, until: t + 3.7 },
  })

  // The goal goes, its tasks and habits stay, in the colour of their own area.
  t = s
  const CUT = t + 1.1
  const bin = card(
    box,
    'others',
    { x: 1150, y: 884, w: 480, h: H },
    {
      ...{ kind: 'Trash', name: 'For 30 days', glyph: 'trash-2', size: 50, small: 38 },
    },
  )
  pop(film, bin.box, t + 0.35, 57)
  hide(ties, CUT - 0.1)
  hide(
    before.cards.slice(0, 3).map((one) => one.box),
    CUT - 0.1,
  )
  for (const [i, one] of after.cards.slice(0, 3).entries()) {
    const to = { x: 1390 - one.mid[0], y: 958 - one.mid[1], scale: 0.1 }
    tl.to(one.box, { ...to, duration: 0.6, ease: 'power2.in' }, CUT + (2 - i) * 0.12)
    tl.to(one.box, { opacity: 0, duration: 0.05, ease: 'none' }, CUT + (2 - i) * 0.12 + 0.57)
  }
  tl.set(after.layer, { clipPath: 'none' }, CUT - 0.05)
  cue(CUT, 'whoosh', { long: 0.7, gain: 0.6 })
  cue(CUT + 0.85, 'thud', { gain: 0.7 })
  tl.to(
    after.cards.slice(3).map((one) => one.box),
    { opacity: 0, duration: 0.3 },
    CUT + 1,
  )
  s = say(film, box, 'Delete the goal?|Its tasks and|habits stay.', t + 0.1, {
    ...{ ...left, y: 330, size: 112, until: t + 4.3 },
  })

  // And in the end there is one day.
  t = s
  const rest = before.cards.slice(3)
  fall([bin], t - 0.3)
  const today = make('others', 'Day', 'Today', 950, ROW[4], 880)
  tl.fromTo(today.box, { y: 300 }, { y: -80, duration: 0.6 }, t)
  tl.to(
    rest.map((one) => one.box),
    { y: -62, duration: 0.6, ease: 'glide' },
    t,
  )
  for (const one of rest) down(one.mid[0], 628 + H - 62, ROW[4] - 80, t + 0.55)
  say(film, box, 'What’s due|is on Today.', t + 0.1, { ...left, y: 390, until: null })
  for (const [i, one] of rest.entries()) fill(film, one, t + 1.2 + i * 0.35)
  console.info('ends', t + 2.9)
}
