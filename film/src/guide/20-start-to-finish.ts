import { type Look, makeBlocks, mixLook } from '../blocks'
import {
  type Area,
  between,
  clamp,
  door,
  el,
  type Film,
  icon,
  leave,
  NOTE,
  rise,
  scene,
  tap,
  words,
} from '../kit'
import { outro } from '../launch/8-end'
import { cut } from '../photo'
import { chapter, INTRO, phoneOn, say } from './kit'

export const duration = 56.6
const [W, H] = [1920, 1080]
const NIGHT = '#121118'
const MOON = '#f4f3f8'

/** What gets done on this day, in the order of the day. It fills the small row that stays through all of it. */
const DAY: Area[] = [
  ...(['personal', 'health', 'education', 'health'] as const),
  ...(['spiritual', 'health', 'relationships', 'financial'] as const),
]

/** One day from waking to sleeping in one go, every part of the app in its place. Then the end of the film. */
export async function build(film: Film) {
  const { tl, cue, stage } = film
  const box = chapter(film, 20, duration)
  const cover = stage.lastElementChild as HTMLElement
  const head = stage.querySelector('.head') as HTMLElement
  // Over this many colours only the number stays at the top.
  head.classList.remove('head')
  const said = { x: 112, y: 500, size: 116 }
  /** The time stays where it is while everything around it changes. */
  const clock = (parent: Element, time: string, at: number, until: number) =>
    say(film, parent, time, at, { x: 104, y: 160, size: 320, until })

  // The day in small: one tile for each thing done.
  const row = el(stage, '', { x: 112, y: 878, w: 772, h: 124, r: 38, zIndex: '8' })
  row.style.background = 'var(--bg)'
  const marks = DAY.map((area, i) => {
    const mark = el(row, 'tile', { x: 22 + i * 92, y: 20, w: 84, h: 84, r: 20 })
    mark.dataset.area = area
    const solid = el(mark, 'solid')
    const on = el(mark, 'on')
    icon(on, 'check', 44, { x: 20, y: 20, strokeWidth: '3' })
    return (at: number) => {
      tl.to([solid, on], { opacity: 1, duration: 0.16, ease: 'none' }, at)
      tl.fromTo(
        mark,
        { scale: 1.25 },
        { scale: 1, duration: 0.45, ease: 'pop', immediateRender: false },
        at,
      )
    }
  })
  tl.set(row, { opacity: 0 }, 0)

  // Still dark. A reminder.
  const night = scene(film, 0, INTRO + 5, { background: NIGHT, color: MOON })
  box.append(night)
  tl.set(head, { color: MOON }, 0)
  let t = INTRO + 0.35
  const wake = t + 0.95
  const large = { x: 0, y: 130, w: W, align: 'center', size: 480 }
  say(film, night, '5:59', t, { ...large, until: wake + 0.2 })
  say(film, night, '6:00', wake, { ...large, until: wake + 3.1 })
  const card = el(night, '', { x: 480, y: 660, w: 960, h: 268, r: 60, background: '#fff' })
  card.style.color = '#17161f'
  for (const [i, colour] of ['#f4614e', '#ff9d8f', '#6a57a3', '#3d2587'].entries())
    el(card, '', {
      ...{ x: 54 + (i % 2) * 32, y: 48 + Math.floor(i / 2) * 32, w: 27, h: 27, r: 8 },
      background: colour,
    })
  words(card, 'Goalwren · now', 40, { x: 136, y: 56, color: '#5d5b6b', letterSpacing: '-0.015em' })
  words(card, 'Morning', 76, { x: 54, y: 126, fontWeight: '800' })
  words(card, 'It’s time.', 48, { x: 400, y: 148, color: '#5d5b6b', letterSpacing: '-0.015em' })
  const bell = icon(card, 'bell', 100, { x: 806, y: 82, strokeWidth: '2.2' })
  tl.fromTo(
    card,
    { y: 500, rotate: 3 },
    { y: 0, rotate: 0, duration: 0.6, ease: 'pop' },
    wake + 0.35,
  )
  tl.fromTo(
    bell,
    { rotate: 0 },
    {
      ...{ rotate: 16, duration: 0.08, yoyo: true, repeat: 9, ease: 'sine.inOut' },
      transformOrigin: '50% 10%',
    },
    wake + 0.7,
  )
  cue(wake + 0.5, 'shine')
  const UP = wake + 2.9
  tap(film, night, 960, 794, UP, 120)

  // Light. The routine, one step after the other.
  const morning = door(film, null, UP + 0.05, UP + 6.4, [960, 794], 260)
  tl.set(head, { color: '#17161f' }, UP + 0.35)
  tl.set(row, { opacity: 1 }, UP + 0.5)
  tl.fromTo(row, { y: 260 }, { y: 0, duration: 0.6 }, UP + 0.5)
  clock(morning, '6:00', UP + 0.35, UP + 6)
  const one = phoneOn(film, morning, { x: 1190, y: 110, w: 560, at: UP + 0.3 })
  one.show('routine-run-1', 0)
  say(film, morning, 'Your routine,|step by step.', UP + 0.7, { ...said, until: UP + 6 })
  for (const [i, name] of ['routine-run-2', 'routine-run-3', 'routine-run-last'].entries()) {
    const at = UP + 1.6 + i * 0.85
    one.tap('button:Done', at)
    one.show(name, at + 0.12, 'push')
    if (i < 2) {
      marks[i]?.(at)
      cue(at + 0.02, 'pop', { note: NOTE[DAY[i] ?? 'health'] })
    }
  }
  const DONE = UP + 4.15
  tl.to(head, { opacity: 0, duration: 0.2, ease: 'none' }, DONE)
  one.tap('button:Done', DONE)
  const full = door(film, 'health', DONE + 0.05, DONE + 2.6, [1470, 700], 300)
  cue(DONE + 0.05, 'pop', { note: NOTE.health, gain: 1.1 })
  cue(DONE + 0.5, 'shine')
  icon(full, 'check', 420, { x: 1180, y: 250, strokeWidth: '2.4' })
  clock(full, '6:40', DONE + 0.4, DONE + 2.3)
  say(film, full, 'The morning|is done.', DONE + 0.45, { ...said, until: DONE + 2.3 })

  // What matters today.
  const PLAN = DONE + 2.05
  const plan = door(film, null, PLAN, PLAN + 7.5, [1400, 480], 300)
  clock(plan, '7:00', PLAN + 0.35, PLAN + 3.6)
  say(film, plan, 'Choose what|matters.', PLAN + 0.45, { ...said, until: PLAN + 3.6 })
  /** A piece of a real page, large, on whatever colour is there. */
  const piece = (
    parent: Element,
    photo: string,
    [px, py, w, h]: [number, number, number, number],
    [x, y, by]: [number, number, number],
    at: number,
  ) => {
    const card = el(parent, '', { x, y, w: w * by, h: h * by })
    cut(card, photo, [px, py, w, h], { x: 0, y: 0, scale: by, r: 22 })
    tl.fromTo(card, { y: H, rotate: 6 }, { y: 0, rotate: 0, duration: 0.7 }, at)
    return card
  }
  const by2 = 2.06
  const two = piece(plan, 'morning-open', [0, 349, 390, 495], [1010, 30, by2], PLAN + 0.3)
  two.style.boxShadow = '0 30px 70px rgb(23 22 31 / 0.16)'
  two.style.borderRadius = '46px'
  const chosen = (spot: [number, number, number, number], at: number) => {
    const [sx, sy] = spot
    const change = cut(two, 'morning-chosen', spot, {
      ...{ x: sx * by2, y: (sy - 349) * by2, scale: by2, r: 0 },
    })
    tl.fromTo(change, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, at)
  }
  for (const [i, y] of [549, 605].entries()) {
    const at = PLAN + 1.75 + i * 0.6
    tap(film, two, 36 * by2, (y + 28 - 349) * by2, at, 100)
    chosen([16, y, 358, 56], at)
    cue(at + 0.02, 'tick', { note: 72 + i * 4, gain: 1 })
  }
  chosen([16, 730, 358, 34], PLAN + 2.35)
  tl.to(two, { y: 1300, rotate: 8, duration: 0.6, ease: 'power2.in' }, PLAN + 3.2)

  /** A real tile, pale. A tap fills it, and its colour then fills everything. Gives the place of the tap. */
  const [bx, by, big] = [1010, 230, 4.35]
  const habit = (parent: Element, name: string, time: string, at: number, n: number): number => {
    const key = `tile:${name}`
    const holder = el(parent, '', { x: bx, y: by, w: 174 * big, h: 158 * big })
    cut(holder, n < 4 ? 'today-0' : 'today-long', key, { x: 0, y: 0, scale: big })
    const done = cut(holder, 'evening-face', key, { x: 0, y: 0, scale: big })
    tl.fromTo(holder, { x: W - bx + 160, rotate: 10 }, { x: 0, rotate: 0, duration: 0.55 }, at)
    const press = at + 1.05
    const area = DAY[n] ?? 'health'
    tap(film, parent, bx + 87 * big, by + 79 * big, press, 130)
    tl.fromTo(done, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, press)
    tl.to(holder, { scale: 0.95, duration: 0.09, ease: 'power2.out' }, press - 0.06)
    tl.to(holder, { scale: 1, duration: 0.4, ease: 'pop' }, press + 0.04)
    cue(press + 0.02, 'pop', { note: NOTE[area], gain: 1.1 })
    marks[n]?.(press)
    clock(parent, time, at + 0.02, press + 0.75)
    return press + 0.55
  }
  const middle: [number, number] = [bx + 87 * big, by + 79 * big]
  t = habit(plan, 'Read 20 minutes', '7:30', PLAN + 3.65, 2)

  // A task, and the goal behind it.
  const work = door(film, 'education', t, t + 7, middle, 500)
  clock(work, '10:00', t + 0.35, t + 5.1)
  const three = phoneOn(film, work, { x: 1190, y: 110, w: 560, at: t + 0.3 })
  three.show('task-before-tick', 0)
  three.near([0, 380, 390, 150], t + 0.8, { zoom: 1.4, to: [1440, 560] })
  say(film, work, 'A task is|ticked,', t + 0.45, { ...said, until: t + 2.75 })
  const tick = t + 2.1
  three.tap('tick:Buy running shoes', tick)
  three.change('task-ticked', ['row:Buy running shoes', [8, 404, 44, 44]], tick)
  marks[3]?.(tick)
  cue(tick + 0.02, 'pop', { note: NOTE.health })
  three.show('goal-timeline', t + 2.7, 'push')
  three.near([16, 82, 358, 218], t + 2.7, { zoom: 1.45, to: [1450, 520], long: 0.8 })
  // The line draws itself: what covers it goes to the right.
  const page = three.glass.lastElementChild
  if (page) {
    const s = three.scale
    const hide = el(page, '', { x: 10 * s, y: 158 * s, w: 376 * s, h: 114 * s })
    Object.assign(hide.style, { background: 'var(--bg)', transformOrigin: '100% 50%' })
    tl.to(hide, { scaleX: 0, duration: 1.2, ease: 'power1.inOut' }, t + 3.3)
    cue(t + 3.3, 'rise', { long: 1.1, gain: 0.6 })
  }
  say(film, work, 'and its goal|moves.', t + 2.75, { ...said, until: t + 5.1 })
  three.move(t + 4.85, { y: 1300, turn: 8, long: 0.5 })

  // Noon, evening, night: one colour opens into the next.
  t = habit(work, 'Pray', '12:00', t + 5.1, 4)
  for (const [i, [name, time, colour]] of (
    [
      ['Run', '18:00', 'spiritual'],
      ['Call Mum', '19:00', 'health'],
      ['Write down what I spend', '20:30', 'relationships'],
    ] as const
  ).entries()) {
    const ground = door(film, colour, t, t + 3, middle, 500)
    if (i === 0) say(film, ground, 'And then|the run.', t + 0.35, { ...said, until: t + 1.75 })
    t = habit(ground, name, time, t + 0.35, 5 + i)
  }

  // How it was.
  const evening = door(film, 'financial', t, t + 5, middle, 500)
  clock(evening, '21:00', t + 0.35, t + 4)
  say(film, evening, 'How was it?|One tap.', t + 0.45, { ...said, until: t + 4 })
  const ask = piece(evening, 'evening-card', [16, 132, 358, 140], [880, 320, 2.6], t + 0.35)
  tap(film, ask, (262 - 16) * 2.6, (222 - 132) * 2.6, t + 1.8, 110)
  const told = cut(evening, 'evening-face', [16, 132, 358, 423], {
    x: 960,
    y: 70,
    scale: 2.2,
    r: 22,
  })
  tl.fromTo(told, { opacity: 0 }, { opacity: 1, duration: 0.12, ease: 'none' }, t + 1.95)
  tl.fromTo(told, { scale: 0.8 }, { scale: 1, duration: 0.45, ease: 'pop' }, t + 1.95)
  tl.to(ask, { opacity: 0, duration: 0.12, ease: 'none' }, t + 1.95)
  cue(t + 2.17, 'pop', { note: 72 })

  // A few lines.
  const WRITE = t + 3.85
  const write = door(film, null, WRITE, WRITE + 4.6, [1440, 560], 400)
  clock(write, '21:30', WRITE + 0.35, WRITE + 3.6)
  say(film, write, 'A few lines,|only for you.', WRITE + 0.45, { ...said, until: WRITE + 3.6 })
  const five = phoneOn(film, write, { x: 1190, y: 110, w: 560, at: WRITE + 0.3 })
  five.show('journal-writing', 0)
  five.near([16, 130, 358, 360], WRITE + 0.9, { zoom: 1.36, to: [1450, 540] })
  const shut = el(write, '', { x: 1700, y: 190, w: 140, h: 140, r: 44, background: '#17161f' })
  icon(shut, 'lock', 74, { x: 33, y: 31, color: '#fff' })
  tl.fromTo(shut, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, WRITE + 1.9)
  cue(WRITE + 1.9, 'tick', { note: 60, gain: 0.9 })

  // One more tile for the year.
  const YEAR = WRITE + 3.45
  five.move(YEAR, { y: 1300, turn: 8, long: 0.5 })
  tl.to(shut, { scale: 0, duration: 0.2 }, YEAR)
  const wall = door(film, null, YEAR + 0.1, YEAR + 5.6, [1450, 540], 300)
  clock(wall, '22:00', YEAR + 0.45, YEAR + 3.9)
  say(film, wall, 'One more tile|in the year.', YEAR + 0.55, { ...said, until: YEAR + 3.9 })
  const zoom = 2.55
  const [yx, yy, top] = [940, 210, 124]
  const year = cut(wall, 'block-year', [8, top, 374, 260], { x: yx, y: yy, scale: zoom, r: 0 })
  tl.fromTo(year, { x: W - yx }, { x: 0, duration: 0.7 }, YEAR + 0.35)
  // Today is the last one, with a ring.
  const [dx, dy] = [yx + (340 - 8) * zoom, yy + (318 - top) * zoom]
  const pale = el(wall, '', { x: dx - 17, y: dy - 17, w: 34, h: 34, r: 8 })
  pale.style.background = '#e4e3ea'
  tl.fromTo(pale, { x: W - yx }, { x: 0, duration: 0.7 }, YEAR + 0.35)
  const LAST = YEAR + 2
  // The whole small row becomes that tile.
  tl.to(
    row,
    {
      ...{ x: dx - 112 - 386, y: dy - 878 - 62, scale: 0.04, duration: 0.7, ease: 'glide' },
      transformOrigin: '50% 50%',
    },
    LAST - 0.72,
  )
  tl.to(row, { opacity: 0, duration: 0.05 }, LAST)
  tl.to(pale, { opacity: 0, duration: 0.05 }, LAST)
  const pulse = el(wall, '', { x: dx - 40, y: dy - 40, w: 80, h: 80, r: 24 })
  pulse.style.border = '8px solid var(--ink)'
  tl.fromTo(pulse, { scale: 0.5, opacity: 0 }, { opacity: 1, duration: 0.05 }, LAST)
  tl.to(pulse, { scale: 2.4, opacity: 0, duration: 0.7 }, LAST + 0.02)
  cue(LAST - 0.7, 'whoosh', { long: 0.7, gain: 0.5 })
  cue(LAST, 'pop', { note: 60, gain: 1.2 })
  cue(LAST + 0.05, 'pop', { note: 72, gain: 0.8 })

  // And out of that tile comes the night.
  const SLEEP = YEAR + 3.75
  const dark = door(film, null, SLEEP, SLEEP + 3.6, [dx, dy], 60)
  Object.assign(dark.style, { background: NIGHT, color: MOON })
  say(film, dark, 'Good night.', SLEEP + 0.5, {
    ...{ x: 0, y: 400, w: W, align: 'center', size: 230, until: SLEEP + 2.5 },
  })
  tl.to(cover, { opacity: 0, duration: 0.3, ease: 'none' }, SLEEP)

  // One day. Today.
  const LIGHT = SLEEP + 2.4
  const last = door(film, null, LIGHT, duration + 1, [960, 540], 120)
  last.style.zIndex = '10'
  const canvas = el(last, '', { inset: '0' }, 'canvas') as HTMLCanvasElement
  Object.assign(canvas, { width: W, height: H })
  const blocks = await makeBlocks(canvas, false)
  const low: Look = {
    ...{ target: [-3, 1, 2], yaw: -0.75, pitch: 0.22, dist: 21 },
    shift: [0, -0.62],
  }
  const above: Look = {
    ...{ target: [0, 0, 0], yaw: 0, pitch: Math.PI / 2, dist: 66 },
    shift: [0, -0.4],
  }
  const TURN = LIGHT + 2.2
  const OUT = TURN + 3.6
  film.onFrame.push((time) => {
    if (time < LIGHT || time > OUT + 1.6) return
    const way = between(time, LIGHT + 0.2, OUT - 0.6)
    blocks.draw({
      ...{ look: mixLook(low, above, way), week: 0, lit: 0, today: 0, area: 'health' },
      land: between(time, LIGHT - 0.4, LIGHT + 1.7) ** 0.7,
      flat: between(way, 0.4, 0.95),
      // Pale until the word is there.
      done: (_, roll) => clamp((time - TURN - 0.25 - roll * 1.5) / 0.35),
      gone: between(time, OUT - 0.1, OUT + 0.75),
    })
  })
  const heavy = { fontWeight: '800', letterSpacing: '-0.055em' }
  const size = 300
  const [oneWord, toWord, dayWord] = ['One', 'to', 'day'].map((word) =>
    words(last, word, size, { y: 44, ...heavy }),
  )
  if (!oneWord || !toWord || !dayWord) return
  const [w1, w2, w3] = [oneWord, toWord, dayWord].map((word) => word.box.offsetWidth) as [
    number,
    number,
    number,
  ]
  const [space, stop] = [size * 0.2, size * 0.18]
  const x1 = (W - w1 - space - w3 - stop) / 2
  // Set tight, the two make one word.
  const tight = size * 0.055
  const x2 = (W - w2 - w3 - stop + tight) / 2
  oneWord.box.style.left = `${x1}px`
  toWord.box.style.left = `${x2}px`
  dayWord.box.style.left = `${x1 + w1 + space}px`
  const dot = el(last, '', {
    ...{ x: x1 + w1 + space + w3 + size * 0.03, y: 44 + size * 0.79 },
    ...{ w: size * 0.145, h: size * 0.145, r: size * 0.04, background: '#f4614e' },
  })
  rise(film, [...oneWord.all, ...dayWord.all], [LIGHT + 0.6, LIGHT + 0.8], { duration: 0.8 })
  tl.fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.45, ease: 'pop' }, LIGHT + 1.2)
  cue(LIGHT + 1.2, 'pop', { note: 69, gain: 0.7 })
  leave(film, oneWord.all, TURN - 0.3)
  const back = x2 + w2 - tight - (x1 + w1 + space)
  tl.to([dayWord.box, dot], { x: back, duration: 0.6, ease: 'glide' }, TURN - 0.15)
  rise(film, toWord.all, TURN + 0.12, { duration: 0.7 })
  cue(TURN - 0.15, 'whoosh', { long: 0.6, gain: 0.6 })
  cue(TURN + 0.4, 'thud', { gain: 0.8 })
  cue(TURN + 0.5, 'rise', { long: 2, gain: 0.7 })
  leave(film, [...toWord.all, ...dayWord.all], OUT + 0.05)
  tl.to(dot, { scale: 0, duration: 0.3, ease: 'power2.in' }, OUT + 0.05)
  cue(OUT, 'whoosh', { long: 1, gain: 0.7 })
  outro(film, last, OUT + 0.42)
}
