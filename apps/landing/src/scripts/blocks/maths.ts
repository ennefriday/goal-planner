export type Vec3 = [number, number, number]

export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export function unit(a: Vec3): Vec3 {
  const long = Math.hypot(...a)
  return [a[0] / long, a[1] / long, a[2] / long]
}

/** The same number from 0 to 1 each time, for this `i`. */
export function chance(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Two 4 by 4 matrices, column by column as WebGL has them. */
export function multiply(a: number[], b: number[]): Float32Array {
  const out = new Float32Array(16)
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let sum = 0
      for (let k = 0; k < 4; k++) sum += (a[k * 4 + r] ?? 0) * (b[c * 4 + k] ?? 0)
      out[c * 4 + r] = sum
    }
  return out
}
