import { clamp, ease } from '../../lib/ease'
import { cross, dot, mix, mix3, multiply, type Vec3 } from './maths'

/** Height of the picture, as an angle. */
const FOV = 0.42
const ZOOM = 1 / Math.tan(FOV / 2)

export interface Look {
  target: Vec3
  yaw: number
  pitch: number
  dist: number
  /** Moves the picture on the screen without turning anything. */
  shift: [number, number]
}

export interface Camera {
  matrix: Float32Array
  eye: Vec3
  /** The place on the ground under a point of the screen, both from -1 to 1. */
  ground: (x: number, y: number) => [number, number] | null
  /** Where a point is on the screen, both from -1 to 1. */
  onScreen: (point: Vec3) => [number, number]
}

export function cameraFor({ target, yaw, pitch, dist, shift }: Look, aspect: number): Camera {
  const [cp, sp, cy, sy] = [Math.cos(pitch), Math.sin(pitch), Math.cos(yaw), Math.sin(yaw)]
  const back: Vec3 = [sy * cp, sp, cy * cp]
  const right: Vec3 = [cy, 0, -sy]
  const up = cross(back, right)
  const eye: Vec3 = [
    target[0] + back[0] * dist,
    target[1] + back[1] * dist,
    target[2] + back[2] * dist,
  ]
  const near = Math.max(0.5, dist - 60)
  const far = dist + 90
  const turn = [
    ...[right[0], up[0], back[0], 0],
    ...[right[1], up[1], back[1], 0],
    ...[right[2], up[2], back[2], 0],
    ...[-dot(right, eye), -dot(up, eye), -dot(back, eye), 1],
  ]
  const lens = [
    ...[ZOOM / aspect, 0, 0, 0],
    ...[0, ZOOM, 0, 0],
    ...[-shift[0], -shift[1], (far + near) / (near - far), -1],
    ...[0, 0, (2 * far * near) / (near - far), 0],
  ]
  const matrix = multiply(lens, turn)
  return {
    matrix,
    eye,
    onScreen([x, y, z]) {
      const row = (r: number) =>
        (matrix[r] ?? 0) * x +
        (matrix[4 + r] ?? 0) * y +
        (matrix[8 + r] ?? 0) * z +
        (matrix[12 + r] ?? 0)
      return [row(0) / row(3), row(1) / row(3)]
    },
    ground(px, py) {
      const x = ((px - shift[0]) * aspect) / ZOOM
      const y = (py - shift[1]) / ZOOM
      const ray = (i: 0 | 1 | 2) => right[i] * x + up[i] * y - back[i]
      if (ray(1) > -0.02) return null
      const along = (0.6 - eye[1]) / ray(1)
      return [eye[0] + ray(0) * along, eye[2] + ray(2) * along]
    },
  }
}

export interface View {
  scene: 'field' | 'year'
  /** From 0 to 1: the field becomes seven towers. */
  week: number
  /** From 0 to 1: from up close to right above. */
  year: number
  /** The screen, in pixels, and whether it is upright. */
  width: number
  height: number
  tall: boolean
  /** Where the words end in each scene, in pixels from the top. */
  clear: Clear
}

export interface Clear {
  field: number
  week: number
  year: number
}

/** Where the camera is for what the page shows. */
export function lookFor({ scene, week, year, width, height, tall, clear }: View): Look {
  const aspect = width / height
  /** How far away something this wide and high fits into a share of the screen. */
  const fit = (w: number, h: number, wide: number, high: number) =>
    Math.max((h * ZOOM) / 2 / high, (w * ZOOM) / 2 / wide / aspect)

  /**
   * Something this wide and high, as large as designed and in its place, unless words are there. Then it goes lower, and
   * gets smaller if it has to. `under` is the room that it needs below itself.
   */
  const below = (
    w: number,
    h: number,
    share: [number, number],
    y: number,
    end: number,
    under: number,
  ) => {
    const room = Math.max(0.15, (height - end - 8 - under) / height)
    const dist = fit(w, h, share[0], Math.min(share[1], room))
    const half = (h * ZOOM) / 2 / dist
    return { dist, y: Math.min(y, 1 - (2 * (end + 8)) / height - half) }
  }

  if (scene === 'field') {
    const t = ease(week)
    const wide = clamp((aspect - 0.6) / 1.1)
    const dist = tall ? fit(15, 15, 0.86, 1) : fit(29, 13, 0.79, 0.72)
    const shift = tall ? [0.1, 1 - (2 * (clear.field + width * 0.47)) / height] : [0.66, -0.42]
    const towers = tall
      ? below(17.5, 9.4, [0.96, 0.5], -0.36, clear.week, 60)
      : below(24, 9.4, [0.8, 0.46], -0.38, clear.week, 60)
    return {
      target: mix3([0, 0, 0], [0, 4, 0], t),
      yaw: mix(mix(-0.62, -0.66, wide), -0.16, t),
      pitch: mix(mix(0.72, 0.52, wide), 0.2, t),
      dist: mix(dist, towers.dist, t),
      shift: [mix(shift[0] ?? 0, 0, t), mix(shift[1] ?? 0, towers.y, t)],
    }
  }
  const t = ease(year)
  const above = tall
    ? below(15.4, 25.4, [0.92, 0.66], -0.2, clear.year, 12)
    : below(25.4, 15.4, [0.88, 0.7], -0.17, clear.year, 12)
  return {
    target: mix3([tall ? 1 : -3, 1, 2], [0, 0, 0], t),
    yaw: mix(-0.75, 0, t),
    pitch: mix(0.2, Math.PI / 2, t),
    dist: mix(tall ? 26 : 19, above.dist, t),
    shift: [0, mix(-0.28, above.y, t)],
  }
}
