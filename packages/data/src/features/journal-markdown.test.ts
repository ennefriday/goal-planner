import { afterEach, expect, it, vi } from 'vitest'
import { type JournalText, journalMarkdown } from './journal-markdown'

const entry = (body: unknown, plainText = 'plain words') =>
  ({
    ...{ day: '2026-12-23', title: null, mood: null, tags: [], otherVersion: false },
    body,
    plainText,
  }) as JournalText
const words = [{ type: 'text', text: 'Words' }]
const heading = (level: unknown) => ({ type: 'heading', attrs: { level }, content: words })
const ofBody = (body: unknown) =>
  journalMarkdown([entry(body)], 'en-GB')
    .split('\n')
    .slice(4)
    .join('\n')
    .trim()

afterEach(() => vi.restoreAllMocks())

it('knows the two levels of a heading, and takes anything else for the larger one', () => {
  for (const [level, signs] of [
    [2, '####'],
    [3, '#####'],
    [-5, '####'],
    [1e9, '####'],
    ['script', '####'],
    [undefined, '####'],
  ] as const) {
    expect(ofBody({ type: 'doc', content: [heading(level)] })).toBe(`${signs} Words`)
  }
})

it('one entry that can’t be read is there with its plain words, and the others as always', () => {
  const problem = vi.spyOn(console, 'error').mockImplementation(() => {})
  let deep: object = { type: 'paragraph', content: words }
  for (let n = 0; n < 50_000; n++) deep = { type: 'blockquote', content: [deep] }
  const odd = [{ content: 'text' }, { content: [null] }, { content: [deep] }, { content: 7 }]
  for (const body of odd) expect(ofBody(body)).toBe('plain words')
  expect(problem).toHaveBeenCalledTimes(odd.length)
  const all = journalMarkdown([entry(odd[1]), entry({ content: [heading(3)] })], 'en-GB')
  expect(all).toContain('plain words\n\n---\n\n##### Words')
})
