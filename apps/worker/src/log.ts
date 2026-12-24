/**
 * The only way anything gets into the logs: a fixed sentence, counts and error codes. Never a title, a token, a user
 * or the text of an error, which can repeat any of them.
 */
type Details = Record<string, number | string>

export const logInfo = (message: string, details: Details = {}) =>
  console.log(JSON.stringify({ message, ...details }))

export const logProblem = (message: string, details: Details = {}) =>
  console.error(JSON.stringify({ message, ...details }))

/** Ends the run. Its message is a sentence of ours, safe to log. */
export class Stop extends Error {
  readonly code: string
  constructor(message: string, code: string) {
    super(message)
    this.code = code
  }
}

/** An error code from outside, only if it looks like one. */
export const codeOf = (value: unknown, otherwise: string): string =>
  typeof value === 'string' && /^\w{1,60}$/.test(value) ? value : otherwise

/** Nothing outside may hold up a run for longer. */
export const patience = () => AbortSignal.timeout(10_000)
