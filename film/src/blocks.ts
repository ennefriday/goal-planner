/** The 365 blocks of the landing page, led by the film: nothing here remembers the frame before. */

import { clamp, ease } from '../../apps/landing/src/lib/ease'
import { areaAt, DAYS, type Hue } from '../../apps/landing/src/lib/year'
import { cameraFor, type Look } from '../../apps/landing/src/scripts/blocks/camera'
import { readColours } from '../../apps/landing/src/scripts/blocks/colours'
import { gpuFor, PER_BLOCK } from '../../apps/landing/src/scripts/blocks/gpu'
import { chance, mix, mix3, type Vec3 } from '../../apps/landing/src/scripts/blocks/maths'

export type { Look }
export const ZOOM = 1 / Math.tan(0.21)

export interface Shot {
  look: Look
  /** 0 to 1: all blocks fall into their places. */
  land: number
  /** 0 to 1: the field becomes seven towers. */
  week: number
  /** 0 to 1: today's tower gets its colour. */
  lit: number
  today: number
  area: Hue
  /** How far each day is filled in. */
  done: (day: number, roll: number) => number
  /** 0 to 1: all blocks are equally high, as seen from above. */
  flat: number
  /** 0 to 1: one after the other gets smaller until none is left. */
  gone: number
  /** Another colour for a day than the one it has in the picture of the year. */
  hue?: (day: number) => Hue | undefined
  /** Another height, as far as the day is filled in. */
  high?: (day: number, filled: number) => number | undefined
}
/** The number of the day in a column and row of the wide field, and where its middle is. */
export const dayAt = (column: number, row: number) => row * 25 + column
export const spotOf = (day: number): Vec3 => [(day % 25) - 12, 0, Math.floor(day / 25) - 7]

export interface Blocks {
  draw: (shot: Shot) => void
  /** Where a place in the 3D picture is on the screen, in pixels. */
  onScreen: (look: Look, point: Vec3) => [number, number]
  /** The middle of a tower's foot. */
  foot: (day: number) => Vec3
  top: (day: number) => Vec3
}

const smooth = (t: number) => ease(clamp(t))

function hills(x: number, y: number): number {
  const at = (i: number, j: number) => chance(i * 57 + j * 131)
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [ease(x - i), ease(y - j)]
  return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v)
}

export async function makeBlocks(canvas: HTMLCanvasElement, tall: boolean): Promise<Blocks> {
  const gl = canvas.getContext('webgl2', {
    ...{ alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true },
  })
  const paint = gl && (await gpuFor(gl, DAYS, false))
  if (!gl || !paint) throw new Error('No WebGL 2')
  const [columns, rows] = tall ? [15, 25] : [25, 15]
  const colours = readColours(false)
  const aspect = canvas.width / canvas.height
  const [wide, apart] = tall ? [1.85, 2.42] : [2.15, 3.3]
  const blocks = Array.from({ length: DAYS }, (_, i) => {
    const [column, row] = [i % columns, Math.floor(i / columns)]
    return {
      x: column - (columns - 1) / 2,
      z: row - (rows - 1) / 2,
      area: areaAt(column, row, columns, rows),
      high: 0.55 + 2.1 * hills(column * 0.34 + 9, row * 0.34 + 4) ** 1.5 + 0.25 * chance(i + 77),
      roll: chance(i + 3),
      twist: chance(i + 900) - 0.5,
    }
  })
  const numbers = new Float32Array(DAYS * PER_BLOCK)
  return {
    draw({ look, land, week, lit, today, area, done, flat, gone, hue, high: own }) {
      const camera = cameraFor(look, aspect)
      for (const [i, block] of blocks.entries()) {
        const { x, z, roll } = block
        const wait = Math.hypot(x, z) * 0.028 + roll * 0.16
        const fall = clamp((land * 1.7 - wait) / 0.8)
        const filled = done(i, roll)
        const high = own?.(i, filled) ?? mix(mix(0.34, block.high, filled), 0.5, flat)
        let place: Vec3 = [x, (1 - fall) ** 4 * 11, z]
        let size: Vec3 = [0.9, high, 0.9]
        let turn = 0
        const [solid, pale] = colours.areas[hue?.(i) ?? block.area]
        let colour = mix3(pale, solid, filled)
        if (week > 0) {
          const t = smooth(week * 1.55 - roll * 0.3 - (x / 25 + 0.5) * 0.25)
          const flight = Math.sin(t * Math.PI)
          const day = (today + i) % 7
          place = mix3(place, [(day - 3) * apart, Math.floor(i / 7) * 0.162, 0], t)
          place[1] += flight * (2 + roll * 5)
          turn = flight * (roll - 0.5) * 5 + t * block.twist * 0.09
          size = mix3(size, [wide, 0.14, wide], t)
          const on = smooth(lit * 1.6 - (Math.floor(i / 7) / 53) * 0.6)
          const plain = i % 7 ? colours.plain : mix3(colours.plain, colours.areas[area][0], on)
          colour = mix3(colour, plain, t)
        }
        if (gone > 0) {
          const left = 1 - smooth(gone * 1.7 - roll * 0.7)
          size = [size[0] * left, size[1] * left, size[2] * left]
        }
        numbers.set([...place, turn, ...size, ...colour], i * PER_BLOCK)
      }
      const towers = smooth(week)
      paint({
        ...{ blocks: numbers, view: camera.matrix, eye: camera.eye, night: false },
        around: mix(17, 14, towers),
        middle: 4 * towers,
        floorShade: (1 - towers) * (1 - flat) * (1 - gone),
      })
    },
    onScreen(look, point) {
      const [x, y] = cameraFor(look, aspect).onScreen(point)
      return [(x / 2 + 0.5) * canvas.width, (0.5 - y / 2) * canvas.height]
    },
    foot: (day) => [(day - 3) * apart, 0, wide / 2],
    top: (day) => [(day - 3) * apart, 52 * 0.162 + 0.14, 0],
  }
}

export const mixLook = (a: Look, b: Look, t: number): Look => ({
  target: mix3(a.target, b.target, t),
  yaw: mix(a.yaw, b.yaw, t),
  pitch: mix(a.pitch, b.pitch, t),
  dist: mix(a.dist, b.dist, t),
  shift: [mix(a.shift[0], b.shift[0], t), mix(a.shift[1], b.shift[1], t)],
})
