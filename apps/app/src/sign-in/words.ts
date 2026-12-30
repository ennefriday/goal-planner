import type { AuthProblem } from '@goalwren/platform/auth'
import { MIN_PASSWORD } from '@goalwren/platform/auth'

export const OFFLINE = 'No connection. Check your internet, then try again.'

const WORDS: Record<AuthProblem, string> = {
  offline: OFFLINE,
  too_many: 'Too many tries. Wait a few minutes, then try again.',
  wrong_password: 'That email and password don’t match.',
  not_confirmed: 'This address isn’t confirmed yet. We sent a new code.',
  bad_email: 'Check the email address.',
  weak_password: `Use at least ${MIN_PASSWORD} characters.`,
  long_password: 'This password is too long. Use fewer than 72 characters.',
  leaked_password: 'This password is on a list of leaked passwords. Choose another.',
  wrong_code: 'That code is wrong or too old. Check it, or send a new one.',
  email_failed: 'We couldn’t send an email to this address.',
  unavailable: 'This account can’t be used right now.',
  google_failed: 'Google sign-in didn’t finish. Try again.',
  other_account: 'That’s a different account. Sign out here first to switch.',
  prove_again: 'That took a while. Confirm once more that it’s you.',
  unknown: 'Something went wrong on our side. Try again in a minute.',
}

const FIELD: Partial<Record<AuthProblem, 'email' | 'password' | 'code'>> = {
  bad_email: 'email',
  email_failed: 'email',
  wrong_password: 'password',
  weak_password: 'password',
  long_password: 'password',
  leaked_password: 'password',
  wrong_code: 'code',
}

/** The message for a problem, under the field it is about, or under `form` when it is about none. */
export function wordsFor(problem: AuthProblem | null): {
  email?: string
  password?: string
  code?: string
  form?: string
} {
  return problem ? { [FIELD[problem] ?? 'form']: WORDS[problem] } : {}
}
