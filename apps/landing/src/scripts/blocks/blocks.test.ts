import { expect, test } from 'vitest'
import { cameraFor, lookFor, type View } from './camera'
import { coloursFrom, rgb } from './colours'
import { roundedCube } from './cube'
import { multiply } from './maths'

const wide: View = {
  scene: 'year',
  week: 0,
  year: 1,
  width: 1440,
  height: 900,
  tall: false,
  clear: { field: 0, week: 0, year: 0 },
}
const upright: View = { ...wide, width: 390, height: 844, tall: true }

const camera = (view: View) => cameraFor(lookFor(view), view.width / view.height)

test('from above, the whole year is on the screen, lying and upright', () => {
  for (const [view, w, h] of [
    [wide, 12.5, 7.5],
    [upright, 7.5, 12.5],
  ] as const)
    for (const [x, z] of [
      [-w, -h],
      [w, h],
    ] as const)
      for (const place of camera(view).onScreen([x, 0.5, z]))
        expect(Math.abs(place)).toBeLessThan(1)
})

test('the year makes room for the words above it', () => {
  const view = { ...upright, height: 640, width: 320, clear: { field: 0, week: 0, year: 240 } }
  const top = 0.5 - camera(view).onScreen([0, 0.5, -12.7])[1] / 2
  const bottom = 0.5 - camera(view).onScreen([0, 0.5, 12.7])[1] / 2
  expect(top * view.height).toBeGreaterThan(236)
  expect(bottom).toBeLessThan(1)
})

test('the place under the pointer is where that place is drawn', () => {
  const view: View = { ...wide, scene: 'field', year: 0 }
  const [x, y] = camera(view).onScreen([3, 0.6, -2])
  const [gx, gz] = camera(view).ground(x, y) ?? []
  expect(gx).toBeCloseTo(3, 4)
  expect(gz).toBeCloseTo(-2, 4)
})

test('a cube has five faces and only looks outwards', () => {
  const { points, list } = roundedCube(2)
  expect(points.length / 6).toBe(5 * 6 * 6)
  expect(Math.max(...list)).toBe(points.length / 6 - 1)
  for (let i = 0; i < points.length; i += 6)
    expect(Math.hypot(...points.slice(i + 3, i + 6))).toBeCloseTo(1)
})

test('matrices are multiplied column by column', () => {
  const move = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 6, 7, 1]
  const double = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1]
  expect([...multiply(double, move)].slice(12)).toEqual([10, 12, 14, 1])
})

test('what is pale lies between the page and the solid colour', () => {
  const tokens: Record<string, string> = {
    '--bg': '#fff',
    '--line': '#e4e3ea',
    '--area': '#f4614e',
    '--on-area': '#27100c',
    '--area-tint': '#4d2626',
  }
  const read = (name: string) => tokens[name] ?? ''
  const [solid, pale] = coloursFrom(read, false).areas.health
  expect(solid).toEqual(rgb('#f4614e'))
  expect(pale[1]).toBeGreaterThan(solid[1])
  expect(pale[1]).toBeLessThan(1)
  expect(coloursFrom(read, true).areas.health[1]).toEqual(rgb('#4d2626'))
})
