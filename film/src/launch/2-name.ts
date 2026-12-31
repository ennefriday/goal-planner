import { el, type Film, fill, leave, rise, scene, tile, words } from '../kit'
import { standing } from './3-goal'
import { on, starts } from './voice'

const LOGO = ['#f4614e', '#ff9d8f', '#6a57a3', '#3d2587']

/** The logo, the name, and what it is. */
export function name(film: Film) {
  const { tl, W, H, pick, cue } = film
  const START = on('This')
  const END = on('Set')
  const box = scene(film, START, END + 0.02, { background: 'var(--bg)' })

  // The full picture of coral shrinks to the first of four tiles.
  const side = pick(150, 170)
  const gap = side * 0.2
  const size = side * 2 + gap
  const nameSize = pick(250, 206)
  const mark = el(box, '', { w: size, h: size })
  const title = words(box, 'Goalwren', nameSize, { fontWeight: '800', letterSpacing: '-0.055em' })
  const full = title.box.offsetWidth
  const together = size + pick(64, 0) + full
  const markX = pick((W - together) / 2, (W - size) / 2)
  const markY = pick((H - size) / 2, 640)
  Object.assign(mark.style, { left: `${markX}px`, top: `${markY}px` })
  Object.assign(title.box.style, {
    left: `${pick(markX + size + 64, (W - full) / 2)}px`,
    top: `${pick(H / 2 - nameSize * 0.53, markY + size + 60)}px`,
  })
  const LAND = START + 0.55
  for (const [i, colour] of LOGO.entries()) {
    const [x, y] = [(i % 2) * (side + gap), Math.floor(i / 2) * (side + gap)]
    const part = el(mark, '', { x, y, w: side, h: side, r: side * 0.276, background: colour })
    if (i === 0) {
      tl.fromTo(
        part,
        { left: -markX - 40, top: -markY - 40, width: W + 80, height: H + 80, borderRadius: 0 },
        {
          left: 0,
          top: 0,
          width: side,
          height: side,
          borderRadius: side * 0.276,
          duration: 0.7,
          ease: 'glide',
        },
        START,
      )
    } else {
      tl.fromTo(
        part,
        { scale: 0 },
        { scale: 1, duration: 0.55, ease: 'pop' },
        LAND + (i - 1) * 0.09,
      )
      cue(LAND + (i - 1) * 0.09, 'pop', { note: [69, 72, 76][i - 1] ?? 72 })
    }
  }
  rise(film, title.all, on('Goalwren') + 0.02, { duration: 0.8 })
  cue(on('Goalwren'), 'shine', { gain: 0.7 })

  // One app for your goals…
  const OUT = on('One', 2) - 0.3
  tl.to(
    [mark, title.box],
    { y: pick(-90, -110), scale: 0.94, opacity: 0, duration: 0.32, ease: 'power2.in' },
    OUT,
  )
  const goalsLine = words(
    box,
    pick('One app for your goals,', 'One app for|your goals,'),
    pick(112, 104),
    {
      ...{ x: pick(0, 0), y: pick(74, 190), w: W, align: 'center', lineHeight: '1.04' },
    },
  )
  rise(film, goalsLine.all, starts(34, 5))
  const habitsLine = words(
    box,
    pick('and the small habits that get you there.', 'and the small|habits that get|you there.'),
    pick(98, 104),
    {
      ...{ x: 0, y: pick(74, 190), w: W, align: 'center', lineHeight: '1.04' },
    },
  )
  const SWAP = on('and') - 0.02
  leave(film, goalsLine.all, SWAP - 0.36, { each: 0.008 })
  rise(film, habitsLine.all, starts(39, 8))

  // …a goal, and the habits that come to it.
  const u = pick(250, 296)
  const g = pick(22, 24)
  const cols = pick(6, 3)
  const [ox, oy] = [(W - (cols * u + (cols - 1) * g)) / 2, pick(262, 620)]
  const at = (c: number, r: number) => ({ x: ox + c * (u + g), y: oy + r * (u + g) })
  const goalPlace = at(pick(2, 0), pick(0, 0))
  const goalW = pick(u * 2 + g, u * 3 + g * 2)
  const goalH = u * 2 + g
  const goal = el(box, 'tile', { ...goalPlace, w: goalW, h: goalH, r: u * 0.15 })
  goal.dataset.area = 'health'
  words(goal, 'Run 10 km', u * 0.33, { x: u * 0.16, y: u * 0.17, fontWeight: '800' })
  words(goal, 'My goal', u * 0.13, {
    x: u * 0.17,
    y: u * 0.58,
    color: 'var(--muted)',
    letterSpacing: '-0.01em',
  })
  const barW = goalW - u * 0.32
  const bar = el(goal, '', {
    x: u * 0.16,
    y: goalH - u * 0.34,
    w: barW,
    h: u * 0.14,
    r: u * 0.07,
    background: 'rgb(244 97 78 / 0.22)',
    overflow: 'hidden',
  })
  const done = el(bar, '', { inset: '0', borderRadius: `${u * 0.07}px`, background: 'var(--area)' })
  const [from, to] = [0, 53]
  const per = words(goal, `${to}%`, u * 0.56, {
    x: u * 0.15,
    y: goalH - u * 1.0,
    fontWeight: '800',
  })
  const POP = on('goals') - 0.12
  tl.fromTo(
    goal,
    { scale: 0, rotate: -5 },
    { scale: 1, rotate: 0, duration: 0.65, ease: 'pop' },
    POP,
  )
  cue(POP, 'thud', { gain: 0.7 })
  const count = { n: from }
  tl.to(
    count,
    {
      ...{ n: to, duration: 0.8, ease: 'power2.out' },
      onUpdate: () => {
        const [word] = per.all
        if (word) word.textContent = `${Math.round(count.n)}%`
        done.style.transform = `translateX(${count.n - 100}%)`
      },
    },
    // Before the habits are there: they never move a goal's progress.
    POP + 0.25,
  )

  const habits = [
    ['Run', 'health', 'heart-pulse', '18:00', at(pick(1, 0), pick(0, 2))],
    ['Drink water', 'health', 'droplets', '06:15', at(pick(4, 1), pick(0, 2))],
    ['Stretch', 'health', 'footprints', '06:30', at(pick(1, 2), pick(1, 2))],
    ['Read 20 minutes', 'education', 'graduation-cap', '07:30', at(pick(4, 0), pick(1, 3))],
    ['Call Mum', 'relationships', 'users', '19:00', at(pick(0, 1), pick(0, 3))],
    ['Pray', 'spiritual', 'flame', '12:00', at(pick(5, 2), pick(1, 3))],
    ['Wake up', 'personal', 'user', '06:00', at(pick(0, 0), pick(1, 4))],
    ['Note what I spend', 'financial', 'wallet', '20:30', at(pick(5, 1), pick(0, 4))],
    ['Rest', 'mental', 'brain', '22:00', at(pick(2, 2), pick(2, 4))],
    ['Water the plants', 'financial', 'leaf', '08:00', at(3, 2)],
  ] as const
  const FIRST = on('small') - 0.06
  for (const [i, [label, area, glyph, time, place]] of habits.entries()) {
    if (film.tall && i === 9) continue
    const one = tile(box, area, { ...place, w: u, h: u }, { name: label, glyph, time })
    const t = FIRST + i * 0.085
    const [dx, dy] = [
      place.x + u / 2 - (goalPlace.x + goalW / 2),
      place.y + u / 2 - (goalPlace.y + goalH / 2),
    ]
    tl.fromTo(
      one.box,
      { x: dx * 1.6, y: dy * 1.6 + 60, scale: 0.4, opacity: 0, rotate: (i % 2 ? 1 : -1) * 14 },
      { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, duration: 0.55 },
      t,
    )
    cue(t + 0.2, 'tick', { note: 60 + (i % 5) * 2, gain: 0.5, pan: dx / W })
    fill(film, one, t + 0.72 + i * 0.03, i % 2 === 1)
    tl.to(
      one.box,
      { y: H, rotate: (i % 2 ? 1 : -1) * 20, duration: 0.42, ease: 'power2.in' },
      END - 0.58 + (i % 4) * 0.03,
    )
  }
  // The habits let go, and the goal becomes the phone of the next picture.
  const GO = END - 0.56
  leave(film, habitsLine.all, GO + 0.04, { each: 0.012 })
  const to_ = standing(film)
  const screenH = (to_.w * 0.944 * 844) / 390 + to_.w * 0.056
  tl.to([...goal.children], { opacity: 0, duration: 0.16, ease: 'none' }, GO)
  tl.to(
    goal,
    {
      ...{ left: to_.x, top: to_.y, width: to_.w, height: screenH, borderRadius: to_.w * 0.135 },
      ...{ duration: 0.46, ease: 'glide' },
    },
    GO,
  )
  cue(GO, 'whoosh', { long: 0.6, gain: 0.6, pan: 0.3 })
}
