import { isPushOnly } from '@goalwren/platform/push'
import { Button, Disclosure, SegmentedControl } from '@goalwren/ui/components'
import { BellRing, Check, CircleAlert, Clock, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePushToken } from '../push/saving'
import { sendServerTest, sendTest, type TestReminder, useTestLog } from './test-log'

const MINUTES = [
  { value: '1', label: 'In 1 min' },
  { value: '5', label: 'In 5 min' },
  { value: '30', label: 'In 30 min' },
] as const
type Minutes = (typeof MINUTES)[number]['value']

const time = (at: Date | string) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

function statusOf({ at, exact, snoozed, outcome }: TestReminder, now: number) {
  if (outcome?.kind === 'done') return { Icon: Check, text: `Done at ${time(outcome.at)}` }
  if (outcome?.kind === 'opened') return { Icon: BellRing, text: `Opened at ${time(outcome.at)}` }
  if (outcome?.kind === 'snooze-failed')
    return { Icon: TriangleAlert, text: `Couldn’t snooze at ${time(outcome.at)}` }
  if (new Date(at).getTime() <= now)
    // An iPhone's notifications have no Done.
    return { Icon: Clock, text: `Due ${time(at)}${isPushOnly() ? '' : ', not marked done'}` }
  if (snoozed) return { Icon: Clock, text: `Snoozed to ${time(at)}` }
  return { Icon: Clock, text: `Arrives ${exact ? 'at' : 'around'} ${time(at)}` }
}

/** Sends a reminder soon, so the user can see that this phone delivers them. */
export function TestReminders({ onFailed }: { onFailed: () => void }) {
  const [open, setOpen] = useState(false)
  const [minutes, setMinutes] = useState<Minutes>('1')
  const [sentId, setSentId] = useState<number>()
  const [busy, setBusy] = useState<'phone' | 'server'>()
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(Date.now)
  const tests = useTestLog((state) => state.tests)
  const hasAddress = usePushToken((state) => state.token !== undefined)

  useEffect(() => {
    const look = () => setNow(Date.now())
    const timer = setInterval(look, 10_000)
    document.addEventListener('visibilitychange', look)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [])

  async function send(by: 'phone' | 'server') {
    setBusy(by)
    setSentId(undefined)
    const result = await (by === 'phone' ? sendTest(Number(minutes), time) : sendServerTest(time))
    setBusy(undefined)
    setNow(Date.now())
    setFailed(!result.ok)
    if (result.ok) setSentId(useTestLog.getState().tests[0]?.id)
    else onFailed()
  }

  // The confirmation goes once the reminder is due or has been answered.
  const sent = tests.find(
    (test) => test.id === sentId && !test.outcome && !test.snoozed && Date.parse(test.at) > now,
  )
  return (
    <Disclosure label="Send a test" value="" open={open} onToggle={() => setOpen(!open)}>
      <div className="flex flex-col gap-3">
        {isPushOnly() ? (
          <Button variant="quiet" wide loading={busy === 'server'} onClick={() => send('server')}>
            Send a test reminder
          </Button>
        ) : (
          <>
            <SegmentedControl
              label="When"
              hideLabel
              options={MINUTES}
              value={minutes}
              onChange={setMinutes}
            />
            <Button variant="quiet" wide loading={busy === 'phone'} onClick={() => send('phone')}>
              Send a test reminder
            </Button>
            {hasAddress && (
              <Button
                variant="quiet"
                wide
                loading={busy === 'server'}
                onClick={() => send('server')}
              >
                Test over the internet
              </Button>
            )}
          </>
        )}
        {failed && (
          <p role="alert" className="flex gap-2 font-semibold">
            <CircleAlert aria-hidden className="size-6 shrink-0" />
            {isPushOnly() && !hasAddress
              ? 'Couldn’t send the test. Check the connection, then try again.'
              : 'Couldn’t send the test. Try again.'}
          </p>
        )}
        <p aria-live="polite" className="font-semibold empty:hidden">
          {sent &&
            `Arrives ${sent.exact ? 'at' : 'around'} ${time(sent.at)}. Close the app to test it.`}
        </p>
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
      </div>
    </Disclosure>
  )
}
