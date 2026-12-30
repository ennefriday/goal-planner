/**
 * What a crash report may hold, and when someone is asked for it. The text of an error can quote anything, a database's
 * most of all, so nothing is taken from it: it is compared with sentences we know, and the known sentence goes into the
 * report. Everything else is dropped. See docs/SECURITY.md, "Crash reports".
 */

/** Where in the code. `name` is a method of Android's part, whose code has names of its own. */
export interface Place {
  file: string
  line: number
  column?: number
  name?: string
}

export interface Fault {
  type: string
  /** A sentence from `KNOWN`, or nothing. */
  text: string
  places: Place[]
}

export interface Crash {
  /** The screens, or one of the two parts around them. */
  source: 'page' | 'android' | 'windows'
  /** Of the app that crashed. By the time of the report it can be a newer one. */
  version: string
  /** The error, then what caused it. */
  errors: Fault[]
}

const NOTHING: Fault = { type: 'Error', text: '', places: [] }
const MOST_CAUSES = 3
const MOST_PLACES = 20

/** Every other name counts as "Error", because anything can be written into it. */
const TYPES = new Set(
  `Error EvalError RangeError ReferenceError SyntaxError TypeError URIError AggregateError InternalError DOMException
  AbortError ConstraintError DataCloneError DataError HierarchyRequestError InvalidAccessError InvalidStateError
  NetworkError NotAllowedError NotFoundError NotReadableError NotSupportedError OperationError QuotaExceededError
  ReadOnlyError SecurityError TimeoutError TransactionInactiveError UnknownError VersionError WrongDocumentError
  BulkError DatabaseClosedError DexieError ForeignAwaitError InvalidArgumentError InvalidTableError
  MissingAPIError ModifyError NoSuchDatabaseError OpenFailedError PrematureCommitError SchemaError SubTransactionError
  UnsupportedError UpgradeError FirebaseError InputError`.split(/\s+/),
)

const CALLS =
  'appendChild|insertBefore|removeChild|replaceChild|setAttribute|setItem|getItem|add|clear|count|delete|get|getAll|index|objectStore|open|openCursor|put|transaction|pushState|replaceState|observe|animate|play|setPointerCapture|structuredClone|fetch'
const OWNERS =
  'Node|Element|Document|Storage|IDBCursor|IDBDatabase|IDBFactory|IDBIndex|IDBObjectStore|IDBTransaction|History|Window|ResizeObserver|HTMLMediaElement'

/**
 * The beginnings and parts by which a sentence is known, and what is said for it. `$1` and `$2` only ever stand for a
 * number of at most three digits, or for a word that is written out in the pattern.
 */
const KNOWN: [RegExp, string][] = [
  [/^Minified React error #(\d{1,3});/, 'React error $1'],
  [/^Maximum update depth exceeded/, 'Maximum update depth exceeded'],
  [/^Maximum call stack size exceeded|^too much recursion/, 'Maximum call stack size exceeded'],
  [/^Cannot (read|set) properties of (undefined|null)\b/, 'Cannot $1 properties of $2'],
  [/^(undefined|null) is not an object\b/, 'Something is $1'],
  [/ is (undefined|null)$/, 'Something is $1'],
  [/ is not a (function|constructor)\b/, 'Something is not a $1'],
  [/ is not iterable\b/, 'Something is not iterable'],
  [/ is not defined$|^Can't find variable: /, 'Something is not defined'],
  [/^Cannot access .+ before initialization$/, 'Something is used before it is there'],
  [/^Cannot convert undefined or null to object$/, 'Cannot convert undefined or null to object'],
  [/^Assignment to constant variable|^Attempted to assign to readonly/, 'Change of a constant'],
  [/^Cannot assign to read only property\b/, 'Change of something that can only be read'],
  [/^Reduce of empty array with no initial value/, 'Reduce of an empty array'],
  [/^Invalid time value|^Invalid Date$/, 'Invalid time value'],
  [/^Invalid array length/, 'Invalid array length'],
  [/^Invalid time zone specified/, 'Invalid time zone'],
  [/^Invalid regular expression/, 'Invalid regular expression'],
  [/^Converting circular structure to JSON/, 'Converting circular structure to JSON'],
  [
    /^JSON Parse error|^JSON\.parse: | is not valid JSON$| in JSON( at |$)/,
    'Text that is not JSON',
  ],
  [/^Unexpected end of JSON input/, 'Text that is not JSON'],
  [
    /^(Failed to fetch|error loading) dynamically imported module|^Importing a module script failed|^Unable to preload CSS/,
    'A part of the app could not be loaded',
  ],
  [/^Failed to fetch$|^Load failed$|^NetworkError when attempting/, 'No connection'],
  [
    new RegExp(`^Failed to execute '(${CALLS})' on '(${OWNERS})': .*\\bquota\\b`),
    'The storage is full',
  ],
  [new RegExp(`^Failed to execute '(${CALLS})' on '(${OWNERS})': `), 'Failed to execute $1 on $2'],
  [
    /^Encountered full disk|\bexceeded the quota\b|^The quota has been exceeded/,
    'The disk is full',
  ],
  [
    /^Internal error opening backing store|^Unable to open database file/,
    'The database could not be opened',
  ],
  [
    /^Connection to Indexed Database server lost|^The database connection is closing/,
    'The connection to the database was lost',
  ],
  [
    /^Internal error\b|^An internal error was encountered in the Indexed Database/,
    'Internal error',
  ],
  [/^The transaction was aborted|^Transaction aborted/, 'The transaction was aborted'],
  [/^The requested version \(\d+\) is less than/, 'The database is newer than the app'],
]

/** The known sentence that a message is, or nothing. */
export function knownWords(message: string): string {
  for (const [pattern, words] of KNOWN) {
    const match = pattern.exec(message)
    if (match) return words.replace(/\$(\d)/g, (_, group) => match[Number(group)] ?? '')
  }
  return ''
}

/**
 * A line of a stack that is about a file of our own: the build puts eight signs of its own behind each name. The names of
 * functions are left out, because a function can be called like something the user wrote.
 */
const PLACE = /\/assets\/([\w.~-]{1,60}-[\w-]{8}\.js):(\d{1,7}):(\d{1,7})\)?$/

export const placesIn = (stack: string): Place[] =>
  stack
    .split('\n')
    .flatMap((line) => {
      const [, file, row, column] = PLACE.exec(line.trimEnd()) ?? []
      return file ? [{ file, line: Number(row), column: Number(column) }] : []
    })
    .slice(0, MOST_PLACES)

/** The message stands in the stack too, and can have lines that look like places. */
function withoutWords(stack: string, message: string): string {
  const fakes = message
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => PLACE.test(line))
  if (fakes.length === 0) return stack
  const isFake = (line: string) => fakes.some((fake) => line.trimEnd().endsWith(fake))
  return stack
    .split('\n')
    .filter((line) => !isFake(line))
    .join('\n')
}

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')

function readOne(error: unknown): Fault {
  try {
    if (!(error instanceof Error || error instanceof DOMException)) return NOTHING
    const [name, message, stack] = [error.name, error.message, error.stack].map(textOf)
    return {
      type: name && TYPES.has(name) ? name : 'Error',
      text: knownWords(message ?? ''),
      places: placesIn(withoutWords(stack ?? '', message ?? '')),
    }
  } catch {
    return NOTHING
  }
}

function causeOf(error: unknown): unknown {
  try {
    return (error as { cause?: unknown } | undefined)?.cause
  } catch {
    return undefined
  }
}

/** The error and what caused it. `screen` is React's list of the parts that were on the screen, for an error without a stack. */
export function readError(error: unknown, screen = ''): Fault[] {
  const errors: Fault[] = []
  for (let next = error; errors.length < MOST_CAUSES; next = causeOf(next)) {
    if (errors.length > 0 && !next) break
    errors.push(readOne(next))
  }
  const [first = NOTHING, ...causes] = errors
  if (first.places.length > 0) return errors
  return [{ ...first, places: placesIn(screen) }, ...causes]
}

/** Ended on purpose, or because the app was closing anyway. Nothing broke. */
const NOTHING_BROKE = new Set(['AbortError', 'TimeoutError', 'DatabaseClosedError'])

/**
 * Whether an error that nobody caught is worth a question: it is from our own code, it is more than a lost connection, and
 * something can be said about it. `errors` is what `readError` made of it.
 */
export function isCrash(error: unknown, errors: Fault[]): boolean {
  const [first] = errors
  if (!first || NOTHING_BROKE.has(first.type) || first.text === 'No connection') return false
  if (errors.some(({ places }) => places.length > 0)) return true
  let stack = ''
  try {
    if (!(error instanceof Error || error instanceof DOMException)) return false
    stack = textOf(error.stack)
  } catch {
    return false
  }
  // It has places, and none of them is ours: something that the browser or an extension put into the page.
  if (/:\d+:\d+\)?\s*$/m.test(stack)) return false
  return first.type !== 'Error' || first.text !== ''
}

/* ---- When to ask ---- */

export type ReportChoice = 'ask' | 'always' | 'never'

export interface CrashNote {
  /** Made up at random. The service keeps a report that arrives twice only once. */
  id: string
  at: number
  /** Which run of the app it was in, so that the question comes in the next one. */
  run: string
  /** When the question about it came up first. */
  asked: number | null
  /** The user wants it sent. */
  agreed: boolean
  crash: Crash
}

/** Everything a device knows about its crashes. It never leaves the device, except for the crashes that are sent. */
export interface CrashBook {
  choice: ReportChoice
  waiting: CrashNote[]
  /** Crashes that nobody has to hear of again, by their mark. */
  known: string[]
  /** When the last question was answered. */
  answered: number | null
}

export const EMPTY_BOOK: CrashBook = {
  choice: 'ask',
  waiting: [],
  known: [],
  answered: null,
}

export const MOST_WAITING = 3
const MOST_KNOWN = 50
const DAY = 24 * 60 * 60_000
const KEPT_FOR = 5 * DAY

/** The same crash in the same version has the same mark. */
function markOf({ source, version, errors: [first] }: Crash): string {
  const { file, line, column } = first?.places[0] ?? {}
  return [source, version, first?.type, first?.text, file, line, column].join(' ')
}

export function noteCrash(
  book: CrashBook,
  crash: Crash,
  { id, at, run }: Pick<CrashNote, 'id' | 'at' | 'run'>,
): CrashBook {
  const mark = markOf(crash)
  const isFull = book.waiting.length >= MOST_WAITING
  if (book.choice === 'never' || isFull || book.known.includes(mark)) return book
  return {
    ...book,
    waiting: [
      ...book.waiting,
      { id, at, run, asked: null, agreed: book.choice === 'always', crash },
    ],
    known: [...book.known, mark].slice(-MOST_KNOWN),
  }
}

const isNote = (note: Partial<CrashNote> | null) =>
  typeof note?.id === 'string' && typeof note.at === 'number' && Array.isArray(note.crash?.errors)

/** What was saved, without what has become too old. */
export function openBook(saved: unknown, now: number): CrashBook {
  const found = saved as Partial<CrashBook> | null
  if (!Array.isArray(found?.waiting) || !Array.isArray(found.known)) return EMPTY_BOOK
  if (!found.waiting.every(isNote)) return EMPTY_BOOK
  const book = { ...EMPTY_BOOK, ...found }
  const waiting = book.waiting.filter(({ at, asked, agreed }) => {
    const age = now - at
    // A question stands for a day. Whoever doesn't answer it has answered it.
    const isOver = !agreed && asked !== null && Math.abs(now - asked) >= DAY
    return age > -DAY && age < KEPT_FOR && !isOver
  })
  return { ...book, waiting }
}

/** The crashes that the question is about, or none while there is nothing to ask. */
export function questionFor(book: CrashBook, run: string, now: number): CrashNote[] {
  const since = now - (book.answered ?? Number.NEGATIVE_INFINITY)
  if (since >= 0 && since < DAY) return []
  return book.waiting.filter((note) => !note.agreed && note.run !== run)
}

/** The question about these is on the screen. */
export function noteAsked(book: CrashBook, ids: string[], now: number): CrashBook {
  const waiting = book.waiting.map((note) =>
    ids.includes(note.id) && note.asked === null ? { ...note, asked: now } : note,
  )
  return { ...book, waiting }
}

/** What the user says to the question. It is about all crashes that wait. */
export function answerQuestion(
  book: CrashBook,
  answer: 'send' | 'always' | 'no',
  now: number,
): CrashBook {
  const waiting = book.waiting.flatMap((note) =>
    note.agreed ? [note] : answer === 'no' ? [] : [{ ...note, agreed: true }],
  )
  const choice = answer === 'always' ? answer : book.choice
  return { ...book, choice, waiting, answered: now }
}

/** The choice in Settings. */
export function chooseReports(book: CrashBook, choice: ReportChoice): CrashBook {
  const waiting =
    choice === 'never'
      ? []
      : choice === 'always'
        ? book.waiting.map((note) => ({ ...note, agreed: true }))
        : book.waiting
  return { ...book, choice, waiting }
}

/** It was sent, or it never can be. */
export const dropCrash = (book: CrashBook, id: string): CrashBook => ({
  ...book,
  waiting: book.waiting.filter((note) => note.id !== id),
})

export const sendable = (book: CrashBook): CrashNote[] => book.waiting.filter((note) => note.agreed)
