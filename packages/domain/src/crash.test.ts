import { describe, expect, it } from 'vitest'
import {
  answerQuestion,
  type CrashBook,
  chooseReports,
  dropCrash,
  EMPTY_BOOK,
  isCrash,
  knownWords,
  MOST_WAITING,
  noteAsked,
  noteCrash,
  openBook,
  placesIn,
  questionFor,
  readError,
  sendable,
} from './crash'

const APP = 'https://localhost/assets/index-B1xY_3-z.js'
const PLACE = { file: 'index-B1xY_3-z.js', line: 1, column: 23456 }

/** What someone wrote. None of it may ever come out. */
const PRIVATE = [
  'Mama',
  'Grüße',
  'divorce',
  'lose 12 kilos',
  'me@example.com',
  '3f2b8c1e-0d4a-4f6b-9a7c-1b2c3d4e5f60',
  '日記',
]
const DIARY = PRIVATE.join(' ')

const without = (value: unknown) => {
  const text = JSON.stringify(value)
  for (const word of DIARY.split(' ')) expect(text).not.toContain(word)
}

describe('an error is cut down to what is known', () => {
  it('keeps the kind, a known sentence and the places in our own files', () => {
    const error = new TypeError(`Cannot read properties of undefined (reading '${DIARY}')`)
    error.stack = `TypeError: Cannot read properties of undefined (reading '${DIARY}')
    at ${DIARY} (${APP}:1:23456)
    at async Promise.all (index 0)
    at ${APP}:1:99`
    expect(readError(error)).toEqual([
      {
        type: 'TypeError',
        text: 'Cannot read properties of undefined',
        places: [PLACE, { ...PLACE, column: 99 }],
      },
    ])
  })

  it('no field of an error lets a word through', () => {
    const cause = Object.assign(new RangeError(DIARY), { name: DIARY, code: DIARY })
    cause.stack = `${DIARY}: ${DIARY}\n    at Object.${DIARY} [as ${DIARY}] (${APP}:1:2)`
    const error = Object.assign(new Error(DIARY, { cause }), {
      name: DIARY,
      details: DIARY,
      hint: DIARY,
      fileName: DIARY,
      toString: () => DIARY,
    })
    error.stack = `${DIARY}: ${DIARY}
    at ${DIARY} (https://localhost/goals/3f2b8c1e-0d4a-4f6b-9a7c-1b2c3d4e5f60:1:1)
    at Mama (https://localhost/assets/Mama.js:1:1)
    at divorce (${APP}:1:23456)
${DIARY}@${APP}:1:7`
    const read = readError(error, `\n    at ${DIARY} (${APP}:1:5)\n    in ${DIARY}`)
    without(read)
    expect(read).toEqual([
      { type: 'Error', text: '', places: [PLACE, { ...PLACE, column: 7 }] },
      { type: 'Error', text: '', places: [{ ...PLACE, column: 2 }] },
    ])
  })

  it('a message that looks like a place is not one', () => {
    const fake = '    at x (https://localhost/assets/diary-Mama1234.js:1:1)'
    const error = new Error(`${DIARY}\n${fake}\nmore`)
    error.stack = `Error: ${DIARY}\n${fake}\nmore\n    at a (${APP}:1:23456)`
    expect(readError(error)[0]?.places).toEqual([PLACE])
  })

  it('takes the places of the screen only when the error has none', () => {
    const screen = `\n    at ${DIARY} (${APP}:1:23456)`
    const bare = new Error('x')
    bare.stack = undefined
    expect(readError(bare, screen)[0]?.places).toEqual([PLACE])
  })

  it.each([
    ['a text', DIARY],
    ['nothing', undefined],
    ['null', null],
    ['an answer of the server', { message: DIARY, code: '23505', details: DIARY }],
    ['a list', [DIARY]],
  ])('%s that was thrown says nothing', (_, thrown) => {
    expect(readError(thrown)).toEqual([{ type: 'Error', text: '', places: [] }])
  })

  it('an error that fails when it is read is no second crash', () => {
    const trap = new Proxy(new Error(DIARY), {
      get: () => {
        throw new Error(DIARY)
      },
    })
    expect(readError(trap)).toEqual([{ type: 'Error', text: '', places: [] }])
  })

  it('stops at a cause that goes round in circles, and at a very long stack', () => {
    const error = new Error('x')
    error.cause = error
    error.stack = Array.from({ length: 500 }, (_, n) => `    at a (${APP}:1:${n})`).join('\n')
    const read = readError(error)
    expect(read).toHaveLength(3)
    expect(read[0]?.places).toHaveLength(20)
  })

  it('reads the stacks of Safari and of the Windows app', () => {
    const stack = `e@capacitor://x/assets/a.js:1:1
c@${APP}:1:23456
@http://tauri.localhost/assets/index-B1xY_3-z.js:1:99
global code@${APP}:1:3
[native code]`
    expect(placesIn(stack).map(({ column }) => column)).toEqual([23456, 99, 3])
  })
})

describe('what counts as a crash', () => {
  const counts = (error: unknown, stack?: string) => {
    if (error instanceof Error) error.stack = stack
    return isCrash(error, readError(error))
  }
  const named = (name: string) => Object.assign(new Error('x'), { name })
  it.each([
    ['an error of ours', new Error(DIARY), `Error\n    at a (${APP}:1:2)`, true],
    ['one without a stack, but with a name', named('UnknownError'), undefined, true],
    ['one that says nothing', new Error(DIARY), undefined, false],
    [
      'one of an extension',
      new TypeError('x is not a function'),
      'TypeError\n    at a (chrome-extension://abc/content.js:1:2)',
      false,
    ],
    ['a lost connection', new TypeError('Failed to fetch'), `x\n    at a (${APP}:1:2)`, false],
    ['something that was stopped', named('AbortError'), `x\n    at a (${APP}:1:2)`, false],
    ['a database that closes', named('DatabaseClosedError'), `x\n    at a (${APP}:1:2)`, false],
    ['a text', DIARY, undefined, false],
  ])('%s: %#', (_, error, stack, expected) => {
    expect(counts(error, stack)).toBe(expected)
  })
})

describe('known sentences', () => {
  it.each([
    [`${DIARY}.map is not a function`, 'Something is not a function'],
    [`Unexpected token 'M', "${DIARY}" is not valid JSON`, 'Text that is not JSON'],
    [`JSON Parse error: Unexpected identifier "${DIARY}"`, 'Text that is not JSON'],
    ['Minified React error #310; visit https://react.dev/errors/310', 'React error 310'],
    [`Minified React error #31; ${DIARY}`, 'React error 31'],
    [
      `Failed to execute 'removeChild' on 'Node': ${DIARY}`,
      'Failed to execute removeChild on Node',
    ],
    [`Failed to execute '${DIARY}' on 'Node': x`, ''],
    [`undefined is not an object (evaluating '${DIARY}')`, 'Something is undefined'],
    [`Encountered full disk while opening ${DIARY}`, 'The disk is full'],
    ['duplicate key value violates unique constraint', ''],
    ['Today I read properties of my life', ''],
  ])('%s', (message, words) => {
    expect(knownWords(message)).toBe(words)
    without(knownWords(message))
  })
})

const NOW = Date.UTC(2026, 11, 30, 9)
const DAY = 24 * 60 * 60_000
const crash = (column: number, version = '1.0.0') => ({
  source: 'page' as const,
  version,
  errors: [{ type: 'TypeError', text: '', places: [{ ...PLACE, column }] }],
})
const note = (book: CrashBook, column: number, at = NOW, run = 'first') =>
  noteCrash(book, crash(column), { id: `id${column}`, at, run })

describe('the question', () => {
  it('comes the next time the app opens, not in the same run', () => {
    const book = note(EMPTY_BOOK, 1)
    expect(questionFor(book, 'first', NOW)).toEqual([])
    expect(questionFor(book, 'second', NOW).map(({ id }) => id)).toEqual(['id1'])
  })

  it('is one question for each crash, however often it happens', () => {
    let book = note(EMPTY_BOOK, 1)
    for (let n = 0; n < 50; n++) book = note(book, 1, NOW + n)
    expect(book.waiting).toHaveLength(1)
    book = answerQuestion(book, 'no', NOW)
    expect(book.waiting).toEqual([])
    expect(note(book, 1).waiting).toEqual([])
    // Another version may have it for another reason.
    const next = noteCrash(book, crash(1, '1.0.1'), { id: 'x', at: NOW, run: 'first' })
    expect(next.waiting).toHaveLength(1)
  })

  it('has a day of rest after an answer, also for another crash', () => {
    let book = answerQuestion(note(EMPTY_BOOK, 1), 'no', NOW)
    book = note(book, 2)
    expect(questionFor(book, 'second', NOW + DAY - 1)).toEqual([])
    expect(questionFor(book, 'second', NOW + DAY)).toHaveLength(1)
  })

  it('stands for a day when nobody answers, and then lets go', () => {
    let book = openBook(note(EMPTY_BOOK, 1), NOW + DAY)
    expect(questionFor(book, 'second', NOW + DAY)).toHaveLength(1)
    book = noteAsked(book, ['id1'], NOW + DAY)
    book = noteAsked(note(book, 2, NOW + DAY), ['id1'], NOW + DAY + 5000)
    book = openBook(book, NOW + 2 * DAY - 1)
    expect(questionFor(book, 'third', NOW + 2 * DAY - 1)).toHaveLength(2)
    book = openBook(book, NOW + 2 * DAY)
    // The one that was never asked about is still there.
    expect(book.waiting.map(({ id }) => id)).toEqual(['id2'])
    expect(note(book, 1).waiting).toHaveLength(1)
  })
})

describe('what is kept', () => {
  it('a few, and the first ones, because the rest often follows from them', () => {
    let book = EMPTY_BOOK
    for (let n = 1; n <= 9; n++) book = note(book, n)
    expect(book.waiting.map(({ id }) => id)).toEqual(['id1', 'id2', 'id3'])
    expect(MOST_WAITING).toBe(3)
  })

  it('for five days, also what was agreed to', () => {
    const book = answerQuestion(note(EMPTY_BOOK, 1), 'send', NOW)
    expect(openBook(book, NOW + 5 * DAY - 1).waiting).toHaveLength(1)
    expect(openBook(book, NOW + 5 * DAY).waiting).toEqual([])
    // A clock that was set back must not keep it for years.
    expect(openBook(book, NOW - 2 * DAY).waiting).toEqual([])
  })

  it('a book of another shape counts as empty', () => {
    for (const odd of [null, 7, [], { waiting: 'x' }, { waiting: [{ at: NOW }] }, 'text'])
      expect(openBook(odd, NOW)).toEqual(EMPTY_BOOK)
  })
})

describe('what is sent', () => {
  it('only what was agreed to', () => {
    const book = note(EMPTY_BOOK, 1)
    expect(sendable(book)).toEqual([])
    expect(sendable(answerQuestion(book, 'send', NOW))).toHaveLength(1)
    // The next one is asked for again.
    expect(sendable(note(answerQuestion(book, 'send', NOW), 2))).toHaveLength(1)
  })

  it('everything from now on, with "Always"', () => {
    let book = chooseReports(note(EMPTY_BOOK, 1), 'always')
    book = note(book, 2)
    expect(sendable(book)).toHaveLength(2)
    expect(questionFor(book, 'second', NOW)).toEqual([])
    // Changed back, what already waits with the user's word still goes. New ones are asked for.
    book = note(chooseReports(book, 'ask'), 3)
    expect(sendable(book)).toHaveLength(2)
  })

  it('goes from the list once it has arrived', () => {
    const book = dropCrash(answerQuestion(note(note(EMPTY_BOOK, 1), 2), 'send', NOW), 'id1')
    expect(sendable(book).map(({ id }) => id)).toEqual(['id2'])
  })

  it('nothing with "Never", which also throws away what waits', () => {
    const book = chooseReports(note(EMPTY_BOOK, 1), 'never')
    expect(book.waiting).toEqual([])
    expect(note(book, 2).waiting).toEqual([])
  })
})
