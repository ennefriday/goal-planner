import { el, type Film, rise, words } from '../kit'
import { cut, place } from '../photo'
import { badge, caption, chapter, ground, INTRO, note, phoneOn, say } from './kit'

const [PALE, NIGHT, DARK] = ['#dbe6e7', '#121118', '#330700']

export const duration = 49

/** One list for the day: tap, tap again, hold, count, go back, choose the look. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 4, duration, [960, 640])

  // What the phone stands on. It takes the colour of whatever was just done.
  const back = el(box, '', { inset: '0' })
  ground(film, back, 'personal', INTRO - 0.4, 'up', 0.1)
  const line = film.stage.querySelector('.head')
  if (line) tl.set(line, { visibility: 'hidden' }, INTRO + 0.02)
  badge(film, 0, INTRO + 0.8)

  // It opens in the middle, and then makes room for words.
  const phone = phoneOn(film, box, { x: 640, y: 150, w: 640, at: INTRO - 0.05 })
  phone.show('today-0', 0)
  const right = { x: 1180, y: 110, zoom: 0.92, turn: 0 }
  let t = INTRO + 1.1
  phone.move(t, right)
  let s = say(film, box, 'Everything|for today.|One page.', t + 0.35, {
    ...{ x: 130, y: 300, size: 172, color: '#fff' },
  })

  // The order of the day: the page goes to the other side.
  t = s
  ground(film, back, PALE, t - 0.25, 'right')
  phone.move(t - 0.2, { x: 170, y: 110, zoom: 0.92 })
  s = say(film, box, 'In the order|of your day.', t + 0.2, {
    x: 1130,
    y: 420,
    size: 128,
    until: t + 4.4,
  })
  for (const [i, [key, time]] of (
    [
      ['tile:Wake up', '6:00'],
      ['tile:Read 20 minutes', '7:30'],
      ['tile:Run', '18:00'],
    ] as const
  ).entries()) {
    const [, y] = place('today-0', key)
    const from = t + 0.75 + i * 0.3
    note(film, box, time, [792, 178 + y * 1.43], from, s - 0.1, {
      side: 'right',
      long: 150,
      size: 62,
    })
  }

  // Close up: a finger, and colour.
  t = s
  phone.near([110, 210, 180, 240], t - 0.35, { zoom: 2.15, to: [960, 470] })
  s = caption(film, box, 'Tap what you’ve done.', t + 0.3, { until: t + 4 })
  const head: [number, number, number, number] = [0, 60, 390, 60]
  for (const [i, [key, area]] of (
    [
      ['tile:Wake up', 'personal'],
      ['tile:Drink water', 'health'],
      ['tile:Read 20 minutes', 'education'],
    ] as const
  ).entries()) {
    const at = t + 0.95 + i * 0.75
    phone.tap(key, at)
    ground(film, back, area, at + 0.05, phone.seen(key, at), 0.55)
    phone.change(`today-${i + 1}`, [key], at, area)
    phone.change(`today-${i + 1}`, ['tile:Morning', head], at)
  }
  t = caption(film, box, 'By mistake? Tap again.', s, { until: s + 3.3 })
  phone.tap('tile:Read 20 minutes', s + 0.8)
  phone.change('today-2', ['tile:Read 20 minutes', head], s + 0.8)
  ground(film, back, '#fff6df', s + 0.85, 'down', 0.5)
  cue(s + 0.82, 'tick', { note: 60, gain: 0.9 })
  phone.tap('tile:Read 20 minutes', s + 1.9)
  phone.change('today-3', ['tile:Read 20 minutes'], s + 1.9, 'education')
  phone.change('today-3', [head], s + 1.9)
  ground(film, back, 'education', s + 1.95, phone.seen('tile:Read 20 minutes', s + 1.9), 0.55)

  // Hold.
  phone.near('tile:Read 20 minutes', t - 0.2, { zoom: 2.15, to: [960, 470] })
  s = caption(film, box, 'Hold it to see more.', t, { until: t + 3.6 })
  phone.tap('tile:Read 20 minutes', t + 0.8)
  phone.show('habit-page-long', t + 1.05, 'push')
  phone.move(t + 1.05, { x: 640, y: 120, zoom: 1, long: 0.7 })

  // What is counted, on one large tile.
  t = s
  phone.show('today-amount-0', t - 0.1, 'back')
  ground(film, back, '#fde6e3', t - 0.15, 'left')
  phone.near('tile:Drink water', t, { zoom: 2.7, to: [1370, 590] })
  const by = { x: 130, y: 400, size: 132 }
  s = say(film, box, 'Some|habits have|a number.', t + 0.3, { ...by, until: t + 2.7 })
  t = say(film, box, 'Each tap|adds one.', s, { ...by, y: 440, until: s + 3.7 })
  phone.tap('tile:Drink water', s + 0.6)
  phone.change('today-amount-3', ['tile:Drink water'], s + 0.6)
  cue(s + 0.62, 'tick', { note: 64, gain: 1 })
  phone.tap('tile:Drink water', s + 1.9)
  phone.change('today-amount-8', ['tile:Drink water'], s + 1.9, 'health')
  ground(film, back, 'health', s + 1.95, phone.seen('tile:Drink water', s + 1.9), 0.55)
  phone.change('today-amount-8', ['tile:Morning', head], s + 1.9)
  s = say(film, box, 'Or type|the number.', t, {
    ...{ ...by, y: 440, color: DARK, until: t + 2.9 },
  })
  phone.show('today-amount-sheet', t + 0.25)
  phone.near([0, 500, 390, 344], t + 0.1, { zoom: 1.7, to: [1370, 560] })

  // Two days back, and how it looks.
  t = s
  ground(film, back, 'personal', t - 0.15, 'up')
  phone.show('today-3', t - 0.1)
  phone.near([240, 60, 150, 60], t - 0.1, { zoom: 1.5, to: [1580, 330] })
  s = say(film, box, 'Forgot|one? Go|back two|days.', t + 0.3, {
    ...{ ...by, y: 270, size: 150, color: '#fff', until: t + 4.2 },
  })
  phone.tap([259, 74, 32, 32], t + 1.1)
  phone.show('today-yesterday', t + 1.3, 'back')
  phone.move(t + 1.5, { ...right, zoom: 1, y: 120, x: 1130 })
  t = say(film, box, 'Tiles,|or rows.', s, { ...by, size: 190, y: 370, until: s + 3.1 })
  ground(film, back, 'education', s - 0.3, 'left', 0.5)
  phone.show('today-3', s - 0.1, 'push')
  phone.tap([345, 74, 32, 32], s + 0.8)
  phone.show('today-rows', s + 0.95)
  phone.move(t - 0.2, { x: 170, y: 120, zoom: 1 })
  s = say(film, box, 'Tasks|wait below.', t + 0.55, { x: 1010, y: 400, size: 150, until: t + 3.4 })
  ground(film, back, PALE, t - 0.2, 'up')
  phone.show('today-long', t - 0.15)
  phone.scroll(306, t + 0.5, 1)
  phone.lift('row:Buy running shoes', t + 1.7, s - 0.1, { by: 1.2 })

  // The real tiles leave the phone, large, and the day is done.
  t = s - 0.15
  tl.to(phone.box, { y: 1100, rotate: -8, duration: 0.6, ease: 'power2.in' }, t - 0.1)
  ground(film, back, NIGHT, t - 0.05, 'up')
  const all = ['Morning', 'Wake up', 'Drink water', 'Read 20 minutes', 'Pray', 'Run']
  const scale = 2.3
  for (const [i, key] of all.entries()) {
    const [, , w, h] = place('today-7', 'tile:Wake up')
    const [c, r] = [i % 3, Math.floor(i / 3)]
    const x = (W - 3 * w * scale - 2 * 24) / 2 + c * (w * scale + 24)
    const y = 320 + r * (h * scale + 24)
    const from = t + 0.15 + i * 0.07
    const pale = cut(box, 'today-0', `tile:${key}`, { x, y, scale })
    const done = cut(box, 'today-all-done', `tile:${key}`, { x, y, scale })
    tl.fromTo(pale, { y: 900, rotate: 9 }, { y: 0, rotate: 0, duration: 0.65 }, from)
    const at = t + 1.05 + i * 0.13
    tl.fromTo(done, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, at)
    tl.fromTo(
      [pale, done],
      { scale: 1 },
      { scale: 0.95, duration: 0.08, immediateRender: false },
      at - 0.05,
    )
    tl.to([pale, done], { scale: 1, duration: 0.42, ease: 'pop' }, at + 0.03)
    cue(at, 'pop', { note: [60, 62, 64, 67, 69, 72, 74, 76][i] ?? 60, pan: c / 2 - 0.5 })
  }
  const title = words(box, 'All done today.', 170, {
    ...{ y: 128, w: W, align: 'center', fontWeight: '800', letterSpacing: '-0.055em' },
    color: '#fff',
  })
  rise(film, title.all, t + 1.5, { each: 0.12 })
  cue(t + 2.2, 'shine')
}
