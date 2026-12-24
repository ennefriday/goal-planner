import { expect, it } from 'vitest'
import { passedWords, progressWords } from './words'

const steps = (...states: ('open' | 'done')[]) => ({
  steps: states.map((state, index) => ({
    id: `${index}`,
    habitId: null,
    title: '',
    state,
    elsewhere: false,
    amount: null,
  })),
})

it('counts the steps, and says how far it is once started', () => {
  expect(progressWords(steps('open'))).toBe('1 step')
  expect(progressWords(steps('open', 'open'))).toBe('2 steps')
  expect(progressWords(steps('done', 'open'))).toBe('1 of 2')
})

it('names what was already done, up to two', () => {
  expect(passedWords(['Read'])).toBe('Read is already done.')
  expect(passedWords(['Read', 'Walk'])).toBe('Read and Walk are already done.')
  expect(passedWords(['Read', 'Walk', 'Pray'])).toBe('3 habits are already done.')
})
