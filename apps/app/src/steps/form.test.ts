import { expect, it } from 'vitest'
import { changesOf, isChanged } from './form'

const before = { title: 'Plan', endDate: null, parent: { type: 'goals', id: 'a' } }

it('finds only what differs', () => {
  expect(changesOf({ ...before, title: 'New', endDate: null }, before)).toEqual({ title: 'New' })
  expect(changesOf({ ...before, parent: { type: 'goals', id: 'b' } }, before)).toEqual({
    parent: { type: 'goals', id: 'b' },
  })
  expect(changesOf({ ...before, parent: null }, before as never)).toEqual({ parent: null })
})

it('typing something and taking it back is no change', () => {
  expect(isChanged({ ...before, parent: { type: 'goals', id: 'a' } }, before)).toBe(false)
  expect(isChanged({ ...before, title: 'Plan ' }, before)).toBe(true)
})
