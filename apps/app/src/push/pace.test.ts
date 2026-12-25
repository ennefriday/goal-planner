import { expect, it } from 'vitest'
import { lately, waitToSave } from './pace'

const MINUTE = 60_000

it('saves a few seconds after a change, and slows down after many', () => {
  expect(waitToSave([], 0)).toBe(3000)
  const quick = Array.from({ length: 15 }, (_, n) => n * 1000)
  expect(waitToSave(quick.slice(1), 15_000)).toBe(3000)
  expect(waitToSave(quick, 15_000)).toBe(119_000)
  expect(waitToSave(quick, 10 * MINUTE)).toBe(3000)
  expect(waitToSave(quick, 61 * MINUTE)).toBe(3000)
})

it('someone who never stops changing things stays well below what the server takes', () => {
  let saves: number[] = []
  let most = 0
  for (let now = 0; now < 5 * 60 * MINUTE; now += waitToSave(saves, now)) {
    saves = [...lately(saves, now), now]
    most = Math.max(most, saves.length)
  }
  expect(most).toBeLessThanOrEqual(45)
})
