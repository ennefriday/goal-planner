/**
 * GitHub switches the timed jobs of a public repo off after 60 days in which nothing happened there, and tells nobody.
 * So this job fails from day 50 on, and GitHub sends the owner an email about it each day.
 */
import { execFileSync } from 'node:child_process'

const SWITCHED_OFF_AFTER = 60
const WARN_AFTER = 50

/** What to tell the owner, or null while there is time enough. */
export function warning(lastChange: Date, now: Date): string | null {
  const days = Math.floor((now.getTime() - lastChange.getTime()) / 86_400_000)
  if (days < WARN_AFTER) return null
  const left = Math.max(0, SWITCHED_OFF_AFTER - days)
  return `Nothing changed in this repo for ${days} days. In ${left} days GitHub switches the nightly backup off. Any change on main prevents it: docs/setup/backups.md, "The backup is about to be switched off".`
}

if (import.meta.main) {
  const seconds = execFileSync('git', ['log', '-1', '--format=%ct'], { encoding: 'utf8' })
  const words = warning(new Date(Number(seconds) * 1000), new Date())
  if (words) {
    console.log(`::error title=The backup is about to be switched off::${words}`)
    process.exitCode = 1
  } else console.log('The nightly backup stays switched on.')
}
