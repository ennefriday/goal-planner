/** Running other programs. What they say never gets into the log: the log is public, and it could quote a user. */
import { spawn } from 'node:child_process'

/** Something went wrong, in words that are safe to show to everyone. */
export class Problem extends Error {
  override name = 'Problem'
}

const TEN_MINUTES = 600_000

/** They get these and what is handed over, so that no program sees a key it has no use for. */
export function environment(more: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  const { PATH, HOME, TMPDIR } = process.env
  return { PATH, HOME, TMPDIR, LC_ALL: 'C', ...more }
}

export interface Ran {
  ok: boolean
  /** What it printed, with one trailing line break less. */
  out: string
  /** Never print this. Look for something known in it. */
  complaint: string
}

export function run(
  command: string,
  args: readonly string[],
  { env, cwd }: { env?: NodeJS.ProcessEnv; cwd?: string } = {},
): Promise<Ran> {
  return new Promise((done) => {
    const child = spawn(command, args, {
      env: environment(env),
      cwd,
      timeout: TEN_MINUTES,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    let complaint = ''
    child.stdout.on('data', (part) => {
      out += part
    })
    child.stderr.on('data', (part) => {
      complaint += part
    })
    child.on('error', ({ message }) => done({ ok: false, out, complaint: message }))
    child.on('close', (code) => done({ ok: code === 0, out: out.replace(/\n$/, ''), complaint }))
  })
}

/** The same, for a program that has to work. */
export async function must(
  failure: string,
  command: string,
  args: readonly string[],
  options?: Parameters<typeof run>[2],
): Promise<string> {
  const { ok, out } = await run(command, args, options)
  if (!ok) throw new Problem(failure)
  return out
}
