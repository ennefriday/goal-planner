/**
 * Crashes, from the moment they happen until a report is sent or thrown away. Everything stays on this device until the
 * user says so. What a report may hold and when someone is asked is decided in packages/domain/src/crash.ts.
 */
import {
  answerQuestion,
  type CrashBook,
  type CrashNote,
  chooseReports,
  dropCrash,
  isCrash,
  noteAsked,
  noteCrash,
  openBook,
  questionFor,
  type ReportChoice,
  readError,
  sendable,
} from '@goalwren/domain'
import { reportsCrashes } from '@goalwren/platform/config'
import { platform } from '@goalwren/platform/device'
import { create } from 'zustand'
import { remember, remembered } from '../remember'
import { readNote, saveNote } from '../reminders/phone-store'

export { reportsCrashes }

const KEY = 'goalwren.crashes'
/** The version that ran last. What the phone tells about an earlier end was in that one. */
const VERSION_KEY = 'goalwren.crashes.version'

/** The app opens first. */
const AFTER_START = 3000

/** What talks to the phone and to the service. Only fetched for that, so that every start stays as short as it was. */
const service = () => import('@goalwren/platform/crash-reports')

const randomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

const RUN = randomId()

const useBook = create<{ book: CrashBook; question: CrashNote[] }>(() => ({
  book: openBook(null, 0),
  question: [],
}))

/** Reads it again each time, because another tab may have written meanwhile. */
function change(update: (book: CrashBook) => CrashBook): CrashBook {
  const book = update(openBook(readNote<unknown>(KEY, useBook.getState().book), Date.now()))
  saveNote(KEY, book)
  useBook.setState({ book })
  return book
}

function lookForQuestion() {
  const { book } = useBook.getState()
  useBook.setState({ question: questionFor(book, RUN, Date.now()) })
}

/** Something broke that nobody caught, or an error took the place of a screen. `screen` is React's list of its parts. */
export function noteError(error: unknown, screen?: string) {
  if (!reportsCrashes) return
  const errors = readError(error, screen)
  if (!isCrash(error, errors)) return
  const crash = { source: 'page' as const, version: __APP_VERSION__, errors }
  change((book) => noteCrash(book, crash, { id: randomId(), at: Date.now(), run: RUN }))
}

async function lookAtNative(version: string) {
  // A browser has no such part.
  if (platform() === 'web') return
  const { forgetNativeCrashes, takeNativeCrashes } = await service()
  if (useBook.getState().book.choice === 'never') return forgetNativeCrashes()
  const crashes = await takeNativeCrashes()
  if (crashes.length === 0) return
  change((book) =>
    crashes.reduce(
      (all, crash) =>
        noteCrash(all, { ...crash, version }, { id: randomId(), at: Date.now(), run: 'before' }),
      book,
    ),
  )
  lookForQuestion()
}

/** Run once as the app starts. */
export function startCrashReports() {
  if (!reportsCrashes) return
  change((book) => book)
  lookForQuestion()
  const version = remembered(VERSION_KEY) ?? __APP_VERSION__
  remember(VERSION_KEY, __APP_VERSION__)
  const send = () => void sendReports()
  setTimeout(() => {
    lookAtNative(version)
      .catch((error) => console.warn('Crashes', error))
      .finally(send)
  }, AFTER_START)
  addEventListener('online', send)
}

/** The crashes that Today may ask about now. They stay the same until there is an answer. */
export const useQuestion = () => useBook((state) => state.question)
export const useReportChoice = () => useBook((state) => state.book.choice)

/** The question is on the screen. */
export const wasAsked = (ids: string[]) => change((book) => noteAsked(book, ids, Date.now()))

export function answer(what: 'send' | 'always' | 'no') {
  change((book) => answerQuestion(book, what, Date.now()))
  useBook.setState({ question: [] })
}

export function choose(choice: ReportChoice) {
  change((book) => chooseReports(book, choice))
  if (choice !== 'ask') useBook.setState({ question: [] })
  if (choice === 'always') void sendReports()
  if (choice === 'never' && platform() !== 'web') {
    service()
      .then(({ forgetNativeCrashes }) => forgetNativeCrashes())
      .catch((error) => console.warn('Crashes', error))
  }
}

/** What would be sent about a crash, and the same word for word. */
export async function reportOf({ id, crash }: CrashNote) {
  const { letterFor, thisDevice } = await service()
  const report = { id, crash, device: await thisDevice() }
  return { report, letter: letterFor(report) }
}

let sending: Promise<boolean> | undefined

/** Sends what the user agreed to. False while something of it still waits, such as without a connection. */
export function sendReports(): Promise<boolean> {
  sending ??= sendAll().finally(() => {
    sending = undefined
  })
  return sending
}

async function sendAll(): Promise<boolean> {
  for (;;) {
    const [note] = sendable(change((book) => book))
    if (!note) return true
    if (!navigator.onLine) return false
    const [{ sendLetter }, { letter }] = await Promise.all([service(), reportOf(note)])
    if ((await sendLetter(letter)) === 'later') return false
    change((book) => dropCrash(book, note.id))
  }
}
