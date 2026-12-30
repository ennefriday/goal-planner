/** One turn, every minute: take what is due, send it, say what came of it. */
import { type Job, type JobResult, reportPushes, takePushes } from './database'
import type { Env } from './env'
import { type Outcome, send } from './firebase'
import { accessToken, forgetAccessToken, readServiceAccount, type ServiceAccount } from './google'
import { logInfo, logProblem, Stop } from './log'
import { clearMessage, type Message, showMessage } from './message'

/** A round must be over well before its lease ends, after two minutes. */
const MOST_IN_A_ROUND = 50
/** Cloudflare waits for the answers to six requests at a time. */
const AT_ONCE = 6
/** After this no new round starts. The next minute goes on. */
const LONGEST = 40_000
/** So many accounts in a row that Firebase refuses, and it is our key, not something odd about one of them. */
const ENOUGH_REFUSED = 5

export async function run(env: Env): Promise<void> {
  const counts = new Map<string, number>()
  try {
    await sendWhatIsDue(env, counts)
    logInfo('Done.', Object.fromEntries(counts))
  } catch (error) {
    const { message, code } =
      error instanceof Stop ? error : { message: 'Something unexpected went wrong.', code: 'BUG' }
    logProblem(message, { code, ...Object.fromEntries(counts) })
  }
}

async function sendWhatIsDue(env: Env, counts: Map<string, number>) {
  for (const name of ['PUSH_SECRET', 'FCM_SERVICE_ACCOUNT'] as const) {
    if (!env[name]?.trim()) throw new Stop(`${name} is not set yet.`, 'NOT_SET_UP')
  }
  const account = readServiceAccount(env.FCM_SERVICE_ACCOUNT ?? '')
  const started = Date.now()
  let left = Number(env.SENDS_PER_RUN) || 0
  while (left > 0 && Date.now() - started < LONGEST) {
    const asked = Math.min(left, MOST_IN_A_ROUND)
    const jobs = await takePushes(env, asked)
    if (jobs.length === 0) return
    const pushes = jobs.flatMap(pushesOf)
    const refused = await sendAll(account, pushes, counts)
    const results = jobs.map((job) => resultOf(job, pushes))
    // Without the report, everything would be sent again.
    await reportPushes(env, results).catch(() => reportPushes(env, results))
    if (refused) throw new Stop('Firebase does not accept FCM_SERVICE_ACCOUNT.', refused)
    if (pushes.length < asked) return
    left -= pushes.length
  }
}

interface Push {
  job: Job
  /** The number of the notification. Null: takes reminders away. */
  id: number | null
  message: Message
  outcome?: Outcome
}

function pushesOf(job: Job): Push[] {
  const pushes: Push[] = job.show.map((item) => ({
    job,
    id: item.id,
    message: showMessage(job, item),
  }))
  if (job.clear.length > 0) pushes.push({ job, id: null, message: clearMessage(job, job.clear) })
  return pushes
}

/** Marks each with its outcome. Those without one were not sent. Returns the code if Firebase refuses our key. */
async function sendAll(account: ServiceAccount, pushes: Push[], counts: Map<string, number>) {
  const token = await accessToken(account)
  /** Nothing more for these devices in this turn. */
  const done = new Set<Job>()
  /** The accounts that were refused since something last got through. */
  const inARow = new Set<string>()
  let lastRefusal: string | undefined
  let refused: string | undefined
  let next = 0
  const sender = async () => {
    while (!refused) {
      const push = pushes[next++]
      if (!push) return
      if (done.has(push.job)) continue
      const { outcome, code } = await send(account.project_id, token, push.message)
      push.outcome = outcome
      count(counts, outcome)
      if (code) count(counts, code)
      if (outcome === 'gone' || outcome === 'refused') done.add(push.job)
      if (outcome === 'sent') inARow.clear()
      if (outcome === 'refused') {
        lastRefusal = code
        if (inARow.add(push.job.user).size >= ENOUGH_REFUSED) refused = code
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, sender))
  // With only a few to send, there may never be enough in a row.
  if (!pushes.some(({ outcome }) => outcome === 'sent')) refused ??= lastRefusal
  if (refused) forgetAccessToken()
  return refused
}

function resultOf(job: Job, all: Push[]): JobResult {
  const pushes = all.filter((push) => push.job === job)
  const isOver = ({ outcome }: Push) => outcome === 'sent' || outcome === 'hopeless'
  const isShown = (id: number) => pushes.some((push) => push.id === id && isOver(push))
  return {
    lease: job.lease,
    shown: job.show.filter(({ id }) => isShown(id)).map(({ id, at }) => ({ id, at })),
    cleared: pushes.some((push) => push.id === null && isOver(push)) ? job.clear : [],
    gone: pushes.some(({ outcome }) => outcome === 'gone'),
    retry: !pushes.every(isOver),
  }
}

const count = (counts: Map<string, number>, name: string) =>
  counts.set(name, (counts.get(name) ?? 0) + 1)
