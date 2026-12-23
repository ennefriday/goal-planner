import { type AuthProblem, sendCode } from '@goalwren/platform/auth'
import { Button, toast } from '@goalwren/ui/components'
import { useEffect, useState } from 'react'
import { Problem } from './frame'
import { wordsFor } from './words'

/** The server sends one email a minute to an address. */
const WAIT = 60

type SendAgainProps = {
  reason: 'new' | 'reset'
  email: string
  sentAt: number
  onSent: () => void
}

export function SendAgain({ reason, email, sentAt, onSent }: SendAgainProps) {
  const [now, setNow] = useState(Date.now)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AuthProblem | null>(null)
  const left = Math.min(WAIT, Math.ceil(WAIT - (now - sentAt) / 1000))
  const waiting = left > 0

  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [waiting])

  const send = async () => {
    setBusy(true)
    const wrong = await sendCode(reason, email)
    setBusy(false)
    setProblem(wrong)
    if (wrong) return
    setNow(Date.now())
    onSent()
    toast('Asked for a new code. Only the newest one works.')
  }
  const { form, email: address } = wordsFor(problem)
  return (
    <>
      <Button variant="quiet" wide loading={busy} disabled={waiting} onClick={send}>
        {waiting ? `Send again in ${left} s` : 'Send again'}
      </Button>
      {problem && <Problem>{form ?? address}</Problem>}
    </>
  )
}
