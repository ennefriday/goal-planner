/** Everything that can go wrong while signing in, as the screens need to know it. The words are theirs. */
export type AuthProblem =
  | 'offline'
  | 'too_many'
  /** The email or the password. Which of the two is never said. */
  | 'wrong_password'
  /** The password was right, but the email address is not confirmed. A new code has been sent. */
  | 'not_confirmed'
  | 'bad_email'
  | 'weak_password'
  | 'long_password'
  | 'leaked_password'
  | 'wrong_code'
  | 'email_failed'
  | 'unavailable'
  | 'google_failed'
  /** Signed in as someone else while this device still holds the first account's things. */
  | 'other_account'
  /** Too long ago since the user proved who they are. */
  | 'prove_again'
  | 'unknown'

export const MIN_PASSWORD = 8
/** The server hashes no more than this many bytes. */
const MAX_PASSWORD_BYTES = 72

const BY_CODE: Record<string, AuthProblem> = {
  invalid_credentials: 'wrong_password',
  email_not_confirmed: 'not_confirmed',
  email_address_invalid: 'bad_email',
  validation_failed: 'bad_email',
  weak_password: 'weak_password',
  otp_expired: 'wrong_code',
  over_request_rate_limit: 'too_many',
  over_email_send_rate_limit: 'too_many',
  email_address_not_authorized: 'email_failed',
  signup_disabled: 'unavailable',
  email_provider_disabled: 'unavailable',
  otp_disabled: 'unavailable',
  provider_disabled: 'unavailable',
  user_banned: 'unavailable',
}

/** Only codes and statuses count. The server may change its messages at any time. */
export function problemOf(error: unknown): AuthProblem {
  const { name, code, status, reasons } = (error ?? {}) as {
    name?: string
    code?: string
    status?: number
    reasons?: string[]
  }
  if (name === 'AuthRetryableFetchError') return status ? 'unknown' : 'offline'
  if (code === 'weak_password' && reasons?.includes('pwned')) return 'leaked_password'
  if (code && BY_CODE[code]) return BY_CODE[code]
  return status === 429 ? 'too_many' : 'unknown'
}

/** What is wrong with a new password, before it is sent. */
export function passwordProblem(password: string): AuthProblem | null {
  if (password.length < MIN_PASSWORD) return 'weak_password'
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return 'long_password'
  return null
}
