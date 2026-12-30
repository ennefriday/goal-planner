/** Sends one message through Firebase, and says what became of it. */
import { codeOf, patience } from './log'
import type { Message } from './message'

/**
 * `gone`: nobody can be reached with this token any more. `hopeless`: this message will never work. `later`: try it
 * again. `refused`: our key was not accepted. About a single device it says nothing certain, so `run` looks at several.
 */
export type Outcome = 'sent' | 'gone' | 'hopeless' | 'later' | 'refused'

interface FirebaseError {
  message?: unknown
  status?: unknown
  details?: { '@type'?: string; errorCode?: unknown; fieldViolations?: { field?: unknown }[] }[]
}

export async function send(
  project: string,
  accessToken: string,
  message: Message,
): Promise<{ outcome: Outcome; code?: string }> {
  let response: Response
  try {
    response = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
      method: 'POST',
      headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ message }),
      signal: patience(),
    })
  } catch {
    return { outcome: 'later', code: 'NETWORK' }
  }
  if (response.ok) {
    await response.body?.cancel()
    return { outcome: 'sent' }
  }
  const answer = await response.json<{ error?: FirebaseError }>().catch(() => null)
  return outcomeOf(response.status, answer?.error ?? {})
}

function outcomeOf(status: number, error: FirebaseError): { outcome: Outcome; code: string } {
  const details = Array.isArray(error.details) ? error.details : []
  const own = details.find((detail) => detail['@type']?.endsWith('FcmError'))?.errorCode
  const code = codeOf(own ?? error.status, `HTTP_${status}`)
  if (code === 'UNREGISTERED') return { outcome: 'gone', code }
  // The key belongs to another Firebase project than the app. The phone's token is fine.
  if (code === 'SENDER_ID_MISMATCH') return { outcome: 'later', code }
  // Only browsers are affected: their push service doesn't take the project's web key. Android goes on.
  if (code === 'THIRD_PARTY_AUTH_ERROR') return { outcome: 'later', code }
  if (status === 400) {
    const isToken =
      details.some(({ fieldViolations }) =>
        fieldViolations?.some(({ field }) => field === 'message.token' || field === 'message.fid'),
      ) || /registration token|installation id/i.test(String(error.message))
    return { outcome: isToken ? 'gone' : 'hopeless', code: isToken ? 'INVALID_TOKEN' : code }
  }
  if (status === 401 || status === 403) return { outcome: 'refused', code }
  return { outcome: 'later', code }
}
