import { type Area, door, el, type Film, NOTE, words } from '../kit'
import { caption, chapter, INTRO, letters, phoneOn, say } from './kit'

export const duration = 43.6
const W = 1920
/** The small tiles at the top of the welcome, as they are in the photographs. */
const STEPS: Area[] = ['health', 'education', 'mental', 'health', 'education']

/** An account, five questions, and something done. */
export function build(film: Film) {
  const { tl, cue } = film
  const box = chapter(film, 3, duration, [1420, 180])
  const phone = phoneOn(film, box, { x: 1190, y: 120, w: 540, at: INTRO - 0.05 })
  const text = { x: 120, y: 380, size: 150 }

  // An account.
  phone.show('signup-start', 0)
  phone.near([16, 40, 358, 280], INTRO + 0.85, { zoom: 1.4, to: [1410, 460] })
  let t = say(film, box, 'First,|an account.', INTRO + 0.5, { ...text, until: INTRO + 2.9 })
  phone.near([16, 640, 358, 200], t - 0.95, { zoom: 1.4, to: [1410, 660], long: 0.6 })
  phone.tap('button:Use email', t - 0.35)
  phone.show('signup-email', t - 0.1, 'push')
  phone.near([16, 60, 358, 350], t - 0.1, { zoom: 1.45, to: [1420, 520], long: 0.7 })
  t = say(film, box, 'An email and|a password.', t + 0.1, { ...text, size: 136, until: t + 2.5 })
  phone.tap('button:Create account', t - 0.4)
  phone.show('signup-code', t - 0.15, 'push')
  phone.near([16, 60, 358, 310], t - 0.1, { zoom: 1.45, to: [1420, 520], long: 0.6 })
  letters(film, phone, [32, 258, 34, 27], t + 1, 4, { each: 0.17 })
  t = say(film, box, 'Then a code,|by email.', t + 0.1, { ...text, size: 140, until: t + 2.8 })
  phone.tap('button:Confirm', t - 0.4)

  // Five questions: five tiles, first large, then small beside the phone.
  const FIVE = t
  phone.move(FIVE - 0.2, { y: 1300, turn: 8, long: 0.6 })
  t = say(film, box, 'Five questions.', FIVE + 0.1, {
    ...{ x: 0, y: 190, w: W, align: 'center', size: 200, until: FIVE + 2.2 },
  })
  const BESIDE = t + 2.2
  say(film, box, 'Skip what you like.', t, {
    ...{ x: 0, y: 190, w: W, align: 'center', size: 200, until: BESIDE + 0.1 },
  })
  const small = 0.42
  const row: HTMLElement[] = []
  const fills = STEPS.map((area, i) => {
    const [x, y] = [150 + i * 330, 500]
    const tile = el(box, 'tile', { x, y, w: 300, h: 300, r: 44, zIndex: '2' })
    tile.dataset.area = area
    row.push(tile)
    const solid = el(tile, 'solid')
    const faces = [el(tile, ''), el(tile, 'on')].map((face) => {
      Object.assign(face.style, { inset: '0' })
      return words(face, `${i + 1}`, 210, {
        ...{ y: 40, w: 300, align: 'center', fontWeight: '800' },
      }).all
    })
    const at = FIVE + 0.35 + i * 0.13
    tl.fromTo(
      tile,
      { scale: 0, rotate: i % 2 ? 14 : -14 },
      { scale: 1, rotate: 0, duration: 0.55, ease: 'pop' },
      at,
    )
    cue(at, 'pop', { note: [60, 62, 64, 67, 69][i] ?? 60, gain: 0.8, pan: i / 2.5 - 0.8 })
    if (i % 2) {
      const skip = FIVE + 2.55 + i * 0.12
      tl.to(tile, { y: -90, rotate: 7, duration: 0.24, ease: 'power2.out' }, skip)
      tl.to(tile, { y: 0, rotate: 0, duration: 0.45, ease: 'bounce.out' }, skip + 0.24)
      cue(skip, 'tick', { note: 72, gain: 0.7 })
    }
    tl.to(
      tile,
      {
        ...{ x: 120 + i * 146 - x, y: 236 - y, scale: small },
        ...{ transformOrigin: '0% 0%', duration: 0.7, ease: 'glide' },
      },
      BESIDE + i * 0.03,
    )
    return (time: number) => {
      const [, on] = faces
      tl.to(
        [solid, solid.nextElementSibling?.nextElementSibling ?? solid],
        {
          ...{ opacity: 1, duration: 0.18, ease: 'none' },
        },
        time,
      )
      if (on) tl.fromTo(on, { scale: 0.7 }, { scale: 1, duration: 0.4, ease: 'pop' }, time)
      cue(time, 'pop', { note: NOTE[area] })
    }
  })
  const line = { x: 120, y: 480, size: 130 }
  const next = (i: number, name: string, at: number) => {
    phone.tap('button:Next', at - 0.25)
    phone.show(name, at, 'push')
    fills[i]?.(at + 0.1)
  }

  // One: what matters.
  phone.show('welcome-1-empty', BESIDE - 0.5, 'cut')
  phone.near([16, 80, 358, 700], BESIDE + 0.1, { zoom: 1.12, to: [1430, 580] })
  cue(BESIDE, 'whoosh', { long: 0.8, gain: 0.6 })
  t = say(film, box, 'Choose what|matters.', BESIDE + 0.7, { ...line, until: BESIDE + 4.2 })
  for (const [i, [x, y, area]] of (
    [
      [16, 222, 'health'],
      [200, 222, 'education'],
      [200, 480, 'mental'],
    ] as const
  ).entries()) {
    const at = BESIDE + 1.6 + i * 0.6
    phone.tap([x, y, 174, 76], at)
    phone.change('welcome-1-three', [[x, y, 174, 76]], at)
    cue(at + 0.02, 'pop', { note: NOTE[area] })
  }
  phone.change('welcome-1-three', [[0, 16, 280, 40], 'button:Next'], BESIDE + 1.6)

  // Two: one day. And nothing gets lost.
  next(0, 'welcome-2-filled', t - 0.1)
  phone.near([16, 80, 358, 380], t, { zoom: 1.4, to: [1440, 560], long: 0.7 })
  letters(film, phone, [32, 164, 110, 36], t + 1, 9, { colour: '#fde6e3' })
  t = say(film, box, 'Name|one goal.', t + 0.1, { ...line, until: t + 3 })
  phone.move(t - 0.15, { y: 1300, turn: 10, long: 0.55 })
  t = say(film, box, 'Closed the app|halfway?', t, { ...line, size: 116, until: t + 2.1 })
  phone.near([16, 80, 358, 380], t - 0.9, { zoom: 1.4, to: [1440, 560], long: 0.8 })
  t = say(film, box, 'It’s all|still there.', t, { ...line, until: t + 2.3 })

  // Three: a small habit.
  next(1, 'welcome-3-choices', t - 0.1)
  phone.near([16, 80, 358, 620], t, { zoom: 1.2, to: [1430, 590], long: 0.7 })
  phone.tap([16, 323, 358, 56], t + 1.2)
  phone.change('welcome-3-chosen', [[16, 214, 358, 60], [16, 323, 358, 56], 'button:Next'], t + 1.2)
  cue(t + 1.22, 'pop', { note: NOTE.health })
  phone.tap([16, 553, 175, 44], t + 2.3)
  phone.change('welcome-3-chosen', [[16, 548, 374, 130]], t + 2.3)
  t = say(film, box, 'Add one|small habit.', t + 0.1, { ...line, until: t + 3.4 })

  // Four: do it.
  next(2, 'welcome-4-before', t - 0.1)
  tl.to(row, { x: -1600, duration: 0.45, ease: 'power2.in', stagger: 0.03 }, t + 0.35)
  phone.near([16, 187, 358, 384], t + 0.2, { zoom: 2.05, to: [960, 560], long: 1 })
  t = caption(film, box, 'Do it once, if you like.', t + 1, { until: t + 3.7, y: 400, size: 84 })
  phone.tap([16, 187, 358, 384], t)

  // Five: the colour leaves the tile and fills everything, as it does in the app.
  const FULL = t + 0.02
  cue(FULL, 'pop', { note: NOTE.health, gain: 1.2 })
  const TODAY = FULL + 4.2
  const full = door(film, 'health', FULL, TODAY + 0.7, [960, 560], 700)
  full.style.zIndex = '4'
  const end = phoneOn(film, full, { x: 1190, y: 120, w: 540, at: FULL + 0.35 })
  end.show('welcome-5-done', 0)
  cue(FULL + 1, 'shine')
  say(film, full, 'It ends with|something|done.', FULL + 0.75, {
    ...{ x: 120, y: 290, size: 170, until: TODAY + 0.1 },
  })
  end.near([16, 190, 358, 380], FULL + 1.4, { zoom: 1.35, to: [1420, 560] })
  end.lift([16, 500, 118, 44], FULL + 2.2, TODAY - 0.5, { by: 1.35, dx: -20, dy: 20 })
  end.lift([142, 500, 114, 44], FULL + 2.4, TODAY - 0.4, { by: 1.35, dx: 40, dy: 20 })
  end.tap([16, 708, 358, 52], TODAY - 0.1)

  // It becomes the first tile of Today.
  phone.show('today-after-welcome', FULL + 0.8, 'cut')
  phone.near(null, FULL + 0.8, { long: 0.1 })
  const [x, y, w, h] = phone.where('tile:Walk around the block', TODAY)
  tl.to(
    full,
    {
      clipPath: `inset(${y}px ${W - x - w}px ${1080 - y - h}px ${x}px round 30px)`,
      ...{ duration: 0.65, ease: 'glide' },
    },
    TODAY,
  )
  tl.to([end.box], { opacity: 0, duration: 0.2, ease: 'none' }, TODAY)
  cue(TODAY, 'whoosh', { long: 0.7, gain: 0.6 })
  t = say(film, box, 'And this is|your Today.', TODAY + 0.6, { ...text, until: TODAY + 2.9 })
  phone.near([16, 20, 358, 380], TODAY + 0.9, { zoom: 1.2, to: [1440, 500] })
  say(film, box, 'See it again|from Settings.', t, { ...text, size: 130, until: duration + 1 })
}
