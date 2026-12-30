/** What GitHub says about this repo. A public one answers without rights, and the token only lifts the limit. */
const { GITHUB_API_URL = 'https://api.github.com', GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env

/** Null when there is no such thing. Anything else that isn't an answer fails, so nobody takes it for "nothing there". */
export async function ask(path: string, accept = 'application/vnd.github+json') {
  const url = path.includes('://') ? path : `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}`
  const answer = await fetch(url, {
    headers: { accept, ...(GITHUB_TOKEN && { authorization: `Bearer ${GITHUB_TOKEN}` }) },
  })
  if (answer.status === 404) return null
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status} for ${path}`)
  return answer
}

export interface Published {
  version: string
  assets: { name: string; url: string }[]
}

/** The newest release that is out, or null before the first one. */
export async function newestRelease(): Promise<Published | null> {
  const answer = await ask('releases/latest')
  if (!answer) return null
  const { tag_name, assets } = await answer.json()
  return { version: String(tag_name).replace(/^v/, ''), assets }
}
