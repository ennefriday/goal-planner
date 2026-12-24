import { changePassword, MIN_PASSWORD, passwordProblem, sendCode } from '@goalwren/platform/auth'
import { Button, PasswordField, Sheet, toast } from '@goalwren/ui/components'
import { useState } from 'react'
import { useSession } from '../session/context'
import { CodeField } from '../sign-in/code-field'
import { Problem } from '../sign-in/frame'
import { SendAgain } from '../sign-in/send-again'
import { useAttempt } from '../sign-in/use-attempt'
import { wordsFor } from '../sign-in/words'

/** A code by email proves who it is, so this also sets a first password after signing in with Google. */
export function PasswordRow() {
  const [shown, setShown] = useState({ open: false, key: 0 })
  return (
    <>
      <Button
        variant="quiet"
        wide
        onClick={() => setShown(({ key }) => ({ open: true, key: key + 1 }))}
      >
        Change password
      </Button>
      <Sheet
        open={shown.open}
        onClose={() => setShown((now) => ({ ...now, open: false }))}
        title="Change password"
      >
        <Steps key={shown.key} onDone={() => setShown((now) => ({ ...now, open: false }))} />
      </Sheet>
    </>
  )
}

function Steps({ onDone }: { onDone: () => void }) {
  const { email } = useSession().account
  const [sentAt, setSentAt] = useState<number>()
  const { form, busy, problem, attempt } = useAttempt()
  const words = wordsFor(problem)

  const send = async () => {
    if (await attempt(() => sendCode('reset', email))) setSentAt(Date.now())
  }
  const save = async (data: FormData) => {
    const code = String(data.get('code'))
    const password = String(data.get('password'))
    const saved = await attempt(async () => {
      if (!code) return 'wrong_code'
      return passwordProblem(password) ?? changePassword(email, code, password)
    })
    if (!saved) return
    onDone()
    toast('Password changed')
  }

  if (sentAt === undefined) {
    return (
      <div className="flex flex-col gap-4">
        <p className="break-words text-muted">
          We’ll email a code to <strong className="font-bold text-ink">{email}</strong>.
        </p>
        {words.form && <Problem>{words.form}</Problem>}
        <Button wide loading={busy} onClick={send}>
          Email me a code
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <form
        ref={form}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          void save(new FormData(event.currentTarget))
        }}
      >
        {/* Tells password managers whose new password this is. */}
        <input hidden readOnly name="email" autoComplete="username" value={email} />
        <CodeField error={words.code} />
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          help={`At least ${MIN_PASSWORD} characters.`}
          error={words.password}
        />
        {words.form && <Problem>{words.form}</Problem>}
        <Button type="submit" wide loading={busy}>
          Save password
        </Button>
      </form>
      <SendAgain
        reason="reset"
        email={email}
        sentAt={sentAt}
        onSent={() => setSentAt(Date.now())}
      />
    </div>
  )
}
