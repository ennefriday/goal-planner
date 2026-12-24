import { expect, it } from 'vitest'
import { allLines, findLines, type Line, openLines, wayTo } from './branches'

interface Item {
  id: string
  title: string
  under: Item[]
}
const item = (title: string, ...under: Item[]): Item => ({ id: title, title, under })
const TREE = [
  item('Get fit', item('Winter plan', item('Run 5 km')), item('Swim')),
  item('Save money', item('Été plan')),
  item('Read'),
]
const names = (lines: Line<Item>[]) => lines.map(({ item, depth }) => `${depth} ${item.title}`)

it('wayTo names every step down to an item', () => {
  expect(wayTo(TREE, 'Run 5 km').map(({ title }) => title)).toEqual([
    'Get fit',
    'Winter plan',
    'Run 5 km',
  ])
  expect(wayTo(TREE, 'gone')).toEqual([])
  expect(wayTo(TREE, null)).toEqual([])
})

it('openLines opens only what holds the chosen item', () => {
  expect(names(openLines(TREE, null))).toEqual(['0 Get fit', '0 Save money', '0 Read'])
  expect(names(openLines(TREE, 'Get fit'))).toEqual([
    '0 Get fit',
    '1 Winter plan',
    '1 Swim',
    '0 Save money',
    '0 Read',
  ])
  expect(names(openLines(TREE, 'Winter plan'))).toContain('2 Run 5 km')
})

it('openLines keeps a long list short, but never hides the chosen one', () => {
  expect(names(openLines(TREE, null, 1))).toEqual(['0 Get fit'])
  expect(names(openLines(TREE, 'Read', 1))).toEqual(['0 Get fit', '0 Read'])
})

it('findLines looks everywhere, ignores accents and the order of words, and says where it is', () => {
  expect(findLines(TREE, 'plan').map(({ above }) => above)).toEqual([['Get fit'], ['Save money']])
  expect(names(findLines(TREE, ' ETE '))).toEqual(['1 Été plan'])
  expect(names(findLines(TREE, 'km run'))).toEqual(['2 Run 5 km'])
  expect(findLines(TREE, 'nothing')).toEqual([])
  expect(allLines(TREE)).toHaveLength(6)
})
