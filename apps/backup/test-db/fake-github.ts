/** Loaded before the job starts. Answers like github.com would to a stranger who asks for the backup repo. */
globalThis.fetch = async (address) => {
  if (!String(address).startsWith('https://github.com/')) throw new Error('Not GitHub')
  return new Response(null, { status: Number(process.env.GITHUB_SAYS) })
}
