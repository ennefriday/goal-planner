import {
  askForReminders,
  openExactAlarmSettings,
  type ReminderAccess,
  reminderAccess,
  remindersSupported,
} from '@goalwren/platform/reminders'
import { BellOff, BellRing, Check, Clock, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { sendTest, type TestReminder, useTestLog } from './test-log'

const MINUTES = [1, 5, 30]
const QUIET = 'h-13 w-full rounded-md bg-surface px-6 font-bold text-ink'
const PRIMARY = 'h-13 w-full rounded-md bg-primary px-6 font-bold text-on-primary'

const time = (at: Date | string) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function statusOf({ at, exact, snoozed, outcome }: TestReminder, now: number) {
  if (outcome?.kind === 'done') return { Icon: Check, text: `Done at ${time(outcome.at)}` }
  if (outcome?.kind === 'opened') return { Icon: BellRing, text: `Opened at ${time(outcome.at)}` }
  if (outcome?.kind === 'snooze-failed')
    return { Icon: TriangleAlert, text: `Couldn’t snooze at ${time(outcome.at)}` }
  if (new Date(at).getTime() <= now)
    return { Icon: Clock, text: `Due ${time(at)}, not marked done` }
  if (snoozed) return { Icon: Clock, text: `Snoozed to ${time(at)}` }
  return { Icon: Clock, text: `Arrives ${exact ? 'at' : 'around'} ${time(at)}` }
}

/** Shown only where the phone itself can deliver reminders. */
export function RemindersSection() {
  return remindersSupported() ? <Reminders /> : null
}

function Reminders() {
  const [access, setAccess] = useState<ReminderAccess>()
  const [problem, setProblem] = useState('')
  const [minutes, setMinutes] = useState(1)
  const [sentId, setSentId] = useState('')
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  const tests = useTestLog((state) => state.tests)

  const run = useCallback(async (step: () => Promise<ReminderAccess>) => {
    try {
      setAccess(await step())
      setProblem('')
    } catch (error) {
      console.error('Reminders', error)
      setProblem('Couldn’t check reminders.')
    }
  }, [])

  // The user may change permissions in phone settings, then come back.
  useEffect(() => {
    const refresh = () => {
      setNow(Date.now())
      if (document.visibilityState === 'visible') run(reminderAccess)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    const timer = setInterval(() => setNow(Date.now()), 10_000)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(timer)
    }
  }, [run])

  async function send() {
    setBusy(true)
    setSentId('')
    const result = await sendTest(minutes, time)
    setBusy(false)
    setNow(Date.now())
    if (result.ok) {
      setProblem('')
      setSentId(useTestLog.getState().tests[0]?.id ?? '')
    } else {
      await run(reminderAccess)
      setProblem('Couldn’t set the reminder.')
    }
  }

  // The confirmation goes once the reminder is due or has been answered.
  const sent = tests.find(
    (test) => test.id === sentId && !test.outcome && !test.snoozed && Date.parse(test.at) > now,
  )
  const on = access?.notifications === 'on'
  const Icon = on ? BellRing : BellOff
  const state = !access
    ? ''
    : access.notifications === 'ask'
      ? 'Notifications are off.'
      : access.notifications === 'off'
        ? 'Blocked. Allow them in phone settings: Apps, Goalwren, Notifications.'
        : access.exact
          ? 'On, at the exact time.'
          : 'On, but may arrive a few minutes late.'

  return (
    <section aria-labelledby="reminders-title" className="flex max-w-md flex-col gap-3 pt-10">
      <h2 id="reminders-title" className="font-bold text-title">
        Reminders
      </h2>

      {!access && !problem && (
        <div className="h-14 rounded-lg bg-surface">
          <span className="sr-only">Checking reminders</span>
        </div>
      )}
      {access && (
        <p
          role="status"
          className="flex items-center gap-3 rounded-lg bg-surface p-4 font-semibold"
        >
          <Icon aria-hidden size={22} className="shrink-0" />
          {state}
        </p>
      )}
      {problem && (
        <p role="alert" className="flex items-center gap-3 rounded-lg bg-surface p-4 font-semibold">
          <TriangleAlert aria-hidden size={22} className="shrink-0" />
          {problem}
        </p>
      )}
      {problem && !access && (
        <button type="button" className={QUIET} onClick={() => run(reminderAccess)}>
          Try again
        </button>
      )}

      {access?.notifications === 'ask' && (
        <button type="button" className={PRIMARY} onClick={() => run(askForReminders)}>
          Allow notifications
        </button>
      )}
      {on && !access.exact && (
        <button type="button" className={QUIET} onClick={() => run(openExactAlarmSettings)}>
          Allow exact time
        </button>
      )}

      {on && (
        <>
          <fieldset>
            <legend className="pb-2 font-semibold text-label text-muted">Test in</legend>
            <div className="flex gap-1 rounded-md bg-surface p-1">
              {MINUTES.map((option) => (
                <label
                  key={option}
                  className="flex h-11 flex-1 cursor-pointer items-center justify-center rounded-sm font-semibold has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-ink has-focus-visible:outline-offset-2"
                >
                  <input
                    type="radio"
                    name="test-minutes"
                    checked={minutes === option}
                    onChange={() => setMinutes(option)}
                    className="sr-only"
                  />
                  {option} min
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            className={`${PRIMARY} disabled:opacity-60`}
            disabled={busy}
            onClick={send}
          >
            Send a test reminder
          </button>
          <p aria-live="polite" className="font-semibold empty:hidden">
            {sent &&
              `Arrives ${sent.exact ? 'at' : 'around'} ${time(sent.at)}. Close the app to test it.`}
          </p>
        </>
      )}

      {tests.length > 0 && (
        <ul aria-label="Test reminders" className="rounded-lg bg-surface">
          {tests.map((test) => {
            const { Icon: Mark, text } = statusOf(test, now)
            return (
              <li
                key={test.id}
                className="flex min-h-14 items-center gap-3 border-line border-b px-4 font-semibold last:border-b-0"
              >
                <Mark aria-hidden size={20} className="shrink-0" />
                {text}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
