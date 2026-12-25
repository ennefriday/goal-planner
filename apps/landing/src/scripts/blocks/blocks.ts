/**
 * 365 blocks, one for each day of a year. One set of blocks makes every picture on the page: it only moves them. Plain
 * WebGL 2 and no library. A frame is drawn only when something changed and the blocks can be seen.
 */
import { clamp, ease } from '../../lib/ease'
import { areaAt, DAYS, type Hue } from '../../lib/year'
import { cameraFor, lookFor } from './camera'
import { type Colours, readColours } from './colours'
import { gpuFor, PER_BLOCK } from './gpu'
import { chance, mix, mix3, type Vec3 } from './maths'

export { readColours }

export interface Scene {
  scene: 'field' | 'year'
  /** 0 to 1: the field becomes seven towers. */
  week: number
  /** 0 to 1: from up close to right above. */
  year: number
  filled: (day: number) => boolean
  /** The colour of today's tower. */
  area: Hue
  /** Today, with Monday as 0. */
  today: number
  colours: Colours
  night: boolean
  /** Whether any of it is on the screen. */
  on: boolean
  /** Where the words of the opening end on an upright screen, in pixels. */
  clear: number
}

interface Block {
  x: number
  z: number
  area: Hue
  /** How high it stands once it is done. */
  high: number
  /** Its own numbers from 0 to 1, so that no two move alike. */
  roll: number
  twist: number
  /** How far it is with filling in, rising under the pointer and falling into place. */
  fill: number
  lift: number
  fall: number
}

/** Soft hills, so that the field isn't flat. */
function hills(x: number, y: number): number {
  const at = (i: number, j: number) => chance(i * 57 + j * 131)
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [ease(x - i), ease(y - j)]
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
}

export interface Blocks {
  set: (change: Partial<Scene>) => void
  point: (at: [x: number, y: number] | null) => void
  resize: () => void
}

interface Options {
  scene: Scene
  calm: boolean
  small: boolean
  /** After each frame, with the foot of each tower on the screen while the week is there. */
  onDraw: (towers: [x: number, y: number][] | null) => void
}

export async function createBlocks(
  canvas: HTMLCanvasElement,
  { scene, calm, small, onDraw }: Options,
): Promise<Blocks | null> {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  })
  let paint = gl && (await gpuFor(gl, DAYS, small))
  if (!gl || !paint) return null

  const blocks: Block[] = Array.from({ length: DAYS }, (_, i) => ({
    x: 0,
    z: 0,
    area: 'health',
    high: 1,
    roll: chance(i + 3),
    twist: chance(i + 900) - 0.5,
    fill: 0,
    lift: 0,
    fall: calm ? 1 : 0,
  }))
  const numbers = new Float32Array(DAYS * PER_BLOCK)
  let [width, height, tall] = [1, 1, false]
  let pointer: [number, number] | null = null
  let [last, born] = [0, 0]
  let waiting = false

  let sharp = Math.min(devicePixelRatio || 1, small ? 1.6 : 2)
  let slow = 0
  const measure = () => {
    canvas.width = Math.round(width * sharp)
    canvas.height = Math.round(height * sharp)
  }
  /** Eight slow frames in a row, and the picture gets a little less sharp instead of jerky. */
  const keepUp = (took: number) => {
    slow = took > 26 && took < 400 ? slow + 1 : 0
    if (slow <= 7 || sharp <= 0.8) return
    sharp *= 0.8
    slow = 0
    measure()
  }

  function ask() {
    if (waiting || !scene.on || !paint) return
    waiting = true
    requestAnimationFrame(draw)
  }

  function draw(now: number) {
    waiting = false
    if (!scene.on || !paint) return
    keepUp(now - last)
    const step = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    born ||= now

    let still = true
    /** A step from one number to another. As long as there is one to take, more frames follow. */
    const go = (from: number, to: number, speed: number) => {
      const next = calm ? to : mix(from, to, 1 - Math.exp(-speed * step))
      if (Math.abs(next - to) <= 0.002) return to
      still = false
      return next
    }

    const aspect = width / height
    const camera = cameraFor(lookFor({ ...scene, width, height, tall }), aspect)
    const under = pointer && !calm ? camera.ground(...pointer) : null
    const field = scene.scene === 'field'
    const { colours } = scene
    // Seen from above, all blocks are equally high.
    const flat = field ? 0 : ease((scene.year - 0.35) / 0.5)
    const [wide, apart] = tall ? [1.85, 2.42] : [2.15, 3.3]

    for (const [i, block] of blocks.entries()) {
      const { x, z, roll } = block
      block.fill = go(block.fill, scene.filled(i) ? 1 : 0, 7)
      const away = under ? Math.hypot(x - under[0], z - under[1]) : 9
      block.lift = go(block.lift, away < 5 ? Math.exp((-away * away) / 3.2) : 0, 9)
      if (block.fall < 1) {
        const wait = (Math.hypot(x, z) * 0.035 + roll * 0.12) * 1000
        block.fall = clamp((now - born - wait) / 750)
        if (block.fall < 1) still = false
      }
      const high =
        mix(mix(0.34, block.high, block.fill), 0.5, flat) + block.lift * mix(1.3, 0.5, flat)
      let place: Vec3 = [x, (1 - block.fall) ** 4 * 9, z]
      let size: Vec3 = [0.9, high, 0.9]
      let turn = 0
      const [solid, pale] = colours.areas[block.area]
      let colour = mix3(pale, solid, block.fill)
      if (field && scene.week > 0) {
        const t = ease(clamp(scene.week * 1.55 - roll * 0.3 - (x / 25 + 0.5) * 0.25))
        const flight = Math.sin(t * Math.PI)
        const day = (scene.today + i) % 7
        place = mix3(place, [(day - 3) * apart, Math.floor(i / 7) * 0.162, 0], t)
        place[1] += flight * (2 + roll * 5)
        turn = flight * (roll - 0.5) * 5 + t * block.twist * 0.09
        size = mix3(size, [wide, 0.14, wide], t)
        colour = mix3(colour, i % 7 ? colours.plain : colours.areas[scene.area][0], t)
      }
      numbers.set([...place, turn, ...size, ...colour], i * PER_BLOCK)
    }

    const towers = field ? ease(scene.week) : 0
    paint({
      blocks: numbers,
      view: camera.matrix,
      eye: camera.eye,
      around: field ? mix(17, 14, towers) : 17,
      middle: 4 * towers,
      floorShade: field ? 1 - towers : 1 - flat,
      night: scene.night,
    })
    const foot = (day: number) => camera.onScreen([(day - 3) * apart, 0, wide / 2])
    onDraw(
      field && scene.week > 0.7
        ? [0, 1, 2, 3, 4, 5, 6].map((day) => {
            const [x, y] = foot(day)
            return [(x / 2 + 0.5) * width, (0.5 - y / 2) * height]
          })
        : null,
    )
    if (!still) ask()
  }

  // A phone takes the graphics chip away from a page in the background, and gives it back later.
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    paint = null
  })
  canvas.addEventListener('webglcontextrestored', async () => {
    paint = await gpuFor(gl, DAYS, small)
    ask()
  })

  const resize = () => {
    width = canvas.clientWidth || innerWidth
    height = canvas.clientHeight || innerHeight
    tall = innerWidth < innerHeight * 0.9
    measure()
    const [columns, rows] = tall ? [15, 25] : [25, 15]
    for (const [i, block] of blocks.entries()) {
      const [column, row] = [i % columns, Math.floor(i / columns)]
      block.x = column - (columns - 1) / 2
      block.z = row - (rows - 1) / 2
      block.area = areaAt(column, row, columns, rows)
      block.high =
        0.55 + 2.1 * hills(column * 0.34 + 9, row * 0.34 + 4) ** 1.5 + 0.25 * chance(i + 77)
    }
    ask()
  }
  resize()
  return {
    set(change) {
      Object.assign(scene, change)
      ask()
    },
    point(at) {
      pointer = at && [(at[0] / width) * 2 - 1, 1 - (at[1] / height) * 2]
      ask()
    },
    resize,
  }
}
