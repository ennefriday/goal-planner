import { type AuthProblem, deleteAccount, proveIdentity, sendCode } from '@goalwren/platform/auth'
import { Button, PasswordField, Sheet } from '@goalwren/ui/components'
import { useEffect, useRef, useState } from 'react'
import { useSession } from '../session/context'
import { CodeField } from '../sign-in/code-field'
import { Problem, TextButton } from '../sign-in/frame'
import { SendAgain } from '../sign-in/send-again'
import { useAttempt } from '../sign-in/use-attempt'
import { wordsFor } from '../sign-in/words'

const MINUTE = 60_000

/** Removes the account on the server, then everything on this device. */
export function DeleteAccount() {
  const [shown, setShown] = useState({ open: false, key: 0 })
  /** Kept when the sheet closes: the code in the inbox still works, and the next one can't be sent at once. */
  const [sentAt, setSentAt] = useState<number>()
  /** Which opening of the sheet is on screen. */
  const current = useRef<number | null>(null)
  const open = () => {
    current.current = shown.key + 1
    setShown({ open: true, key: shown.key + 1 })
  }
  const close = () => {
    current.current = null
    setShown((now) => ({ ...now, open: false }))
  }
  return (
    <div className="pt-2">
      <TextButton onClick={open}>Delete account</TextButton>
      <Sheet open={shown.open} onClose={close} title="Delete your account?">
        <Confirm
          key={shown.key}
          sentAt={sentAt}
          onSent={() => setSentAt(Date.now())}
          isOpen={() => current.current === shown.key}
        />
      </Sheet>
    </div>
  )
}

type ConfirmProps = { sentAt?: number; onSent: () => void; isOpen: () => boolean }

function Confirm({ sentAt, onSent, isOpen }: ConfirmProps) {
  const { account, signOut } = useSession()
  const { email } = account
  const [how, setHow] = useState<'password' | 'code'>('password')
  /** The password or code was right, so only the deleting is left to try again. A code works just once. */
  const [proven, setProven] = useState(false)
  const { form, busy, problem, attempt } = useAttempt()
  const mail = useAttempt()

  // What had the focus is gone.
  const step = proven ? 'proven' : how
  const lastStep = useRef(step)
  useEffect(() => {
    if (step === lastStep.current) return
    lastStep.current = step
    form.current?.querySelector<HTMLElement>('input:not([hidden]), button')?.focus()
  }, [step, form])

  const prove = async (typed: string): Promise<AuthProblem | null> => {
    if (proven) return null
    if (!typed) return how === 'code' ? 'wrong_code' : 'wrong_password'
    return proveIdentity(email, how === 'code' ? { code: typed } : { password: typed })
  }
  const remove = async (typed: string) => {
    let isOver = false
    const isGone = await attempt(async () => {
      const wrong = await prove(typed)
      if (wrong) return wrong
      // Closing the sheet meanwhile means no.
      isOver = !isOpen()
      if (isOver) return null
      const failed = await deleteAccount()
      setProven(failed !== null && failed !== 'prove_again')
      if (failed === 'prove_again') setHow('password')
      return failed
    })
    if (isGone && !isOver) await signOut({ discard: true })
  }
  const askForCode = async () => {
    const isWaiting = sentAt !== undefined && Date.now() - sentAt < MINUTE
    if (!isWaiting) {
      if (!(await mail.attempt(() => sendCode('reset', email)))) return
      onSent()
    }
    setHow('code')
  }

  const words = wordsFor(problem)
  const mailWords = wordsFor(mail.problem)
  const wrong = words.form ?? mailWords.form ?? mailWords.email
  return (
    <div key={step} className="flex animate-fade-in flex-col gap-3">
      <form
        ref={form}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          void remove(String(data.get('proof') ?? data.get('code') ?? ''))
        }}
      >
        {step === 'password' && (
          <>
            <p className="text-pretty">
              Everything goes, here and on our server. This can’t be undone. You can export your
              data first.
            </p>
            {/* Tells password managers whose password this is. */}
            <input hidden readOnly name="email" autoComplete="username" value={email} />
            <PasswordField
              label="Your password"
              name="proof"
              autoComplete="current-password"
              error={words.password && 'That isn’t your password.'}
            />
          </>
        )}
        {step === 'code' && (
          <>
            <p className="break-words text-pretty">
              We sent a code to <strong className="font-bold">{email}</strong>. If nothing comes,
              look in spam.
            </p>
            <CodeField error={words.code} />
          </>
        )}
        {step === 'proven' && (
          <p className="text-pretty">We know it’s you now. Nothing on this device was deleted.</p>
        )}
        {wrong && <Problem>{wrong}</Problem>}
        <Button type="submit" variant="danger" wide loading={busy}>
          Delete forever
        </Button>
      </form>
      {step === 'password' && (
        <Button variant="quiet" wide loading={mail.busy} onClick={askForCode}>
          Email me a code instead
        </Button>
      )}
      {step === 'code' && sentAt !== undefined && (
        <>
          <SendAgain reason="reset" email={email} sentAt={sentAt} onSent={onSent} />
          <div>
            <TextButton onClick={() => setHow('password')}>Use your password</TextButton>
          </div>
        </>
      )}
    </div>
  )
}
