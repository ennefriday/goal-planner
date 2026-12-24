import { confirmEmail } from '@goalwren/platform/auth'
import { Button } from '@goalwren/ui/components'
import { CodeField } from './code-field'
import { Frame, Problem, TextButton } from './frame'
import { SendAgain } from './send-again'
import { useAttempt } from './use-attempt'
import { wordsFor } from './words'

type CodeFormProps = {
  email: string
  sentAt: number
  /** Without it the address may already have an account. We say so, and never which of the two it is. */
  sure: boolean
  onSent: () => void
  onDone: () => void
  onSignIn: () => void
  onReset: () => void
  onOtherEmail: () => void
  onBack: () => void
}

export function CodeForm({
  email,
  sentAt,
  sure,
  onSent,
  onDone,
  onSignIn,
  onReset,
  onOtherEmail,
  onBack,
}: CodeFormProps) {
  const { form, busy, problem, attempt } = useAttempt()
  const words = wordsFor(problem)

  const submit = async (data: FormData) => {
    const code = String(data.get('code'))
    if (await attempt(async () => (code ? confirmEmail(email, code) : 'wrong_code'))) onDone()
  }
  return (
    <Frame title="Check your email" onBack={onBack}>
      <div className="flex flex-col gap-5">
        <p className="break-words text-muted">
          We sent a code to <strong className="font-bold text-ink">{email}</strong>
          {sure ? '.' : ', unless it already has an account.'} If nothing comes, look in spam.
        </p>
        <form
          ref={form}
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault()
            void submit(new FormData(event.currentTarget))
          }}
        >
          <CodeField error={words.code} />
          {words.form && <Problem>{words.form}</Problem>}
          <Button type="submit" wide loading={busy}>
            Confirm
          </Button>
        </form>
        <SendAgain reason="new" email={email} sentAt={sentAt} onSent={onSent} />
        <div className="flex flex-col items-start gap-1">
          {!sure && (
            <>
              <TextButton onClick={onSignIn}>I already have an account</TextButton>
              <TextButton onClick={onReset}>No code? Reset password</TextButton>
            </>
          )}
          <TextButton onClick={onOtherEmail}>Use another email</TextButton>
        </div>
      </div>
    </Frame>
  )
}
