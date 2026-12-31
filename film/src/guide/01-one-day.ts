import { dayAt, type Look, makeBlocks, mixLook, spotOf } from '../blocks'
import { between, clamp, el, type Film, icon, leave, mix, NOTE, rise, scene, words } from '../kit'
import { caption, chapter, INTRO, phoneOn, say } from './kit'

export const duration = 41.4
/** The chapter itself opens after the title of the whole film. */
const OPEN = 11.4
const CORAL = '#f4614e'
const LOGO = [CORAL, '#ff9d8f', '#6a57a3', '#3d2587']
const [W, H] = [1920, 1080]

/** From today to the goal, one day after the other. */
const PATH = [7, 7, 8, 8, 8, 7, 7, 6, 6, 6, 7, 7, 8, 8, 8, 7, 7, 6, 6, 6, 7, 7].map((row, i) =>
  dayAt(i + 1, row),
)
const FIRST = PATH[0] ?? 0
const GOAL = PATH.at(-1) ?? 0

/** The whole film begins here: a year, a day, the name. Then what lies between a goal and a day. */
export async function build(film: Film) {
  const { tl, cue, stage } = film
  const canvas = el(stage, '', { inset: '0' }, 'canvas') as HTMLCanvasElement
  Object.assign(canvas, { width: W, height: H })
  const blocks = await makeBlocks(canvas, false)

  // A year, and one day of it.
  const front = scene(film, 0, OPEN + 1)
  const TODAY = dayAt(13, 6)
  const [tx, , tz] = spotOf(TODAY)
  const wide: Look = {
    ...{ target: [0, 0, 0], yaw: -0.62, pitch: 0.36, dist: 36, shift: [0, -0.36] },
  }
  const wider: Look = { ...wide, yaw: -0.44, dist: 32 }
  const close: Look = {
    ...{ target: [tx, 0.5, tz], yaw: -0.3, pitch: 0.46, dist: 13.5, shift: [0, -0.42] },
  }
  const closer: Look = { ...close, yaw: -0.16, dist: 12 }
  const over: Look = { target: [tx, 1, tz], yaw: 0, pitch: Math.PI / 2, dist: 12, shift: [0, 0] }
  const [DIVE, FILL, UP] = [3.1, 5.2, 6.7]
  const TURNED = UP + 0.95
  const lookAt = (time: number): Look => {
    const a = mixLook(wide, wider, between(time, -1, DIVE + 1.4))
    const b = mixLook(close, closer, between(time, DIVE + 1, UP + 0.5))
    const c = mixLook(a, b, between(time, DIVE, DIVE + 1.7))
    return mixLook(c, over, between(time, UP, TURNED))
  }
  say(film, front, 'This is a year.', 0.55, { x: 120, y: 110, size: 190, until: DIVE + 0.35 })
  say(film, front, 'And this is today.', DIVE + 1, { x: 120, y: 110, size: 190, until: UP + 0.2 })
  cue(0.05, 'sweep', { long: 1.7, gain: 0.7 })
  cue(DIVE, 'whoosh', { long: 1.6, gain: 0.7 })
  cue(FILL, 'thud', { gain: 0.7 })
  cue(FILL + 0.02, 'pop', { note: NOTE.health, gain: 1.2 })
  cue(UP, 'whoosh', { long: 0.9, gain: 0.5 })

  // Seen from above, today is the first tile of the logo.
  const [mx, my] = blocks.onScreen(over, [tx, 1.1, tz])
  const [ex] = blocks.onScreen(over, [tx + 0.45, 1.1, tz])
  const from = (ex - mx) * 2
  const side = 150
  const gap = 30
  const title = words(front, 'Goalwren', 250, { fontWeight: '800', letterSpacing: '-0.055em' })
  const left = (W - (side * 2 + gap + 64 + title.box.offsetWidth)) / 2
  const top = 330
  for (const [i, colour] of LOGO.entries()) {
    const [x, y] = [left + (i % 2) * (side + gap), top + Math.floor(i / 2) * (side + gap)]
    const part = el(front, '', { x, y, w: side, h: side, r: side * 0.276, background: colour })
    if (i === 0) {
      tl.fromTo(part, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: 'none' }, TURNED - 0.2)
      tl.fromTo(
        part,
        { x: mx - x - side / 2, y: my - y - side / 2, scale: from / side, borderRadius: 14 },
        { x: 0, y: 0, scale: 1, borderRadius: side * 0.276, duration: 0.75, ease: 'glide' },
        TURNED,
      )
    } else {
      const at = TURNED + 0.62 + i * 0.09
      tl.fromTo(part, { scale: 0 }, { scale: 1, duration: 0.55, ease: 'pop' }, at)
      cue(at, 'pop', { note: [69, 72, 76, 81][i] ?? 72 })
    }
  }
  Object.assign(title.box.style, { left: `${left + side * 2 + gap + 64}px`, top: `${top + 30}px` })
  rise(film, title.all, TURNED + 0.75, { duration: 0.8 })
  cue(TURNED + 0.95, 'shine')
  say(film, front, 'Every part, from start to finish.', TURNED + 1.25, {
    ...{ x: 0, y: 770, w: W, align: 'center', size: 84, until: OPEN + 0.5 },
  })

  const box = chapter(film, 1, duration, [960, 460], {
    ...{ at: OPEN, from: [left + side / 2, top + side / 2], size: side },
  })

  // One day I'll…
  const t = OPEN + INTRO
  const FAR = t + 3.7
  const big = { fontWeight: '800', letterSpacing: '-0.06em' }
  const one = words(box, 'One day|I’ll', 310, { x: 110, y: 120, lineHeight: '0.92', ...big })
  rise(film, one.all, [t + 0.15, t + 0.35, t + 0.7], { duration: 0.8 })
  leave(film, one.all, FAR - 0.45)

  // …and what it is about. It goes to the far end of the field.
  const wish = el(box, 'tile', { x: 0, y: 0, h: 300, r: 60, zIndex: '2' })
  wish.dataset.area = 'health'
  const solid = el(wish, 'solid')
  const faces = [el(wish, '', { inset: '0' }), el(wish, 'on')]
  let long = 0
  for (const [i, face] of faces.entries()) {
    icon(face, i ? 'check' : 'flag', 150, { x: 62, y: 75, strokeWidth: '2.4' })
    const said = words(face, 'run 10 km.', 215, { x: 262, y: 24, ...big })
    if (i === 0) rise(film, said.all, t + 1.15, { each: 0.12 })
    long = 262 + said.box.offsetWidth + 62
  }
  wish.style.width = `${long}px`
  cue(t + 1.05, 'pop', { note: NOTE.health, gain: 0.7 })
  cue(FAR, 'whoosh', { long: 1.5, gain: 0.7 })

  const ahead = (x: number, dist: number, pitch: number, z = 0): Look => ({
    ...{ target: [x, 0.6, z], yaw: -Math.PI / 2 + 0.06, pitch, dist, shift: [0.42, -0.6] },
  })
  const [NEAR, TAP] = [FAR + 3.5, FAR + 5.5]
  const RUN = TAP + 1.5
  const THERE = RUN + 4.2
  const last = PATH.length - 1
  /** How far the days have come at this moment. */
  const reached = (time: number) => {
    const x = clamp((time - RUN) / (THERE - RUN))
    return (time >= TAP ? 1 : 0) + last * x ** 1.35
  }
  const path = (time: number): Look => {
    const start = mixLook(
      ahead(-7, 13, 0.13),
      ahead(-10.6, 7.5, 0.2),
      between(time, NEAR, NEAR + 1.3),
    )
    const x = mix(-10.6, 9, between(time, RUN - 0.2, THERE + 0.4))
    const moving = ahead(x, mix(7.5, 13, between(time, RUN, THERE + 0.6)), 0.2)
    return mixLook(start, moving, between(time, RUN - 0.2, RUN + 0.3))
  }
  const LEAVE = THERE + 1.7
  film.onFrame.push((time) => {
    const early = time < OPEN + 1
    if (!early && (time < FAR - 0.3 || time > LEAVE + 1)) return
    if (early)
      return blocks.draw({
        ...{ look: lookAt(time), week: 0, lit: 0, today: 0, area: 'health', flat: 0 },
        land: between(time, -1.1, 1.7) ** 0.7,
        done: (day) => (day === TODAY ? between(time, FILL - 0.05, FILL + 0.35) : 0),
        gone: between(time, TURNED - 0.35, TURNED + 0.5),
      })
    const go = reached(time)
    blocks.draw({
      ...{ look: path(time), week: 0, lit: 0, today: 0, area: 'health', flat: 0 },
      land: between(time, FAR - 0.4, FAR + 1.7) ** 0.7,
      done: (day) => {
        const i = PATH.indexOf(day)
        return i < 0 ? 0 : clamp((go - i) / 0.9)
      },
      hue: (day) => (PATH.includes(day) ? 'health' : undefined),
      // Each day stands a little higher than the one before.
      high: (day, filled) => {
        const i = PATH.indexOf(day)
        if (i < 0) return undefined
        return i === last ? 3.2 : mix(0.34, 0.75 + i * 0.05, filled)
      },
      gone: between(time, LEAVE - 0.1, LEAVE + 0.8),
    })
  })
  tl.set(canvas, { opacity: 0 }, OPEN + 0.62)
  tl.to(canvas, { opacity: 1, duration: 0.3, ease: 'none' }, FAR - 0.1)

  // The wish stands over the goal, as large as it is near.
  const [gx, , gz] = spotOf(GOAL)
  film.onFrame.push((time) => {
    if (time < t || time > LEAVE + 1) return
    const look = path(time)
    const spot = blocks.onScreen(look, [gx, 3.4, gz])
    const [a] = blocks.onScreen(look, [gx, 3.4, gz - 0.5])
    const [b] = blocks.onScreen(look, [gx, 3.4, gz + 0.5])
    const small = Math.max(0.2, (Math.abs(b - a) * 3.1) / long)
    const away = between(time, FAR - 0.1, FAR + 1.5)
    const come = 1 - (1 - clamp((time - t - 1) / 0.5)) ** 3
    const scale = mix(1, small, away) * mix(0.7, 1, come)
    const x = mix(110 + long / 2, spot[0], away)
    const y = mix(872, spot[1] - (150 * small + 14), away) - between(time, LEAVE, LEAVE + 0.6) * 900
    wish.style.opacity = `${clamp((time - t - 1) / 0.12)}`
    wish.style.transform = `translate(${x - long / 2}px, ${y - 150}px) scale(${scale})`
  })
  const said = { x: 120, y: 150, size: 156 }
  say(film, box, 'A goal is|far away.', FAR + 0.9, { ...said, until: NEAR + 0.2 })
  say(film, box, 'A day|is close.', NEAR + 0.55, { ...said, until: TAP + 1 })

  // Today, right in front.
  const [fx, , fz] = spotOf(FIRST)
  const tag = el(box, '', { h: 84, r: 26, background: '#17161f', color: '#fff', zIndex: '3' })
  const label = words(tag, 'Today', 50, { x: 32, y: 15 })
  const tagW = label.box.offsetWidth + 64
  tag.style.width = `${tagW}px`
  film.onFrame.push((time) => {
    const shown = between(time, NEAR + 1, NEAR + 1.35) * (1 - between(time, RUN + 0.1, RUN + 0.35))
    const [x, y] = blocks.onScreen(path(time), [fx, 1.0, fz])
    tag.style.opacity = `${shown}`
    tag.style.transform = `translate(${x - tagW / 2}px, ${y - 104}px) scale(${mix(0.6, 1, shown)})`
  })
  cue(NEAR, 'sweep', { long: 1.2, gain: 0.5 })
  cue(TAP, 'pop', { note: NOTE.health, gain: 1.1 })
  cue(TAP, 'thud', { gain: 0.5 })

  // And so on, until it isn't far any more.
  say(film, box, 'One day|after another.', RUN + 0.1, { ...said, until: THERE + 1.5 })
  cue(RUN, 'sweep', { long: 4, gain: 0.5 })
  for (let i = 1; i <= last; i++) {
    const at = RUN + (THERE - RUN) * ((i - 0.6) / last) ** (1 / 1.35)
    cue(at, 'tick', { note: [57, 60, 62, 64, 67, 69, 72, 74][i % 8] ?? 60, gain: 0.55 })
  }
  tl.to([solid, faces[1] ?? solid], { opacity: 1, duration: 0.2, ease: 'none' }, THERE + 0.1)
  tl.to(faces[0] ?? solid, { opacity: 0, duration: 0.1, ease: 'none' }, THERE + 0.15)
  cue(THERE + 0.1, 'pop', { note: NOTE.health + 12, gain: 1.2 })
  cue(THERE + 0.2, 'shine')
  tl.set(canvas, { opacity: 0 }, LEAVE + 0.9)

  // Both of them in the real app.
  const both = LEAVE + 0.3
  const paper = el(box, '', { inset: '0', background: 'var(--area-tint)', opacity: '0' })
  paper.dataset.area = 'health'
  tl.to(paper, { opacity: 1, duration: 0.5, ease: 'none' }, both)
  const goals = phoneOn(film, box, { x: 70, y: 120, w: 590, at: both })
  goals.show('goals-cards-long', 0)
  const days = phoneOn(film, box, { x: 1260, y: 120, w: 590, at: both + 1.85 })
  days.show('today-0', 0)
  const mid = { x: 660, y: 330, w: 600, align: 'center', size: 226, lineHeight: '0.98' }
  let s = say(film, box, 'Your|goals', both + 0.5, { ...mid, until: both + 2.2 })
  s = say(film, box, 'and|your|days.', s, { ...mid, y: 220, until: s + 2.1 })
  s = say(film, box, 'In one|place.', s, { ...mid, size: 192, until: s + 2 })

  // And it begins.
  days.near('tile:Read 20 minutes', s - 0.35, { zoom: 2.5, to: [960, 460], long: 1.1 })
  tl.to(goals.box, { x: -1000, duration: 0.8, ease: 'power2.in' }, s - 0.4)
  caption(film, box, 'It begins with one tap.', s + 0.5, { until: duration + 1 })
  days.tap('tile:Read 20 minutes', s + 1.9)
  days.change('today-3', ['tile:Read 20 minutes'], s + 1.9, 'education')
}
