import { el, type Film, fill, leave, rise, words } from '../kit'
import { cut } from '../photo'
import { caption, card, chapter, clear, float, fly, head, INTRO, phoneOn, pop, say } from './kit'

export const duration = 42

/** One line to write it down, five groups, a tick, and everything one task can hold. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 9, duration, [1360, 700])
  float(film, box)

  // The line at the top of the tasks, as large as the picture.
  let t = INTRO + 0.1
  const big = 4.3
  const [fx, fy, top] = [156, 470, 164]
  const line = cut(box, 'tasks-quick-added', [8, top, 374, 114], { x: fx, y: fy, scale: big, r: 0 })
  tl.fromTo(line, { y: 700 }, { y: 0, duration: 0.7 }, t)
  const part = (name: string, [x, y, w, h]: [number, number, number, number], r = 0) =>
    cut(line, name, [x, y, w, h], { x: (x - 8) * big, y: (y - top) * big, scale: big, r })
  const title = { x: 160, y: 200, size: 170 }
  let s = say(film, box, 'Type it. Press Enter.', t + 0.15, { ...title, until: t + 4 })
  const blank = el(line, '', {
    ...{ x: 58 * big, y: 20 * big, w: 100 * big, h: 26 * big, background: 'var(--surface)' },
  })
  const typed = part('tasks-quick-add', [67, 184, 196, 28])
  const enter = part('tasks-quick-add', [325, 175, 46, 46], 8)
  const WRITE = t + 0.85
  const letters = 25
  for (let i = 0; i <= letters; i++) {
    const right = 194 - (i * 192) / letters
    tl.set(typed, { clipPath: `inset(0px ${right * big}px 0px 0px)` }, WRITE + i * 0.055)
    if (i % 3 === 1) cue(WRITE + i * 0.055, 'type', { gain: 0.5 })
  }
  typed.style.clipPath = 'inset(0px 100% 0px 0px)'
  tl.fromTo([blank, enter], { opacity: 0 }, { opacity: 1, duration: 0.01 }, WRITE)
  const PRESS = WRITE + 2
  tl.to(enter, { scale: 0.88, duration: 0.09, yoyo: true, repeat: 1 }, PRESS - 0.09)
  cue(PRESS, 'thud', { gain: 0.6 })
  tl.set([blank, enter], { opacity: 0 }, PRESS + 0.1)
  tl.to(typed, { y: 420, opacity: 0, duration: 0.4, ease: 'power2.in' }, PRESS + 0.1)
  t = say(film, box, 'The line stays ready.', s, { ...title, until: s + 2.1 })
  tl.to(line, { y: -1300, duration: 0.55, ease: 'power2.in' }, t - 0.45)

  // The groups: the words on the left go with the list on the right.
  const phone = phoneOn(film, box, { x: 1130, y: 120, w: 640, at: t - 0.35 })
  phone.show('tasks-long', 0)
  phone.near([0, 240, 390, 330], t + 0.45, { zoom: 1.45, to: [1420, 540], long: 0.7 })
  const groups = [
    ['Overdue', 0],
    ['Today', 120],
    ['This week', 244],
    ['Later', 490],
    ['No date', 490],
  ] as const
  const FIRST = t + 0.55
  const EACH = 1.15
  const END = FIRST + EACH * groups.length + 0.35
  for (const [i, [name, y]] of groups.entries()) {
    const at = FIRST + i * EACH
    const word = words(box, name, 138, {
      ...{ x: 120, y: 142 + i * 164, fontWeight: '800', letterSpacing: '-0.05em' },
    })
    rise(film, word.all, t + 0.1 + i * 0.06)
    tl.fromTo(
      word.box,
      { opacity: 1 },
      { opacity: 0.14, duration: 0.25, ease: 'none' },
      FIRST - 0.2,
    )
    tl.to(word.box, { opacity: 1, duration: 0.18, ease: 'none' }, at)
    if (i < groups.length - 1)
      tl.to(word.box, { opacity: 0.14, duration: 0.25, ease: 'none' }, at + EACH)
    leave(film, word.all, END - 0.5 + i * 0.03)
    cue(at, 'tick', { note: 60 + i * 2, gain: 0.8, pan: -0.4 })
    if (i && y !== groups[i - 1]?.[1]) phone.scroll(y, at - 0.15, 0.7)
  }

  // A tick, near.
  t = END
  phone.show('task-before-tick', t - 0.45)
  phone.near('row:Buy running shoes', t - 0.4, { zoom: 2.25, to: [960, 430], long: 0.8 })
  s = caption(film, box, 'One tap, and it’s done.', t + 0.2, { size: 84, until: t + 3 })
  phone.tap('tick:Buy running shoes', t + 0.95)
  phone.change('task-ticked', [[8, 392, 374, 74]], t + 0.95)
  cue(t + 0.97, 'pop', { note: 69 })

  // Held and moved: the real rows make room.
  t = s
  phone.show('tasks-long', t - 0.35)
  phone.near([16, 521, 358, 200], t - 0.3, { zoom: 2, to: [960, 440] })
  s = caption(film, box, 'Hold one to move it.', t + 0.2, { size: 84, until: t + 3.6 })
  const { glass, scale } = phone
  const MOVE = t + 1.15
  const group = el(glass, '', {
    ...{ y: 519 * scale, w: 390 * scale, h: 206 * scale, background: 'var(--bg)' },
  })
  tl.fromTo(group, { opacity: 0 }, { opacity: 1, duration: 0.01 }, MOVE - 0.4)
  const rows = [521, 588, 656].map((y) =>
    cut(group, 'tasks-long', [8, y + 1, 374, 65], {
      ...{ x: 8 * scale, y: (y + 1 - 519) * scale, scale, r: 12 },
    }),
  )
  const [one, two, held] = rows
  if (one && two && held) {
    group.append(held)
    const dot = el(group, 'tap', { x: 250 * scale, y: 142 * scale, w: 84, h: 84 })
    tl.fromTo(
      dot,
      { opacity: 0, scale: 1.6 },
      { opacity: 1, scale: 1, duration: 0.25 },
      MOVE - 0.35,
    )
    tl.to(held, { scale: 1.05, duration: 0.25, ease: 'pop' }, MOVE - 0.1)
    tl.to(
      held,
      { boxShadow: '0 16px 44px rgb(23 22 31 / 0.24)', duration: 0.2, ease: 'none' },
      MOVE - 0.1,
    )
    tl.to([held, dot], { y: -135 * scale, duration: 0.85, ease: 'glide' }, MOVE + 0.15)
    tl.to(two, { y: 68 * scale, duration: 0.35 }, MOVE + 0.42)
    tl.to(one, { y: 68 * scale, duration: 0.35 }, MOVE + 0.62)
    tl.to(held, { scale: 1, boxShadow: '0 0 0 rgb(23 22 31 / 0)', duration: 0.25 }, MOVE + 1.15)
    tl.to(dot, { opacity: 0, scale: 1.7, duration: 0.3 }, MOVE + 1.15)
    cue(MOVE - 0.1, 'tap')
    cue(MOVE + 0.45, 'tick', { note: 62, gain: 0.7 })
    cue(MOVE + 0.65, 'tick', { note: 64, gain: 0.7 })
    cue(MOVE + 1.17, 'pop', { note: 67 })
  }

  // One task opens, and its sheet unfolds over the whole picture.
  t = s
  phone.show('task-before-tick', t - 0.3)
  phone.move(t - 0.35, { x: 1060, y: 110, zoom: 1, long: 0.7 })
  const gone = say(film, box, 'Open one|for more.', t + 0.1, {
    ...{ x: 116, y: 380, size: 170, until: t + 2.6 },
  })
  phone.tap('row:Sign up for the race', t + 0.75)
  phone.show('task-sheet-long', t + 0.95, 'up')
  phone.scroll(490, t + 1.3, 0.7)
  t = gone - 0.2
  head(film, 0, t + 0.4)
  const pieces = [
    [[14, 600, 356, 50], 80, 160, 846],
    [[24, 662, 342, 240], 104, 320, 798],
    [[24, 921, 342, 57], 1010, 170, 800],
    [[24, 978, 342, 57], 1010, 312, 800],
    [[24, 1035, 342, 57], 1010, 454, 800],
    [[24, 1092, 342, 57], 1010, 596, 800],
    [[24, 1149, 342, 88], 1010, 738, 800],
  ] as const
  const flown = pieces.map(([spot, x, y, w], i) => {
    const at = t + 0.05 + i * 0.13
    cue(at + 0.4, 'tick', { note: 60 + ([0, 2, 4, 7, 9, 12, 14][i] ?? 0), gain: 0.6 })
    const from = [...phone.seen([...spot], t)]
    return fly(
      film,
      box,
      'task-sheet-long',
      [...spot],
      { from, to: [x, y, w], at, long: 0.8 },
      {
        r: 0,
        quiet: true,
      },
    )
  })
  phone.move(t + 0.15, { x: 1060, y: 1400, zoom: 0.95, long: 0.8 })

  // The reminder stays and opens.
  t += 4.1
  const reminder = flown[3]
  clear(
    film,
    flown.filter((piece) => piece !== reminder),
    t - 0.1,
  )
  const choices = fly(
    film,
    box,
    'task-remind',
    [24, 805, 342, 222],
    { from: [1010, 312, 800], to: [420, 116, 1080], at: t, long: 0.8 },
    { r: 0 },
  )
  if (reminder) tl.to(reminder, { opacity: 0, duration: 0.1, ease: 'none' }, t)
  s = caption(film, box, 'It reminds you when you want.', t + 0.8, { size: 76, until: t + 3.6 })
  tl.to(choices, { y: -1000, duration: 0.5, ease: 'power2.in' }, s - 0.35)

  // The last item of a checklist offers to finish the task.
  t = s
  head(film, 1, t)
  const items = ['Check the date', 'Choose the 10 km', 'Pay the entry fee', 'Print my number']
  const list = items.map((name, i) => {
    const at = { x: 110, y: 212 + i * 172, w: 800, h: 146 }
    const item = card(box, 'health', at, { name, ring: true, size: 56 })
    tl.fromTo(item.box, { x: -1100 }, { x: 0, duration: 0.6 }, t + i * 0.08)
    if (i < 2) fill(film, item, 0.1, true)
    return item
  })
  cue(t + 0.1, 'whoosh', { long: 0.5, gain: 0.5 })
  const right = { x: 1020, y: 360, size: 122 }
  s = say(film, box, 'All ticked?|It offers to|finish the task.', t + 0.3, {
    ...right,
    until: t + 4.7,
  })
  for (const [i, item] of list.slice(2).entries()) fill(film, item, t + 1.2 + i * 0.55)
  const JOIN = t + 2.5
  for (const [i, item] of list.entries())
    tl.to(item.box, { y: (1.5 - i) * 172, duration: 0.45, ease: 'glide' }, JOIN + i * 0.02)
  const whole = card(
    box,
    'health',
    { x: 90, y: 380, w: 840, h: 300 },
    { kind: 'Task', name: 'Sign up for the race', glyph: 'circle-check', ring: true, size: 76 },
  )
  pop(film, whole.box, JOIN + 0.35, 67)
  tl.to(
    list.map((item) => item.box),
    { opacity: 0, duration: 0.05, ease: 'none' },
    JOIN + 0.6,
  )
  fill(film, whole, JOIN + 1.15)

  // What is due stands on Today too.
  t = s
  tl.to(whole.box, { x: -1100, duration: 0.5, ease: 'power2.in' }, t - 0.4)
  phone.show('today-long', t - 0.5)
  phone.scroll(306, t - 0.45, 0.1)
  phone.near([16, 780, 358, 240], t - 0.35, { zoom: 1.55, to: [1360, 540], long: 0.9 })
  const left = { x: 116, y: 390, size: 168 }
  s = say(film, box, 'Due today?|It’s on Today.', t + 0.3, { ...left, size: 128, until: t + 2.8 })
  phone.lift('row:Buy running shoes', t + 0.9, s - 0.2, { by: 1.08 })
  say(film, box, 'Late?|It says so.', s, { ...left, size: 150, until: null })
  phone.lift('row:Renew my library card', s + 0.5, duration + 1, { by: 1.08 })
}
