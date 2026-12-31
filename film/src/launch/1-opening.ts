import { type Look, makeBlocks, mixLook } from '../blocks'
import { between, el, type Film, icon, leave, mix, rise, scene, words } from '../kit'
import { on, starts } from './voice'

const WEDNESDAY = 2
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "Everyone has a sentence…" until the picture falls into today. */
export async function opening(film: Film) {
  const { tl, W, H, pick, cue } = film
  const END = on('This')
  const box = scene(film, 0, END + 0.3)

  // The blocks, below the words.
  const canvas = el(box, '', { inset: '0' }, 'canvas') as HTMLCanvasElement
  Object.assign(canvas, { width: W, height: H })
  const blocks = await makeBlocks(canvas, film.tall)
  const near: Look = {
    ...{ target: [0, 0, 0], yaw: -0.5, pitch: pick(0.36, 0.6), dist: pick(56, 88) },
    shift: [0, pick(-0.62, -0.42)],
  }
  const nearer: Look = { ...near, yaw: -0.42, dist: near.dist * 0.93 }
  const week: Look = {
    ...{ target: [0, 4, 0], yaw: -0.14, pitch: 0.16, dist: pick(48, 82) },
    shift: [0, pick(-0.36, -0.2)],
  }
  const today: Look = { ...week, yaw: 0, dist: week.dist * 0.9 }
  const [LAND, FLY] = [on('day', 1) - 0.5, on('But') - 0.25]
  const LIT = on('today')

  const lookAt = (time: number): Look => {
    const a = mixLook(near, nearer, between(time, LAND, FLY + 1))
    const b = mixLook(week, today, between(time, FLY + 1, LIT + 1))
    return mixLook(a, b, between(time, FLY, FLY + 1.5))
  }
  film.onFrame.push((time) => {
    if (time < LAND || time > END + 0.3) return
    blocks.draw({
      ...{ look: lookAt(time), today: WEDNESDAY, area: 'health', flat: 0, gone: 0 },
      land: between(time, LAND, LAND + 2.2) ** 0.7,
      week: between(time, FLY, FLY + 1.7),
      lit: between(time, LIT - 0.15, LIT + 0.5),
      done: () => 0,
    })
  })
  tl.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, LAND)
  cue(LAND + 0.2, 'sweep', { long: 1.6, gain: 0.5 })
  cue(FLY, 'whoosh', { long: 1.5, gain: 0.8 })

  // Everyone has a sentence that starts with…
  const small = pick(104, 84)
  const left = pick(150, 84)
  const line = words(
    box,
    pick('Everyone has a sentence|that starts with', 'Everyone has|a sentence that|starts with'),
    small,
    {
      ...{ x: left, y: pick(250, 480), color: 'var(--ink)', lineHeight: '1.06' },
    },
  )
  rise(film, line.all, starts(0, 7))
  const big = pick(400, 262)
  const one = el(box, '', { x: left - big * 0.03, y: pick(486, 800), w: W, h: big })
  const oneDay = words(one, 'One day', big, { fontWeight: '800', letterSpacing: '-0.055em' })
  const LAST = on('one')
  rise(film, oneDay.all, [LAST, on('day')], { duration: 0.8 })
  const wide = oneDay.box.offsetWidth
  // Its full stop is a tile.
  const dot = el(one, '', {
    ...{ x: wide + big * 0.035, y: big * 0.79, w: big * 0.145, h: big * 0.145, r: big * 0.04 },
    background: '#f4614e',
  })
  tl.fromTo(dot, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'pop' }, on('day') + 0.42)
  cue(on('day') + 0.42, 'pop', { note: 69 })

  // It becomes the start of a line: "One day I'll run a race."
  const START = on('One', 0) - 0.42
  leave(film, line.all, START)
  tl.to(dot, { scale: 0, duration: 0.25, ease: 'power2.in' }, START)
  const sized = pick(168, 116)
  const lineAt = pick(168, 300)
  tl.to(
    one,
    {
      ...{ x: 0, y: lineAt - pick(486, 800), scale: sized / big },
      ...{ transformOrigin: '0% 0%', duration: 0.85, ease: 'glide' },
    },
    START,
  )
  const ill = words(box, 'I’ll', sized, {
    ...{ x: left + (wide * sized) / big + sized * 0.16, y: lineAt, fontWeight: '800' },
    letterSpacing: '-0.055em',
  })
  rise(film, ill.all, on("I'll"))

  // What they want: a pale tile, because it isn't done.
  const slotY = lineAt + sized * 1.22
  const slotH = sized * 1.32
  const wishes = [
    ['run a race.', 'health', 'footprints', on('run'), on('book', 0) - 0.72],
    ['write that book.', 'education', 'pen-line', on('write'), FLY - 0.05],
  ] as const
  for (const [text, area, glyph, at, until] of wishes) {
    const slot = el(box, 'tile', { x: left - 6, y: slotY, h: slotH, r: sized * 0.24 })
    slot.dataset.area = area
    icon(slot, glyph, sized * 0.62, { x: sized * 0.3, y: (slotH - sized * 0.62) / 2 })
    const said = words(slot, text, sized, {
      ...{ x: sized * 1.14, y: sized * 0.13, fontWeight: '800', letterSpacing: '-0.055em' },
    })
    const full = sized * 1.52 + said.box.offsetWidth
    tl.fromTo(slot, { width: slotH }, { width: full, duration: 0.6 }, at - 0.18)
    tl.fromTo(
      slot,
      { scale: 0.6, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.4, ease: 'pop' },
      at - 0.2,
    )
    rise(film, said.all, at, { each: 0.13 })
    tl.to(slot, { yPercent: -60, opacity: 0, duration: 0.26, ease: 'power2.in' }, until)
    cue(at - 0.18, 'pop', { note: area === 'health' ? 69 : 74, gain: 0.6 })
  }
  // The second time the sentence is said, it only nods.
  tl.fromTo(
    one,
    { rotate: 0 },
    { rotate: -1.2, duration: 0.14, yoyo: true, repeat: 1, ease: 'none', immediateRender: false },
    on('One', 1),
  )

  // "But there's no 'one day' on the calendar." The words turn into a small tile that asks at every day.
  leave(film, ill.all, FLY - 0.1)
  tl.to(one, { opacity: 0, duration: 0.2, ease: 'none' }, FLY - 0.02)
  const no = words(
    box,
    pick('There’s no “One day” on the calendar.', 'There’s no|“One day” on|the calendar.'),
    pick(108, 124),
    { x: 0, y: pick(96, 210), w: W, align: 'center', lineHeight: '1.04' },
  )
  rise(film, no.all, starts(22, 7))
  const chipW = pick(250, 220)
  const chip = el(box, '', { x: -chipW / 2, y: -64, w: chipW, h: 92, r: 26, background: '#17161f' })
  words(chip, 'One day', pick(50, 44), { w: chipW, y: 21, align: 'center', color: '#fff' })
  const nameTags = DAYS.map((day) => {
    const { box: tag } = words(box, day, pick(38, 34), {
      ...{ color: 'var(--muted)', letterSpacing: '-0.01em', opacity: '0' },
    })
    return tag
  })
  const ASK = on('one', 1) - 0.1
  // Day by day, a little hop to each, and each says no.
  const stops = [0, 1, 2, 3, 4, 5, 6].map((day) => ASK + 0.12 + day * 0.29)
  for (const [day, at] of stops.entries()) {
    const tag = nameTags[day]
    if (!tag) continue
    tag.style.transform = 'translateX(-50%)'
    tl.to(tag, { color: '#17161f', duration: 0.08, ease: 'none' }, at + 0.1)
    tl.to(tag, { color: '#5d5b6b', duration: 0.2, ease: 'none' }, at + 0.32)
    cue(at + 0.16, 'tick', { note: 50 + day, gain: 0.5, pan: (day - 3) / 4 })
  }
  chip.style.opacity = '0'
  tl.to(chip, { opacity: 1, duration: 0.12, ease: 'none' }, ASK - 0.1)
  const FALL = (stops[6] ?? 0) + 0.34
  film.onFrame.push((time) => {
    if (time < FLY || time > END + 0.3) return
    const look = lookAt(time)
    const shown = between(time, FLY + 1, FLY + 1.6)
    for (const [day, tag] of nameTags.entries()) {
      const [x, y] = blocks.onScreen(look, blocks.foot(day))
      Object.assign(tag.style, { left: `${x}px`, top: `${y + 26}px`, opacity: `${shown}` })
    }
    const step = Math.min(6, Math.max(0, (time - (stops[0] ?? 0)) / 0.29))
    const from = Math.floor(step)
    const part = between(step - from, 0, 0.72)
    const [ax, ay] = blocks.onScreen(look, blocks.top(from))
    const [bx, by] = blocks.onScreen(look, blocks.top(Math.min(6, from + 1)))
    const hop = Math.sin(part * Math.PI) * 74
    const come = between(time, ASK - 0.12, ASK + 0.2)
    const gone = Math.max(0, time - FALL)
    const x = mix(ax, bx, part) + gone * 420
    const y = mix(ay, by, part) - 74 - hop - (1 - come) * 320 - gone * 520 + gone * gone * 3400
    chip.style.transform = `translate(${x}px, ${y}px) rotate(${gone * 95 + (part - 0.5) * (part > 0 && part < 1 ? 10 : 0)}deg)`
  })
  cue(FALL + 0.1, 'whoosh', { long: 0.5, gain: 0.35, pan: 0.6 })

  // There's today.
  leave(film, no.all, on("There's") - 0.42)
  const yes = words(box, 'There’s today.', pick(220, 170), {
    ...{ y: pick(80, 260), w: W, align: 'center', fontWeight: '800', letterSpacing: '-0.055em' },
  })
  rise(film, yes.all, [on("There's"), on('today')])
  cue(LIT, 'thud')
  cue(LIT + 0.02, 'pop', { note: 69, gain: 1.2 })
  const tag = nameTags[WEDNESDAY]
  if (tag) tl.set(tag, { color: '#17161f' }, LIT)

  // And into it.
  const DIVE = END - 0.62
  const [tx, ty] = blocks.onScreen(lookAt(DIVE), [blocks.foot(WEDNESDAY)[0], 4.3, 0.9])
  const [ax] = blocks.onScreen(lookAt(DIVE), [
    blocks.foot(WEDNESDAY)[0] - pick(1.07, 0.92),
    4.3,
    0.9,
  ])
  const towerW = (tx - ax) * 2
  const door = el(box, '', {
    ...{ x: tx - towerW / 2, y: ty - towerW / 2, w: towerW, h: towerW, r: towerW * 0.14 },
    ...{ background: '#f4614e', opacity: '0' },
  })
  tl.set(door, { opacity: 1 }, DIVE)
  const reach = (Math.hypot(W, H) * 1.25) / towerW
  tl.fromTo(door, { scale: 0.2 }, { scale: 1, duration: 0.2, ease: 'power1.in' }, DIVE)
  tl.to(door, { scale: reach, duration: 0.5, ease: 'power3.in' }, DIVE + 0.16)
  tl.to(
    yes.box,
    { scale: 1.5, opacity: 0, duration: 0.4, ease: 'power2.in', transformOrigin: '50% 80%' },
    DIVE + 0.1,
  )
  cue(DIVE - 0.1, 'whoosh', { long: 0.9, gain: 1 })
}
