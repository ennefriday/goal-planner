/** From wrangler.jsonc, and the two secrets that the owner sets in Cloudflare. */
export interface Env {
  SUPABASE_URL: string
  SUPABASE_KEY: string
  SENDS_PER_RUN: string
  PUSH_SECRET?: string
  FCM_SERVICE_ACCOUNT?: string
}
