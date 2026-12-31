import { door, el, type Film, icon, NOTE, tap, words } from '../kit'
import { cut } from '../photo'
import { between, chapter, clamp, clear, heading, INTRO, phoneOn, say } from './kit'

export const duration = 48.7
const SKY = '#e2f3fa'

interface Notice {
  x: number
  y: number
  title: string
  text: string
  /** 1 is as wide as 1060 pixels. */
  by?: number
  w?: number
  buttons?: string[]
}
/** A notification with the app's own words, drawn as a phone shows it. */
function notice(parent: Element, { x, y, title, text, by = 1, w = 1060, buttons }: Notice) {
  const card = el(parent, '', {
    ...{ x, y, w: w * by, r: 60 * by, background: '#fff', color: '#17161f' },
    boxShadow: `0 ${30 * by}px ${70 * by}px rgb(12 29 36 / 0.16)`,
  })
  const logo = el(card, '', { x: 56 * by, y: 54 * by, w: 62 * by, h: 62 * by })
  for (const [i, colour] of ['#f4614e', '#ff9d8f', '#6a57a3', '#3d2587'].entries())
    el(logo, '', {
      ...{ x: (i % 2) * 34 * by, y: Math.floor(i / 2) * 34 * by, w: 28 * by, h: 28 * by },
      ...{ r: 8 * by, background: colour },
    })
  const line = { letterSpacing: '-0.015em' }
  const grey = { ...line, color: '#5d5b6b' }
  words(card, 'Goalwren · now', 42 * by, { x: 142 * by, y: 64 * by, ...grey })
  words(card, title, 72 * by, { x: 56 * by, y: 142 * by, fontWeight: '800' })
  const body = words(card, text, 50 * by, {
    ...{ x: 56 * by, y: 230 * by, w: (w - 100) * by, lineHeight: '1.25', ...grey },
  })
  const end = 230 * by + body.box.offsetHeight
  for (const [i, name] of (buttons ?? []).entries())
    words(card, name, 46 * by, { x: (56 + i * 170) * by, y: end + 34 * by, ...line })
  const h = end + (buttons ? 130 : 56) * by
  card.style.height = `${h}px`
  return { card, h, row: end + 58 * by, body: body.box }
}

/** A day of reminders, what can be answered, when it is quiet, and what never comes. */
export function build(film: Film) {
  const { tl, cue, W } = film
  const box = chapter(film, 16, duration, [1080, 546])
  const ground = el(box, '', { inset: '0', background: SKY })
  tl.fromTo(ground, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'none' }, INTRO + 0.1)

  // One line from morning to evening. The sun goes over it, and what is due falls into place.
  const LINE = 800
  const day = el(box, '', { inset: '0' })
  const path = el(day, '', { x: 0, y: LINE - 4, w: 9000, h: 8, background: '#17161f' })
  tl.fromTo(
    path,
    { scaleX: 0, transformOrigin: '0% 50%' },
    { scaleX: 1, duration: 2.6, ease: 'power1.in' },
    INTRO + 0.2,
  )
  let s = say(film, box, 'It tells you|when it’s time.', INTRO + 0.3, {
    ...{ x: 120, y: 330, size: 190, until: INTRO + 2.9 },
  })
  const events: [time: string, kind: string, title: string, text: string, done?: boolean][] = [
    ['6:00', 'A routine', 'Morning', 'It’s time.'],
    [
      '8:00',
      'What’s due',
      '2 dates coming up',
      'Sow the first seeds tomorrow, Grow my own vegetables in 7 days.',
    ],
    ['10:00', 'A task', 'Buy running shoes', 'It’s time.', true],
    ['12:00', 'A habit', 'Pray', 'It’s time.', true],
    // What comes at the same minute comes as one.
    [
      '20:00',
      'Open habits, and the check-in',
      '2 habits still open',
      'Read and Walk. How was today?',
    ],
    ['Sunday', 'A look back at the week', 'Your week', 'Take a short look back.'],
  ]
  const STEP = 1040
  const HOLD = 1.4
  const world = el(day, '', { x: 0, y: 0, w: STEP * events.length, h: 1080 })
  tl.set(world, { x: STEP }, 0)
  const start = s - 0.55
  for (const [i, [time, kind, title, text, done]] of events.entries()) {
    const at = start + i * HOLD
    const mid = W / 2 + i * STEP
    tl.to(world, { x: -i * STEP, duration: 0.75, ease: 'glide' }, at)
    tl.to(world, { x: -i * STEP - 46, duration: HOLD - 0.75, ease: 'none' }, at + 0.75)
    const { card, h } = notice(world, {
      ...{ x: mid - 440, y: 0, by: 0.83, title, text },
      buttons: done ? ['Done', 'Snooze 10 min'] : ['Snooze 10 min'],
    })
    card.style.top = `${680 - h}px`
    tl.fromTo(card, { y: -1000, rotate: -5 }, { y: 0, rotate: 0, duration: 0.6 }, at + 0.22)
    const stem = el(world, '', { x: mid - 4, y: 680, w: 8, h: LINE - 680, background: '#17161f' })
    tl.fromTo(
      stem,
      { scaleY: 0, transformOrigin: '50% 0%' },
      { scaleY: 1, duration: 0.2, ease: 'none' },
      at + 0.6,
    )
    const knob = el(world, '', { x: mid - 20, y: LINE - 20, w: 40, h: 40, r: 11 })
    knob.style.background = '#17161f'
    tl.fromTo(knob, { scale: 0 }, { scale: 1, duration: 0.35, ease: 'pop' }, at + 0.74)
    const under = { w: 900, x: mid - 450, align: 'center' }
    words(world, time, 92, { ...under, y: 836, fontWeight: '800', letterSpacing: '-0.04em' })
    words(world, kind, 52, { ...under, y: 942, letterSpacing: '-0.02em' })
    cue(at + 0.72, 'shine', { gain: 0.55 })
    cue(at, 'sweep', { long: 0.6, gain: 0.3 })
  }
  const end = start + events.length * HOLD
  s = end

  // The sun and the moon.
  const lamp = el(box, '', { x: -60, y: -60, w: 120, h: 120, r: 30, background: '#17161f' })
  const sun = icon(lamp, 'sun', 76, { x: 22, y: 22, color: SKY })
  const moon = icon(lamp, 'moon', 72, { x: 24, y: 24, color: SKY })
  const dusk = start + 4 * HOLD + 0.2
  film.onFrame.push((time) => {
    const t = clamp((time - start) / (end - start - 0.3))
    const up = Math.sin(Math.PI * t) ** 0.42
    lamp.style.transform = `translate(${60 + t * 1800}px, ${LINE + 60 - up * 630}px)`
    lamp.style.opacity = time > start + 0.55 && time < end ? '1' : '0'
    const night = between(time, dusk, dusk + 0.4)
    sun.style.opacity = `${1 - night}`
    moon.style.opacity = `${night}`
  })
  day.prepend(lamp)
  tl.to(day, { y: 1100, duration: 0.5, ease: 'power2.in' }, s - 0.35)
  cue(s - 0.35, 'whoosh', { long: 0.6, gain: 0.45 })
  s = answer(film, box, s)
  s = again(film, box, s)
  s = quiet(film, box, s)
  s = own(film, box, s)
  never(film, s)
}

/** Snooze, and Done. */
function answer(film: Film, box: HTMLElement, s: number): number {
  const { tl, cue } = film
  const buttons = ['Done', 'Snooze 10 min']
  const at = { x: 800, y: 330, title: 'Run', buttons, w: 1000 }
  const left = { x: 110, y: 390, size: 150 }
  const first = notice(box, { ...at, text: 'It’s time.' })
  tl.fromTo(first.card, { y: -1100, rotate: -4 }, { y: 0, rotate: 0, duration: 0.6 }, s)
  cue(s + 0.3, 'shine', { gain: 0.8 })
  const SNOOZE = s + 1.35
  say(film, box, 'Not now?|Snooze.', s + 0.1, { ...left, until: s + 3 })
  tap(film, first.card, 380, first.row, SNOOZE, 130)
  tl.to(first.card, { y: -900, rotate: 4, duration: 0.45, ease: 'power2.in' }, SNOOZE + 0.12)
  cue(SNOOZE + 0.12, 'whoosh', { long: 0.5, gain: 0.45 })

  // Ten minutes go round.
  const dial = el(box, '', { x: 1080, y: 290, w: 460, h: 460 })
  dial.innerHTML =
    '<svg viewBox="0 0 100 100" style="inset:0;width:100%;height:100%;transform:rotate(-90deg)"><circle cx="50" cy="50" r="45" fill="none" stroke="#17161f" stroke-opacity=".12" stroke-width="8"/><circle cx="50" cy="50" r="45" fill="none" stroke="#17161f" stroke-width="8" stroke-linecap="round" pathLength="100" stroke-dasharray="0 200"/></svg>'
  const arc = dial.querySelectorAll('circle')[1] as SVGCircleElement
  const number = el(dial, '', { ...{ y: 125, w: 460, textAlign: 'center', fontSize: '170px' } })
  number.style.fontWeight = '800'
  words(dial, 'minutes', 52, { y: 298, w: 460, align: 'center', letterSpacing: '-0.02em' })
  const FROM = SNOOZE + 0.45
  film.onFrame.push((time) => {
    const t = clamp((time - FROM) / 1)
    arc.style.strokeDasharray = `${t * 100} 200`
    number.textContent = `${Math.round(t * 10)}`
  })
  tl.fromTo(dial, { scale: 0 }, { scale: 1, duration: 0.4, ease: 'pop' }, FROM - 0.15)
  tl.to(dial, { scale: 0, duration: 0.25, ease: 'power2.in' }, FROM + 1.1)
  for (let i = 0; i < 5; i++) cue(FROM + i * 0.2, 'tick', { note: 60 + i * 2, gain: 0.6 })

  const BACK = FROM + 1.25
  const second = notice(box, { ...at, text: 'Snoozed earlier. Still open.' })
  tl.fromTo(second.card, { y: -1100, rotate: -4 }, { y: 0, rotate: 0, duration: 0.6 }, BACK)
  cue(BACK + 0.3, 'shine', { gain: 0.8 })
  const DONE = BACK + 1.45
  const end = say(film, box, 'Did it?|Tap Done.', BACK + 0.2, { ...left, until: DONE + 2 })
  tap(film, second.card, 106, second.row, DONE, 130)
  // The notification becomes the habit's own tile, and that is filled in.
  const place = { x: 1050, y: 270, scale: 3 }
  const [pale, full] = (['today-0', 'today-all-done'] as const).map((name) =>
    cut(box, name, 'tile:Run', place),
  ) as [HTMLElement, HTMLElement]
  tl.to(second.card, { scale: 0.5, opacity: 0, duration: 0.25, ease: 'power2.in' }, DONE + 0.1)
  tl.fromTo(pale, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35 }, DONE + 0.2)
  tl.fromTo(full, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'none' }, DONE + 0.62)
  tl.fromTo(full, { scale: 0.93 }, { scale: 1, duration: 0.45, ease: 'pop' }, DONE + 0.62)
  cue(DONE + 0.64, 'pop', { note: NOTE.health })
  clear(film, [pale, full], end - 0.3)
  return end
}

/** No answer: twice more, and then no more. */
function again(film: Film, box: HTMLElement, s: number): number {
  const { tl, cue } = film
  const top = { x: 120, y: 150, size: 130 }
  const mids = [330, 760, 1620]
  const line = el(box, '', { x: 120, y: 796, w: 1690, h: 8, background: '#17161f' })
  const grow = [0.07, 0.38, 0.89]
  tl.fromTo(line, { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: grow[0], duration: 0.3 }, s)
  const all: Element[] = [line]
  for (const [i, mid] of mids.entries()) {
    const at = s + 0.25 + i * 0.85
    if (i) tl.to(line, { scaleX: grow[i], duration: 0.6, ease: 'glide' }, at - 0.4)
    const { card, h } = notice(box, {
      ...{ x: mid - 198, y: 0, by: 0.82, w: 484, title: 'Run' },
      text: i ? 'Still open today.' : 'It’s time.',
    })
    card.style.top = `${730 - h}px`
    tl.fromTo(card, { y: -1100, rotate: -5 }, { y: 0, rotate: 0, duration: 0.55 }, at)
    const label = words(box, ['18:00', '+15 min', '+45 min'][i] ?? '', 84, {
      ...{ x: mid - 210, y: 846, w: 420, align: 'center', fontWeight: '800' },
      letterSpacing: '-0.04em',
    })
    const knob = el(box, '', { x: mid - 20, y: 780, w: 40, h: 40, r: 11, background: '#17161f' })
    tl.fromTo([knob, label.box], { scale: 0 }, { scale: 1, duration: 0.35, ease: 'pop' }, at + 0.25)
    cue(at + 0.3, 'shine', { gain: 0.6 - i * 0.12 })
    all.push(card, knob, label.box)
  }
  let t = say(film, box, 'No answer? It asks twice more.', s, { ...top, until: s + 3.6 })
  t = say(film, box, 'Then it lets you be.', t, { ...top, until: t + 2.4 })
  tl.to(line, { scaleX: 1, duration: 0.5, ease: 'glide' }, t - 2.2)
  tl.to(all, { opacity: 0.3, duration: 0.5 }, t - 2.1)
  tl.to(all, { opacity: 0, duration: 0.3 }, t - 0.35)
  return t - 0.1
}

/** A switch, and it is night. */
function quiet(film: Film, box: HTMLElement, s: number): number {
  const { tl, cue } = film
  const by = 4
  const at = { x: 244, y: 400, scale: by, r: 0 }
  const off = cut(box, 'notifications-long', [16, 699.5, 358, 58], at)
  const under = el(box, '', { x: 200, y: 350, w: 1520, h: 330, r: 70, background: '#fff' })
  box.insertBefore(under, off)
  tl.fromTo([under, off], { y: 900 }, { y: 0, duration: 0.6 }, s)
  tl.set([under, off], { opacity: 0 }, s + 2.4)
  const FLIP = s + 1.3
  const x = 244 + (352 - 16) * by - 28
  tap(film, box, x, 400 + 29 * by, FLIP, 150)
  heading(film, 0, FLIP)

  const night = door(film, 'mental', FLIP + 0.12, 90, [x, 516])
  Object.assign(night.style, { background: '#121118', color: '#f4f3f8' })
  const row = cut(night, 'quiet-hours', [16, 487.5, 358, 106], { x: 960, y: 620, scale: 2.4, r: 0 })
  const plate = el(night, '', { x: 920, y: 590, w: 940, h: 310, r: 56, background: '#fff' })
  night.insertBefore(plate, row)
  const dusk = FLIP + 0.5
  tl.fromTo([plate, row], { y: 700 }, { y: 0, duration: 0.6 }, dusk + 0.1)
  const moon = icon(night, 'moon', 150, { x: 120, y: 140 })
  tl.fromTo(moon, { scale: 0, rotate: -40 }, { scale: 1, rotate: 0, ease: 'pop' }, dusk)
  say(film, night, 'Quiet hours|hold it all|until morning.', dusk + 0.1, {
    ...{ x: 120, y: 420, size: 124, until: dusk + 4.3 },
  })
  // The hours of the night go by.
  const clock = el(night, '', { x: 920, y: 200, w: 940, fontSize: '330px', fontWeight: '800' })
  Object.assign(clock.style, { textAlign: 'center', letterSpacing: '-0.06em' })
  const DAWN = dusk + 3.6
  film.onFrame.push((time) => {
    const t = between(time, dusk + 0.5, DAWN)
    const minutes = Math.round((t * 540) / 10) * 10 + 22 * 60
    const [h, m] = [Math.floor(minutes / 60) % 24, minutes % 60]
    clock.textContent = `${h}:${String(m).padStart(2, '0')}`
  })
  cue(dusk + 0.6, 'sweep', { long: 2.8, gain: 0.35 })

  // Seven o'clock: it is light, and what waited comes.
  const light = door(film, null, DAWN + 0.55, 90, [1390, 360])
  light.style.background = SKY
  const { card } = notice(light, {
    ...{ x: 830, y: 330, w: 1000, title: 'Morning', text: 'Set for 6:00. Still open.' },
    buttons: ['Snooze 10 min'],
  })
  const M = DAWN + 1
  tl.fromTo(card, { y: -1100, rotate: -4 }, { y: 0, rotate: 0, duration: 0.6 }, M)
  cue(M + 0.3, 'shine', { gain: 0.8 })
  const end = say(film, light, 'What waited|comes at|seven.', M, { x: 110, y: 330, size: 118 })
  clear(film, [card], end - 0.35)
  return end
}

/** Everything has a switch, and the bell keeps what is new. */
function own(film: Film, _box: HTMLElement, s: number): number {
  const { tl, cue } = film
  const box = door(film, null, s - 0.05, 90, [960, 1000])
  heading(film, 1, s + 0.3)
  const phone = phoneOn(film, box, { x: 1130, y: 120, w: 600, at: s + 0.15 })
  phone.show('notifications-long', 0)
  const left = { x: 120, y: 320, size: 150 }
  let t = say(film, box, 'Each has|its own switch|and time.', s + 0.3, {
    ...{ ...left, size: 132, until: s + 4.1 },
  })
  for (const [i, key] of ['Habits and routines', 'Tasks', 'Morning', 'Evening check-in'].entries())
    phone.lift(`tick:${key}`, s + 1.2 + i * 0.6, s + 1.95 + i * 0.6, { by: 1.3, dx: -90, r: 14 })
  phone.show('bell-dot', t - 0.25)
  phone.near('button:News', t - 0.2, { zoom: 1.5, to: [1590, 330] })
  // It rings once, as the dot appears.
  const plate = el(phone.glass, '', {
    ...{ x: 342 * phone.scale, y: 24 * phone.scale, w: 42 * phone.scale, h: 46 * phone.scale },
    background: '#fff',
  })
  const bell = cut(plate, 'bell-dot', [342, 24, 42, 46], { x: 0, y: 0, scale: phone.scale, r: 0 })
  tl.set(plate, { opacity: 0 }, 0)
  tl.set(plate, { opacity: 1 }, t + 0.4)
  tl.fromTo(
    bell,
    { rotate: 0 },
    {
      ...{ rotate: 16, duration: 0.09, yoyo: true, repeat: 7, ease: 'sine.inOut' },
      transformOrigin: '50% 15%',
    },
    t + 0.75,
  )
  cue(t + 0.75, 'shine')
  phone.tap('button:News', t + 1.9)
  tl.set(plate, { opacity: 0 }, t + 2.1)
  t = say(film, box, 'The bell|keeps what|is new.', t + 0.2, { ...left, size: 122, until: t + 4.7 })
  phone.show('news-long', t - 2.6, 'push')
  phone.move(t - 2.55, { x: 1130, y: 120, zoom: 1, long: 0.7 })
  phone.scroll(136, t - 1.6, 1)
  return t
}

/** What it will never say. */
function never(film: Film, s: number) {
  const { tl, cue } = film
  const box = door(film, 'mental', s - 0.25, 90, [1250, 330])
  heading(film, 0, s - 0.2)
  const head = words(box, 'It will never say', 74, { x: 124, y: 200, letterSpacing: '-0.03em' })
  tl.fromTo(head.box, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.4 }, s + 0.2)
  const lines = ['“Your streak|is in danger.”', '“We miss you.”']
  let t = s + 0.45
  for (const [i, text] of lines.entries()) {
    const rows = text.split('|')
    const until = t + (i ? 2.3 : 2.5)
    const parts = rows.map((row, n) => {
      const y = (i ? 420 : 340) + n * 220
      say(film, box, row, t + n * 0.12, { x: 116, y, size: 230, until })
      const wide = words(box, row, 230, {
        opacity: '0',
        fontWeight: '800',
        letterSpacing: '-0.05em',
      })
      const w = wide.box.offsetWidth
      wide.box.remove()
      return el(box, '', { x: 100, y: y + 116, w: w + 40, h: 20, r: 10, background: '#0c1d24' })
    })
    for (const [n, bar] of parts.entries()) {
      const at = t + 1 + n * 0.22
      tl.fromTo(
        bar,
        { scaleX: 0, transformOrigin: '0% 50%' },
        { scaleX: 1, duration: 0.3, ease: 'swoop' },
        at,
      )
      cue(at, 'sweep', { long: 0.3, gain: 0.6 })
      cue(at + 0.24, 'thud', { gain: 0.5 })
      tl.set(bar, { transformOrigin: '100% 50%' }, until - 0.5)
      tl.to(bar, { scaleX: 0, duration: 0.25, ease: 'power2.in' }, until - 0.45)
    }
    t = until
  }
  tl.to(head.box, { opacity: 0, duration: 0.3 }, t - 0.4)
}
