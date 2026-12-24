/** Turns the Firebase service account into a short-lived access token. */
import { codeOf, patience, Stop } from './log'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const HOUR = 3600
/** A new one is fetched this many seconds before the old one ends. */
const EARLY = 300

export interface ServiceAccount {
  project_id: string
  client_email: string
  private_key: string
}

/** The whole JSON file, as it was pasted. */
export function readServiceAccount(text: string): ServiceAccount {
  try {
    const { type, project_id, client_email, private_key } = JSON.parse(text)
    const all = [project_id, client_email, private_key]
    if (type === 'service_account' && all.every((each) => typeof each === 'string' && each)) {
      return { project_id, client_email, private_key }
    }
  } catch {
    // Said below, without the text.
  }
  throw new Stop('FCM_SERVICE_ACCOUNT is not the JSON file from Firebase.', 'BAD_JSON')
}

/** Lives as long as Cloudflare keeps this copy of the Worker, which is often many minutes. */
let known: { privateKey: string; token: string; until: number } | null = null

export const forgetAccessToken = () => {
  known = null
}

export async function accessToken(account: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  if (known?.privateKey === account.private_key && known.until > now) return known.token

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: await signedRequest(account, now),
    }).toString(),
    signal: patience(),
  }).catch((error) => {
    throw error instanceof Stop ? error : new Stop('Google could not be reached.', 'NETWORK')
  })
  const answer = await response
    .json<{ access_token?: unknown; expires_in?: unknown; error?: unknown }>()
    .catch(() => null)
  if (!response.ok || typeof answer?.access_token !== 'string') {
    const code = codeOf(answer?.error, `HTTP_${response.status}`)
    if (response.status >= 500 || response.status === 429) {
      throw new Stop('Google answered with an error.', code)
    }
    throw new Stop('Google does not accept FCM_SERVICE_ACCOUNT.', code)
  }
  const lasts = typeof answer.expires_in === 'number' ? answer.expires_in : HOUR
  known = {
    privateKey: account.private_key,
    token: answer.access_token,
    until: now + lasts - EARLY,
  }
  return known.token
}

async function signedRequest({ client_email, private_key }: ServiceAccount, now: number) {
  const claims = { iss: client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + HOUR }
  const text = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(claims)}`
  try {
    const key = await crypto.subtle.importKey(
      'pkcs8',
      fromBase64(private_key.replace(/-----[A-Z ]+-----|\s/g, '')),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const signature = await crypto.subtle.sign(key.algorithm.name, key, bytesOf(text))
    return `${text}.${toBase64Url(new Uint8Array(signature))}`
  } catch {
    throw new Stop('The key in FCM_SERVICE_ACCOUNT is damaged.', 'BAD_KEY')
  }
}

const bytesOf = (text: string) => new TextEncoder().encode(text)
const encode = (value: object) => toBase64Url(bytesOf(JSON.stringify(value)))
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
